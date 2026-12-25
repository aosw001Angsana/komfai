import { publishCatalog, readManifest, encodeBytes } from './publication.js';
import { createDefaultProducts } from '../data/catalog.js';

const DB_NAME = 'luxedelier_showroom_db_v1';
const DB_VERSION = 1;
const STORE_PRODUCTS = 'products';
const STORE_MODELS = 'models';
const DELETED_KEY = 'luxedelier_deleted_ids_v1';

function loadDeletedSet() {
  try { return new Set(JSON.parse(localStorage.getItem(DELETED_KEY) || '[]')); }
  catch { return new Set(); }
}

function saveDeletedSet(set) {
  try { localStorage.setItem(DELETED_KEY, JSON.stringify([...set])); } catch { /* ignore */ }
}

function openDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_PRODUCTS)) {
        db.createObjectStore(STORE_PRODUCTS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_MODELS)) {
        db.createObjectStore(STORE_MODELS, { keyPath: 'productId' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function txPromise(tx) {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error || new Error('Transaction aborted'));
  });
}

function reqPromise(req) {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function base64ToBuf(b64) {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes.buffer;
}

const CACHE_KEY = 'komfai_public_catalog_v2';

function cachedManifest() {
  try { return readManifest(JSON.parse(localStorage.getItem(CACHE_KEY))); }
  catch { return readManifest({ products: [] }); }
}

export class CatalogDB {
  constructor() {
    this.db = null;
    this.seed = new Map(createDefaultProducts().map(p => [p.id, p]));
    this.deletedIds = loadDeletedSet();
    this.manifest = cachedManifest();
    this.local = new Map();
    this.products = [];
  }

  async init() {
    // Public files must also work in browsers with IndexedDB disabled.
    const remote = fetch('./catalog.json', { cache: 'no-store' })
      .then(resp => resp.ok ? resp.json() : null)
      .then(readManifest).catch(() => null);
    try {
      this.db = await openDB();
      const tx = this.db.transaction(STORE_PRODUCTS, 'readonly');
      const existing = await reqPromise(tx.objectStore(STORE_PRODUCTS).getAll());
      for (const p of existing) {
        // Earlier versions copied every built-in product into IndexedDB.
        // Only retain actual local edits, uploads and user-created products.
        if (p.draft != null || p.modelMeta || !this.seed.has(p.id)) {
          this.local.set(p.id, { ...p, draft: p.draft ?? true });
        }
      }
    } catch (err) {
      console.warn('Local catalog unavailable:', err);
      this.db = null;
    }
    const published = await remote;
    if (published && published.revision >= this.manifest.revision) this.manifest = published;
    return this.rebuild();
  }

  rebuild() {
    // Keep a successful publication visible while GitHub Pages is rebuilding.
    try { localStorage.setItem(CACHE_KEY, JSON.stringify(this.manifest)); } catch { /* quota */ }
    const shared = new Map(this.seed);
    for (const p of this.manifest.products) {
      shared.set(p.id, { ...shared.get(p.id), ...p, modelMeta: null });
    }
    for (const id of this.manifest.deletedIds) shared.delete(id);
    this.shared = shared;
    const visible = new Map(shared);
    for (const p of this.local.values()) {
      const published = shared.get(p.id);
      if (p.draft) visible.set(p.id, p);
      else if (p.modelMeta && p.staticModelUrl && p.staticModelUrl === published?.staticModelUrl) {
        // A different device may have since replaced or removed this file.
        visible.set(p.id, { ...published, modelMeta: p.modelMeta });
      }
    }
    for (const id of this.deletedIds) visible.delete(id);
    this.products = [...visible.values()].sort((a, b) => (a.order ?? 9999) - (b.order ?? 9999));
    return this.products;
  }

  getAll() { return this.products; }

  getByCategory(catId) {
    return catId === 'all' ? this.products : this.products.filter(p => p.category === catId);
  }

  getById(id) { return this.products.find(p => p.id === id) || null; }

  countUploaded(catId = null) {
    return this.getByCategory(catId || 'all').filter(p => p.modelMeta || p.staticModelUrl).length;
  }

  changes() {
    const changes = this.products.filter(p => p.draft).map(p => ({
      id: p.id, name: p.name, product: p,
      action: this.shared.get(p.id)?.staticModelUrl && !p.modelMeta && !p.staticModelUrl
        ? 'admin_del_3d' : this.shared.has(p.id) ? 'publish_update' : 'publish_add',
    }));
    for (const id of this.deletedIds) {
      const p = this.shared.get(id);
      if (p) changes.push({ id, name: p.name, product: null, action: 'admin_del_prod' });
    }
    return changes;
  }

  async publish(token, ids) {
    const changes = this.changes().filter(c => ids.has(c.id));
    const next = await publishCatalog(token, this.manifest, changes, id => this.getModelRecord(id));
    this.manifest = next;
    const published = new Map(next.products.map(p => [p.id, p]));
    const tx = this.db?.transaction(STORE_PRODUCTS, 'readwrite');
    for (const { id, product } of changes) {
      if (!product) {
        this.deletedIds.delete(id);
      } else if (product === this.local.get(id)) {
        // Keep the original file for local preview and backups.
        const clean = { ...product, draft: false, staticModelUrl: published.get(id).staticModelUrl };
        this.local.set(id, clean);
        tx?.objectStore(STORE_PRODUCTS).put(clean);
      }
    }
    saveDeletedSet(this.deletedIds);
    this.rebuild();
    if (tx) await txPromise(tx);
  }

  async upsertProduct(product, model = undefined) {
    if (!this.db) throw new Error('IndexedDB unavailable');
    const prod = { ...product, draft: true };
    const tx = this.db.transaction([STORE_PRODUCTS, STORE_MODELS], 'readwrite');
    tx.objectStore(STORE_PRODUCTS).put(prod);
    if (model === null) tx.objectStore(STORE_MODELS).delete(prod.id);
    else if (model) tx.objectStore(STORE_MODELS).put(model);
    await txPromise(tx);
    this.deletedIds.delete(prod.id);
    saveDeletedSet(this.deletedIds);
    this.local.set(prod.id, prod);
    this.rebuild();
    return prod;
  }

  async deleteProduct(productId) {
    if (!this.db) throw new Error('IndexedDB unavailable');
    await this.clearLocal(productId);
    if (this.shared.has(productId)) this.deletedIds.add(productId);
    saveDeletedSet(this.deletedIds);
    this.rebuild();
  }

  async clearLocal(productId) {
    const tx = this.db.transaction([STORE_PRODUCTS, STORE_MODELS], 'readwrite');
    tx.objectStore(STORE_PRODUCTS).delete(productId);
    tx.objectStore(STORE_MODELS).delete(productId);
    await txPromise(tx);
    this.local.delete(productId);
  }

  async saveModelFile(productId, file, product = this.getById(productId)) {
    if (!product) throw new Error('Product not found');
    const buffer = await file.arrayBuffer();
    const modelMeta = { fileName: file.name || 'model.glb', size: buffer.byteLength, uploadedAt: Date.now() };
    const record = { productId, ...modelMeta, buffer };
    await this.upsertProduct({ ...product, modelMeta, staticModelUrl: undefined }, record);
    return record;
  }

  async getModelRecord(productId) {
    if (!this.db) return null;
    const tx = this.db.transaction(STORE_MODELS, 'readonly');
    return reqPromise(tx.objectStore(STORE_MODELS).get(productId));
  }

  async removeModelFile(productId) {
    const prod = this.getById(productId);
    if (!prod) return;
    if (this.shared.has(productId) && !this.shared.get(productId).staticModelUrl) {
      // Discarding a first, unpublished upload restores the public product.
      await this.clearLocal(productId);
      this.rebuild();
      return;
    }
    await this.upsertProduct({ ...prod, modelMeta: null, staticModelUrl: undefined }, null);
  }

  async exportBundleJSON() {
    const models = [];
    if (this.db) {
      const tx = this.db.transaction(STORE_MODELS, 'readonly');
      const all = await reqPromise(tx.objectStore(STORE_MODELS).getAll());
      for (const { buffer, ...m } of all) {
        if (this.getById(m.productId)?.modelMeta?.uploadedAt !== m.uploadedAt) continue;
        models.push({ ...m, dataBase64: encodeBytes(buffer) });
      }
    }
    return JSON.stringify({
      version: 1, exportedAt: new Date().toISOString(),
      products: this.products, models,
    });
  }

  async importBundleJSON(text) {
    const parsed = JSON.parse(text);
    if (!Array.isArray(parsed.products)) throw new Error('Invalid catalog backup file');
    if (!this.db) throw new Error('IndexedDB unavailable');
    const models = new Map();
    for (const m of parsed.models || []) {
      if (!m.productId || !m.dataBase64) continue;
      const buffer = base64ToBuf(m.dataBase64);
      models.set(m.productId, {
        productId: m.productId, fileName: m.fileName || 'model.glb',
        size: buffer.byteLength, uploadedAt: m.uploadedAt || Date.now(), buffer,
      });
    }
    const imports = [];
    for (const p of parsed.products) {
      const model = models.get(p.id);
      if (!model && !p.draft && this.shared.has(p.id)) continue;
      const prod = { ...p, modelMeta: null, draft: true };
      if (model) {
        const { fileName, size, uploadedAt } = model;
        prod.modelMeta = { fileName, size, uploadedAt };
        delete prod.staticModelUrl;
      }
      imports.push(prod);
    }
    const tx = this.db.transaction([STORE_PRODUCTS, STORE_MODELS], 'readwrite');
    for (const p of imports) {
      tx.objectStore(STORE_PRODUCTS).put(p);
      if (models.has(p.id)) tx.objectStore(STORE_MODELS).put(models.get(p.id));
    }
    await txPromise(tx);
    for (const p of imports) {
      this.local.set(p.id, p);
      this.deletedIds.delete(p.id);
    }
    saveDeletedSet(this.deletedIds);
    this.rebuild();
    return { productsCount: imports.length, modelsCount: models.size };
  }

  async resetCatalog() {
    if (this.db) {
      const tx = this.db.transaction([STORE_PRODUCTS, STORE_MODELS], 'readwrite');
      tx.objectStore(STORE_PRODUCTS).clear();
      tx.objectStore(STORE_MODELS).clear();
      await txPromise(tx);
    }
    this.local.clear();
    this.deletedIds.clear();
    saveDeletedSet(this.deletedIds);
    return this.rebuild();
  }
}
