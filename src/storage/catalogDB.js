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

function bufToBase64(buf) {
  const bytes = new Uint8Array(buf);
  let bin = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(bin);
}

function base64ToBuf(b64) {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes.buffer;
}

export class CatalogDB {
  constructor() {
    this.db = null;
    this.products = [];
    this.deletedIds = loadDeletedSet();
  }

  async init() {
    const seed = createDefaultProducts();

    try {
      this.db = await openDB();
    } catch (err) {
      console.warn('IndexedDB unavailable, using in-memory catalog:', err);
      this.products = seed;
      return this.products;
    }

    const tx = this.db.transaction(STORE_PRODUCTS, 'readonly');
    let existing = await reqPromise(tx.objectStore(STORE_PRODUCTS).getAll());

    // Smart-merge full 541-product seed into IndexedDB without touching user uploads or custom items!
    const byId = new Map(existing.map((p) => [p.id, p]));
    const byUrl = new Map(existing.filter((p) => p.url).map((p) => [p.url, p]));
    const toPut = [];
    const toDelete = [];

    for (const item of seed) {
      if (this.deletedIds.has(item.id)) continue;
      if (byId.has(item.id)) continue;

      // Avoid duplicates if v1 stored the same product URL under an older slug ID
      const prevByUrl = byUrl.get(item.url);
      if (prevByUrl && prevByUrl.category === item.category) {
        if (!prevByUrl.modelMeta) {
          toDelete.push(prevByUrl.id);
          byId.delete(prevByUrl.id);
          byId.set(item.id, item);
          toPut.push(item);
        }
        continue;
      }

      byId.set(item.id, item);
      toPut.push(item);
    }

    if (toPut.length || toDelete.length) {
      const wtx = this.db.transaction(STORE_PRODUCTS, 'readwrite');
      const st = wtx.objectStore(STORE_PRODUCTS);
      toDelete.forEach((id) => st.delete(id));
      toPut.forEach((p) => st.put(p));
      await txPromise(wtx);
    }

    existing = [...byId.values()];

    // Optional static catalog override (public/catalog.json) for published GitHub Pages 3D models
    try {
      const resp = await fetch('./catalog.json', { cache: 'no-cache' });
      if (resp.ok) {
        const pub = await resp.json();
        if (Array.isArray(pub?.products)) {
          const map = new Map(existing.map((p) => [p.id, p]));
          for (const item of pub.products) {
            const cur = map.get(item.id);
            if (!cur) map.set(item.id, item);
            else if (item.staticModelUrl && !cur.modelMeta) cur.staticModelUrl = item.staticModelUrl;
          }
          existing = [...map.values()];
        }
      }
    } catch { /* no static catalog.json — optional */ }

    existing.sort((a, b) => (a.order ?? 9999) - (b.order ?? 9999));
    this.products = existing;
    return this.products;
  }

  getAll() {
    return this.products;
  }

  getByCategory(catId) {
    if (catId === 'all') return this.products;
    return this.products.filter((p) => p.category === catId);
  }

  getById(id) {
    return this.products.find((p) => p.id === id) || null;
  }

  countUploaded(catId = null) {
    return this.products.filter((p) => (!catId || catId === 'all' || p.category === catId) && (p.modelMeta || p.staticModelUrl)).length;
  }

  async upsertProduct(prod) {
    this.deletedIds.delete(prod.id);
    saveDeletedSet(this.deletedIds);

    const idx = this.products.findIndex((p) => p.id === prod.id);
    if (idx >= 0) this.products[idx] = prod;
    else this.products.unshift(prod);

    if (this.db) {
      const tx = this.db.transaction(STORE_PRODUCTS, 'readwrite');
      tx.objectStore(STORE_PRODUCTS).put(prod);
      await txPromise(tx);
    }
    return prod;
  }

  async deleteProduct(productId) {
    this.deletedIds.add(productId);
    saveDeletedSet(this.deletedIds);
    this.products = this.products.filter((p) => p.id !== productId);
    if (this.db) {
      const tx = this.db.transaction([STORE_PRODUCTS, STORE_MODELS], 'readwrite');
      tx.objectStore(STORE_PRODUCTS).delete(productId);
      tx.objectStore(STORE_MODELS).delete(productId);
      await txPromise(tx);
    }
  }

  async saveModelFile(productId, file) {
    const buffer = await file.arrayBuffer();
    const record = {
      productId,
      fileName: file.name || 'model.glb',
      size: buffer.byteLength,
      uploadedAt: Date.now(),
      buffer,
    };
    const prod = this.getById(productId);
    if (!prod) throw new Error('Product not found');
    prod.modelMeta = {
      fileName: record.fileName,
      size: record.size,
      uploadedAt: record.uploadedAt,
    };

    if (this.db) {
      const tx = this.db.transaction([STORE_PRODUCTS, STORE_MODELS], 'readwrite');
      tx.objectStore(STORE_MODELS).put(record);
      tx.objectStore(STORE_PRODUCTS).put(prod);
      await txPromise(tx);
    }
    return record;
  }

  async getModelRecord(productId) {
    if (!this.db) return null;
    const tx = this.db.transaction(STORE_MODELS, 'readonly');
    return await reqPromise(tx.objectStore(STORE_MODELS).get(productId));
  }

  async removeModelFile(productId) {
    const prod = this.getById(productId);
    if (prod) prod.modelMeta = null;
    if (this.db) {
      const tx = this.db.transaction([STORE_PRODUCTS, STORE_MODELS], 'readwrite');
      tx.objectStore(STORE_MODELS).delete(productId);
      if (prod) tx.objectStore(STORE_PRODUCTS).put(prod);
      await txPromise(tx);
    }
  }

  async exportBundleJSON() {
    const models = [];
    if (this.db) {
      const tx = this.db.transaction(STORE_MODELS, 'readonly');
      const all = await reqPromise(tx.objectStore(STORE_MODELS).getAll());
      for (const m of all) {
        models.push({
          productId: m.productId,
          fileName: m.fileName,
          size: m.size,
          uploadedAt: m.uploadedAt,
          dataBase64: bufToBase64(m.buffer),
        });
      }
    }
    return JSON.stringify({
      version: 1,
      exportedAt: new Date().toISOString(),
      products: this.products,
      models,
    });
  }

  async importBundleJSON(text) {
    const parsed = JSON.parse(text);
    if (!Array.isArray(parsed.products)) throw new Error('Invalid catalog backup file');
    const prods = parsed.products;
    const mods = Array.isArray(parsed.models) ? parsed.models : [];

    if (this.db) {
      const tx = this.db.transaction([STORE_PRODUCTS, STORE_MODELS], 'readwrite');
      const ps = tx.objectStore(STORE_PRODUCTS);
      const ms = tx.objectStore(STORE_MODELS);
      prods.forEach((p) => ps.put(p));
      mods.forEach((m) => {
        if (m.productId && m.dataBase64) {
          ms.put({
            productId: m.productId,
            fileName: m.fileName || 'model.glb',
            size: m.size || 0,
            uploadedAt: m.uploadedAt || Date.now(),
            buffer: base64ToBuf(m.dataBase64),
          });
        }
      });
      await txPromise(tx);
    }
    if (this.db) {
      const rtx = this.db.transaction(STORE_PRODUCTS, 'readonly');
      this.products = await reqPromise(rtx.objectStore(STORE_PRODUCTS).getAll());
      this.products.sort((a, b) => (a.order ?? 9999) - (b.order ?? 9999));
    } else {
      this.products = prods;
    }
    return { productsCount: prods.length, modelsCount: mods.length };
  }

  async resetCatalog() {
    this.deletedIds.clear();
    saveDeletedSet(this.deletedIds);
    const seed = createDefaultProducts();
    if (this.db) {
      const tx = this.db.transaction([STORE_PRODUCTS, STORE_MODELS], 'readwrite');
      tx.objectStore(STORE_PRODUCTS).clear();
      tx.objectStore(STORE_MODELS).clear();
      seed.forEach((p) => tx.objectStore(STORE_PRODUCTS).put(p));
      await txPromise(tx);
    }
    this.products = seed;
    return seed;
  }
}
