// GitHub Pages is read-only. Publish a catalog and its binary assets together
// in one fast-forward commit. Readers only request the Pages files.
const repo = 'https://api.github.com/repos/aosw001Angsana/komfai';
const roots = ['public', 'docs'];
const filePattern = /^\.\/published\/[a-f0-9]{64}\.(?:glb|gltf|obj|fbx|stl|png|jpg|webp|gif|avif)$/;
const modelPattern = /\.(?:glb|gltf|obj|fbx|stl)$/i;

export function readManifest(value) {
  if (!Array.isArray(value?.products) || (value.deletedIds && !Array.isArray(value.deletedIds))) {
    throw new Error('publish_invalid');
  }
  return {
    version: 2, revision: value.revision ?? 0,
    products: value.products, deletedIds: value.deletedIds || [],
  };
}

export function encodeBytes(buffer) {
  const bytes = new Uint8Array(buffer);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(bin);
}

function filesIn(manifest) {
  const paths = new Set();
  for (const item of manifest.products) {
    for (const url of [item.staticModelUrl, item.thumb]) {
      if (url && filePattern.test(url)) paths.add(url.slice(2));
    }
  }
  return paths;
}

// Project only storefront fields. Never send local settings, backup JSON,
// original file names or credentials to the published catalog.
export async function buildManifest(base, changes, getModel, upload) {
  const products = new Map(base.products.map(p => [p.id, p]));
  const deleted = new Set(base.deletedIds);
  const existing = filesIn(base);

  async function asset(buffer, extension) {
    if (!buffer?.byteLength) throw new Error('publish_missing');
    if (buffer.byteLength > 100 * 1024 * 1024) throw new Error('publish_size');
    const digest = await crypto.subtle.digest('SHA-256', buffer);
    const hash = Array.from(new Uint8Array(digest), n => n.toString(16).padStart(2, '0')).join('');
    const path = 'published/' + hash + extension;
    if (!filePattern.test('./' + path)) throw new Error('publish_format');
    if (!existing.has(path)) await upload(path, buffer);
    existing.add(path);
    return './' + path;
  }

  for (const { id, product: p } of changes) {
    if (!p) {
      products.delete(id);
      deleted.add(id);
      continue;
    }
    const { name, category, mount, url, order, variant } = p;
    if (!name || !category || (url && !/^https?:\/\//i.test(url))) throw new Error('publish_invalid');
    const item = { id, name, category, mount, url, order, variant, thumb: p.thumb || '' };
    if (item.thumb.startsWith('data:')) {
      const match = /^data:image\/(png|jpe?g|webp|gif|avif);base64,(.+)$/i.exec(item.thumb);
      if (!match) throw new Error('publish_format');
      const bytes = Uint8Array.from(atob(match[2]), c => c.charCodeAt(0));
      item.thumb = await asset(bytes.buffer, '.' + match[1].toLowerCase().replace('jpeg', 'jpg'));
    } else if (item.thumb && !/^https?:\/\//i.test(item.thumb) && !filePattern.test(item.thumb)) {
      throw new Error('publish_format');
    }

    if (p.modelMeta) {
      const rec = await getModel(id);
      if (!rec || rec.uploadedAt !== p.modelMeta.uploadedAt) throw new Error('publish_missing');
      const ext = rec.fileName.match(modelPattern)?.[0];
      if (!ext) throw new Error('publish_format');
      item.staticModelUrl = await asset(rec.buffer, ext.toLowerCase());
    } else if (p.staticModelUrl) {
      if (p.staticModelUrl !== products.get(id)?.staticModelUrl) throw new Error('publish_missing');
      item.staticModelUrl = p.staticModelUrl;
    }
    deleted.delete(id);
    products.set(id, item);
  }
  return {
    version: 2, revision: Math.max(Date.now(), base.revision + 1),
    products: [...products.values()], deletedIds: [...deleted],
  };
}

export async function publishCatalog(token, base, changes, getModel) {
  if (!changes.length) throw new Error('publish_empty');
  if (!token.startsWith('github_pat_')) throw new Error('publish_auth');

  async function request(path, body, method = body ? 'POST' : 'GET') {
    const response = await fetch(repo + path, {
      method, credentials: 'omit', cache: 'no-store', redirect: 'error', referrerPolicy: 'no-referrer',
      headers: {
        Authorization: 'Bearer ' + token,
        Accept: 'application/vnd.github+json',
        'Content-Type': 'application/json',
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    if ([401, 403, 404].includes(response.status)) throw new Error('publish_auth');
    if (response.status === 409 || (method === 'PATCH' && response.status === 422)) {
      throw new Error('publish_conflict');
    }
    if (!response.ok) throw new Error('publish_failed');
    return response.json();
  }

  const { object } = await request('/git/ref/heads/main');
  const parent = await request('/git/commits/' + object.sha);
  const tree = await request('/git/trees/' + parent.tree.sha + '?recursive=1');
  if (tree.truncated) throw new Error('publish_failed');
  const tracked = new Map(tree.tree.map(entry => [entry.path, entry.sha]));
  const catalogSha = tracked.get('public/catalog.json');
  if (!catalogSha || catalogSha !== tracked.get('docs/catalog.json')) throw new Error('publish_conflict');
  const blob = await request('/git/blobs/' + catalogSha);
  const remote = readManifest(JSON.parse(new TextDecoder().decode(
    Uint8Array.from(atob(blob.content), c => c.charCodeAt(0))
  )));
  if (remote.revision !== base.revision) throw new Error('publish_conflict');

  const entries = [];
  function pointTo(path, sha) {
    for (const root of roots) {
      const full = root + '/' + path;
      if (sha || tracked.has(full)) entries.push({ path: full, mode: '100644', type: 'blob', sha });
    }
  }
  const next = await buildManifest(remote, changes, getModel, async (path, buffer) => {
    const { sha } = await request('/git/blobs', { content: encodeBytes(buffer), encoding: 'base64' });
    pointTo(path, sha);
  });
  const keep = filesIn(next);
  for (const path of filesIn(remote)) if (!keep.has(path)) pointTo(path, null);
  const manifest = await request('/git/blobs', { content: JSON.stringify(next, null, 2) + '\n', encoding: 'utf-8' });
  pointTo('catalog.json', manifest.sha);
  const updated = await request('/git/trees', { base_tree: parent.tree.sha, tree: entries });
  const commit = await request('/git/commits', {
    message: 'Publish showroom catalog (' + changes.length + ')',
    tree: updated.sha, parents: [object.sha],
  });
  await request('/git/refs/heads/main', { sha: commit.sha, force: false }, 'PATCH');
  return next;
}
