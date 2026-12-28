import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  deriveCredentialDigest,
  savePublishToken,
  seal,
  unseal,
  unlockVault,
  verifyOwner,
} from '../src/storage/vault.js';

const TEST_USER = 'synthetic-admin';
const TEST_PASS = 'synthetic-vault-pass';

async function makeTestVerifier(username = TEST_USER, password = TEST_PASS) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const digest = await deriveCredentialDigest(username, password, salt);
  return { salt, digest };
}

test('admin login validates credentials via salted PBKDF2 hash and seals local files with AES-256-GCM', async () => {
  const source = fs.readFileSync(new URL('../src/storage/vault.js', import.meta.url), 'utf8');
  assert.match(source, /AUTH_SALT/);
  assert.match(source, /AUTH_DIGEST/);
  assert.match(source, /iterations:\s*600000/);
  assert.match(source, /constantTimeEqual/);

  // Production default verifier must reject empty and unknown credentials.
  await assert.rejects(unlockVault(null, { username: '', password: '' }), /admin_bad_credentials/);
  await assert.rejects(unlockVault(null, { username: 'other', password: 'wrong-password' }), /admin_bad_credentials/);

  // Full vault round-trip against a synthetic PBKDF2 verifier.
  const verifier = await makeTestVerifier();
  await assert.rejects(unlockVault(null, { username: 'other', password: TEST_PASS }, verifier), /admin_bad_credentials/);
  await assert.rejects(unlockVault(null, { username: TEST_USER, password: 'wrong' }, verifier), /admin_bad_credentials/);

  const { key, token, config } = await unlockVault(null, { username: TEST_USER, password: TEST_PASS }, verifier);
  assert.equal(key.extractable, false);
  assert.equal(token, null);
  assert.equal(config.token, undefined);

  const bytes = new TextEncoder().encode('private 3d original');
  const sealed = await seal(key, 'model:a', bytes);
  const again = await unlockVault(config, { username: TEST_USER, password: TEST_PASS }, verifier);
  assert.deepEqual(new Uint8Array(await unseal(again.key, 'model:a', sealed)), bytes);
  await assert.rejects(unseal(key, 'model:b', sealed), /admin_bad_password/);
});

test('GitHub publishing strictly requires the repository owner token and encrypts remembered tokens', async (t) => {
  let owner = 9;
  const pat = 'github_pat_mock';
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(new URL(url).origin, 'https://api.github.com');
    assert.equal(options.headers.Authorization, 'Bearer ' + pat);
    return Response.json(url.endsWith('/user') ? { id: owner } : { owner: { id: owner }, permissions: { push: true } });
  });

  const verifier = await makeTestVerifier();
  const unlocked = await unlockVault(null, { username: TEST_USER, password: TEST_PASS }, verifier);
  await assert.rejects(verifyOwner('bad_token'), /publish_auth/);
  await assert.rejects(savePublishToken(unlocked.key, unlocked.config, { token: pat, remember: true }), /admin_not_owner/);

  owner = 353350409;
  const saved = await savePublishToken(unlocked.key, unlocked.config, { token: pat, remember: true });
  assert.equal(saved.token, pat);
  assert.equal(saved.config.token, undefined);
  assert.equal(saved.config.remember, true);

  const reopened = await unlockVault(saved.config, { username: TEST_USER, password: TEST_PASS }, verifier);
  assert.equal(reopened.token, pat);

  owner = 9;
  await assert.rejects(verifyOwner(reopened.token), /admin_not_owner/);
});
