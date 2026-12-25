import { test } from 'node:test';
import assert from 'node:assert/strict';
import { seal, unseal, unlockVault } from '../src/storage/vault.js';

test('only the owner can enroll, then the device password and GitHub verification are both required', async t => {
  const credentials = { password: 'fixture-test-passphrase', token: 'github_pat_mock', remember: true };
  let owner = 9;
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(new URL(url).origin, 'https://api.github.com');
    assert.equal(options.headers.Authorization, 'Bearer ' + credentials.token);
    return Response.json(url.endsWith('/user') ? { id: owner } : { owner: { id: owner }, permissions: { push: true } });
  });
  await assert.rejects(unlockVault(null, credentials), /admin_not_owner/);
  owner = 353350409;
  const { key, config } = await unlockVault(null, credentials);
  assert.equal(key.extractable, false);
  assert.equal(config.token, undefined);
  await assert.rejects(unlockVault(config, { ...credentials, password: 'different-password' }), /admin_bad_password/);
  const again = await unlockVault(config, { password: credentials.password });
  assert.equal(again.token, credentials.token);
  const bytes = new TextEncoder().encode('private file');
  const sealed = await seal(key, 'model:a', bytes);
  assert.deepEqual(new Uint8Array(await unseal(again.key, 'model:a', sealed)), bytes);
  await assert.rejects(unseal(key, 'model:b', sealed));
  owner = 9;
  await assert.rejects(unlockVault(config, { password: credentials.password }), /admin_not_owner/);
});
