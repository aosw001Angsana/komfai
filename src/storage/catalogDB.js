import { publishCatalog, readManifest, encodeBytes } from './publication.js';
import { createDefaultProducts } from '../data/catalog.js';

import { deriveKey, seal, sealJSON, unseal, readJSON, unlockVault, savePublishToken, verifyOwner } from './vault.js';

const STORE_ADMIN = 'admin';
const DB_NAME = 'luxedelier_showroom_db_v1';
const DB_VERSION = 2;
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
      if (!db.objectStoreNames.contains(STORE_ADMIN)) db.createObjectStore(STORE_ADMIN);
      if (!db.objectStoreNames.contains(STORE_PRODUCTS)) {
        db.createObjectStore(STORE_PRODUCTS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_MODELS)) {
        db.createObjectStore(STORE_MODELS, { keyPath: 'productId' });
      }
    };
    req.onblocked = () => reject(new Error('admin_blocked'));
    req.onsuccess = () => {
      req.result.onversionchange = () => req.result.close();
      resolve(req.result);
    };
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

const CACHE_KEY = 'komfai_public_catalog_v3';

function cachedManifest() {
  try { return readManifest(JSON.parse(localStorage.getItem(CACHE_KEY))); }
  catch { return readManifest({ products: [] }); }
}

export class CatalogDB {
  constructor() {
    this.db = null;
    this.seed = new Map(createDefaultProducts().map(p => [p.id, p]));
    this.deletedIds = new Set();
    this.manifest = cachedManifest();
    this.local = new Map();
    this.products = [];
  }

  #session = null;

  get unlocked() { return Boolean(this.#session); }
  get hasPublishToken() { return Boolean(this.#session?.token); }
  get rememberPublishToken() { return Boolean(this.#session?.config?.remember); }

  #requireSession() {
    if (!this.#session) throw new Error('admin_locked');
    return this.#session;
  }

  async init() {
    // The public storefront never touches the private database.
    const published = await fetch('./catalog.json', { cache: 'no-store' })
      .then(resp => resp.ok ? resp.json() : null)
      .then(readManifest).catch(() => null);
    if (published && published.revision >= this.manifest.revision) this.manifest = published;
    return this.rebuild();
  }

  async adminInfo() {
    if (!this.db) this.db = await openDB();
    const tx = this.db.transaction(STORE_ADMIN, 'readonly');
    const config = await reqPromise(tx.objectStore(STORE_ADMIN).get('vault'));
    return { registered: !!config, remember: config?.remember ?? false };
  }

  async login(credentials) {
    const config = await reqPromise(this.db.transaction(STORE_ADMIN).objectStore(STORE_ADMIN).get('vault'));
    const session = await unlockVault(config, credentials);
    const local = new Map();
    const records = await reqPromise(this.db.transaction(STORE_PRODUCTS).objectStore(STORE_PRODUCTS).getAll());
    const updates = [];
    for (const row of records) {
      const p = row.sealed ? await readJSON(session.key, 'product:' + row.id, row.sealed) : row;
      if (p.draft != null || p.modelMeta || !this.seed.has(p.id)) {
        const product = { ...p, draft: p.draft ?? true };
        local.set(p.id, product);
        if (!row.sealed) updates.push(await this.#productRecord(product, session.key));
      }
    }
    // Seal legacy originals before writing anything. A failed first login or
    // quota error cannot leave a partially encrypted database.
    const models = [];
    const keys = await reqPromise(this.db.transaction(STORE_MODELS).objectStore(STORE_MODELS).getAllKeys());
    for (const id of keys) {
      const rec = await reqPromise(this.db.transaction(STORE_MODELS).objectStore(STORE_MODELS).get(id));
      if (rec.buffer) models.push(await this.#modelRecord(id, rec.buffer, session.key));
    }
    const tx = this.db.transaction([STORE_ADMIN, STORE_PRODUCTS, STORE_MODELS], 'readwrite');
    const vault = tx.objectStore(STORE_ADMIN);
    if (config) vault.put(session.config, 'vault');
    else vault.add(session.config, 'vault');
    for (const row of updates) tx.objectStore(STORE_PRODUCTS).put(row);
    for (const model of models) tx.objectStore(STORE_MODELS).put(model);
    await txPromise(tx);
    this.#session = session;
    this.local = local;
    this.deletedIds = loadDeletedSet();
    this.rebuild();
  }

  lock() {
    this.#session = null;
    this.local.clear();
    this.deletedIds.clear();
    this.db?.close();
    this.db = null;
    this.rebuild();
  }

  async #productRecord(product, key = this.#requireSession().key) {
    return { id: product.id, sealed: await sealJSON(key, 'product:' + product.id, product) };
  }

  async #modelRecord(productId, buffer, key = this.#requireSession().key) {
    return { productId, sealed: await seal(key, 'model:' + productId, buffer) };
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
      else if (p.modelMeta && p.preview?.url && p.preview.url === published?.preview?.url) {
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
    return this.getByCategory(catId || 'all').filter(p => p.modelMeta || p.preview).length;
  }

  changes() {
    const changes = this.products.filter(p => p.draft).map(p => ({
      id: p.id, name: p.name, product: p,
      action: this.shared.get(p.id)?.preview && !p.modelMeta && !p.preview
        ? 'admin_del_3d' : this.shared.has(p.id) ? 'publish_update' : 'publish_add',
    }));
    for (const id of this.deletedIds) {
      const p = this.shared.get(id);
      if (p) changes.push({ id, name: p.name, product: null, action: 'admin_del_prod' });
    }
    return changes;
  }

  async setPublishToken(token, remember = false) {
    const session = this.#requireSession();
    const updated = await savePublishToken(session.key, session.config, { token, remember });
    const tx = this.db.transaction(STORE_ADMIN, 'readwrite');
    tx.objectStore(STORE_ADMIN).put(updated.config, 'vault');
    await txPromise(tx);
    session.token = updated.token;
    session.config = updated.config;
  }

  async publish(ids, makePreview, { token, remember } = {}) {
    const session = this.#requireSession();
    if (token) {
      await this.setPublishToken(token, Boolean(remember));
    } else {
      if (!session.token) throw new Error('publish_auth');
      await verifyOwner(session.token);
    }
    const changes = this.changes().filter(c => ids.has(c.id));
    const next = await publishCatalog(session.token, this.manifest, changes, makePreview);
    this.manifest = next;
    if (session !== this.#session) return;
    const published = new Map(next.products.map(p => [p.id, p]));
    const updates = [];
    for (const { id, product } of changes) {
      if (!product) {
        this.deletedIds.delete(id);
      } else if (product === this.local.get(id)) {
        const clean = { ...product, draft: false, preview: published.get(id).preview };
        updates.push(await this.#productRecord(clean));
        this.local.set(id, clean);
      }
    }
    const tx = this.db.transaction(STORE_PRODUCTS, 'readwrite');
    for (const row of updates) tx.objectStore(STORE_PRODUCTS).put(row);
    await txPromise(tx);
    saveDeletedSet(this.deletedIds);
    this.rebuild();
  }

  async upsertProduct(product, model = undefined) {
    if (!this.db) throw new Error('IndexedDB unavailable');
    const prod = { ...product, draft: true };
    const row = await this.#productRecord(prod);
    const original = model && await this.#modelRecord(prod.id, model.buffer);
    const tx = this.db.transaction([STORE_PRODUCTS, STORE_MODELS], 'readwrite');
    tx.objectStore(STORE_PRODUCTS).put(row);
    if (model === null) tx.objectStore(STORE_MODELS).delete(prod.id);
    else if (original) tx.objectStore(STORE_MODELS).put(original);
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
    this.#requireSession();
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
    await this.upsertProduct({ ...product, modelMeta, preview: undefined }, record);
    return record;
  }

  async getModelRecord(productId) {
    const { key } = this.#requireSession();
    const meta = this.local.get(productId)?.modelMeta;
    if (!meta) return null;
    const tx = this.db.transaction(STORE_MODELS, 'readonly');
    const row = await reqPromise(tx.objectStore(STORE_MODELS).get(productId));
    if (!row?.sealed) return null;
    return { productId, ...meta, buffer: await unseal(key, 'model:' + productId, row.sealed) };
  }

  async removeModelFile(productId) {
    const prod = this.getById(productId);
    if (!prod) return;
    if (this.shared.has(productId) && !this.shared.get(productId).preview) {
      // Discarding a first, unpublished upload restores the public product.
      await this.clearLocal(productId);
      this.rebuild();
      return;
    }
    await this.upsertProduct({ ...prod, modelMeta: null, preview: undefined }, null);
  }

  async exportBundleJSON() {
    const { key, config } = this.#requireSession();
    const products = new Map(this.products.map(p => [p.id, p]));
    const models = [];
    // Include private originals even if another device changed the shared catalog.
    for (const p of this.local.values()) {
      if (!p.modelMeta) continue;
      const rec = await this.getModelRecord(p.id);
      if (!rec) throw new Error('publish_missing');
      products.set(p.id, p);
      const { buffer, ...meta } = rec;
      models.push({ ...meta, dataBase64: encodeBytes(buffer) });
    }
    const { iv, ciphertext } = await sealJSON(key, 'backup', { products: [...products.values()], models });
    return JSON.stringify({
      version: 2, salt: encodeBytes(config.salt), iv: encodeBytes(iv), ciphertext: encodeBytes(ciphertext),
    });
  }

  async importBundleJSON(text, backupPassword) {
    const session = this.#requireSession();
    let parsed = JSON.parse(text);
    if (parsed.version === 2) {
      let key = session.key;
      if (parsed.salt !== encodeBytes(session.config.salt)) {
        if (!backupPassword) throw new Error('backup_password');
        key = await deriveKey(backupPassword, base64ToBuf(parsed.salt));
      }
      parsed = await readJSON(key, 'backup', {
        iv: base64ToBuf(parsed.iv), ciphertext: base64ToBuf(parsed.ciphertext),
      });
    }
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
        delete prod.preview;
      }
      imports.push(prod);
    }
    const rows = [];
    const originals = [];
    for (const p of imports) {
      rows.push(await this.#productRecord(p));
      if (models.has(p.id)) originals.push(await this.#modelRecord(p.id, models.get(p.id).buffer));
    }
    const tx = this.db.transaction([STORE_PRODUCTS, STORE_MODELS], 'readwrite');
    for (const row of rows) tx.objectStore(STORE_PRODUCTS).put(row);
    for (const model of originals) tx.objectStore(STORE_MODELS).put(model);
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
    this.#requireSession();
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
