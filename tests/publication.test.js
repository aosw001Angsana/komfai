import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildManifest, publishCatalog, readManifest } from '../src/storage/publication.js';

const empty = readManifest({ products: [] });
const existing = { id: 'lamp', name: 'โคมแก้ว', mount: 'ceiling', category: 'modern' };
const model = { fileName: 'private-name.GLB', uploadedAt: 10, buffer: new Uint8Array([1,2,3]).buffer };
const lamp = { ...existing, draft: true, thumb: 'data:image/png;base64,CQgH', modelMeta: { uploadedAt: 10 } };

test('public metadata references immutable assets without disclosing local records', async () => {
  const files = new Map();
  const base = readManifest({ products: [{ ...existing, id: 'other' }], deletedIds: ['lamp', 'removed'] });
  const result = await buildManifest(base, [{ id: 'lamp', product: lamp }], () => model,
    (path, data) => files.set('./' + path, new Uint8Array(data)));
  const item = result.products.find(p => p.id === 'lamp');
  assert.deepEqual(result.deletedIds, ['removed']);
  assert.equal(result.products.length, 2);
  assert.deepEqual(files.get(item.thumb), new Uint8Array([9,8,7]));
  assert.deepEqual(files.get(item.staticModelUrl), new Uint8Array([1,2,3]));
  assert.match(item.staticModelUrl, /^\.\/published\/[0-9a-f]{64}\.glb$/);
  assert.doesNotMatch(JSON.stringify(item), /private-name|draft|modelMeta|data:image/);
  const updated = await buildManifest(result, [{ id: 'lamp', product: lamp }], () => model,
    () => assert.fail('duplicate file upload'));
  assert.equal(updated.products[1].staticModelUrl, item.staticModelUrl);
  const removed = await buildManifest(updated, [{ id: 'lamp', product: null }]);
  assert.deepEqual(removed.deletedIds, ['removed', 'lamp']);
  assert.deepEqual(removed.products.map(p => p.id), ['other']);
});

test('reject missing, altered and unsupported models before publishing a catalog', async () => {
  const changes = [{ id: 'lamp', product: { ...lamp, thumb: '' } }];
  for (const file of [null, { ...model, uploadedAt: 11 }, { ...model, fileName: 'invalid.html' }]) {
    await assert.rejects(buildManifest(empty, changes, () => file), /publish_missing|publish_format/);
  }
});

test('a stale catalog cannot overwrite another administrator’s changes', async t => {
  const responses = [
    { object: { sha: 'parent' } },
    { tree: { sha: 'tree' } },
    { tree: ['public', 'docs'].map(root => ({ path: root + '/catalog.json', sha: 'previous' })) },
    { content: btoa(JSON.stringify({ products: [], revision: 22 })) },
  ];
  t.mock.method(globalThis, 'fetch', async (url, opts) => {
    assert.equal(opts.method, 'GET');
    assert.equal(new URL(url).origin, 'https://api.github.com');
    return Response.json(responses.shift());
  });
  await assert.rejects(publishCatalog('github_pat_mock', empty, [{ id: 'lamp' }]), /publish_conflict/);
  assert.equal(responses.length, 0);
});

test('one fast-forward commit updates both Vite sources and Pages, including model removal', async t => {
  const asset = 'published/' + 'a'.repeat(64) + '.obj';
  const base = readManifest({ products: [{ ...existing, staticModelUrl: './' + asset }] });
  const roots = ['public', 'docs'];
  const responses = [
    { object: { sha: 'parent' } },
    { tree: { sha: 'tree' } },
    { tree: roots.flatMap(root => [
      { path: root + '/catalog.json', sha: 'previous' }, { path: root + '/' + asset, sha: 'old' },
    ]) },
    { content: Buffer.from(JSON.stringify(base)).toString('base64') },
    { sha: 'new' }, { sha: 'new-tree' }, { sha: 'new-commit' }, {},
  ];
  const writes = [];
  t.mock.method(globalThis, 'fetch', async (url, opts) => {
    if (opts.body) writes.push(JSON.parse(opts.body));
    return Response.json(responses.shift());
  });
  const result = await publishCatalog('github_pat_mock', base, [{ id: 'lamp', product: existing }]);
  assert.equal(result.products[0].staticModelUrl, undefined);
  assert.doesNotMatch(writes[0].content, /github_pat/);
  const paths = new Map(writes[1].tree.map(entry => [entry.path, entry.sha]));
  assert.equal(paths.size, 4);
  for (const root of roots) {
    assert.equal(paths.get(root + '/' + asset), null);
    assert.equal(paths.get(root + '/catalog.json'), 'new');
  }
  assert.deepEqual(writes[2].parents, ['parent']);
  assert.deepEqual(writes[3], { sha: 'new-commit', force: false });
});
