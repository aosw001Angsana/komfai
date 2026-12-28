import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deriveKey, readJSON, sealJSON } from '../src/storage/vault.js';
import { encodeBytes } from '../src/storage/publication.js';
import {
  DRIVE_BACKUP_NAME,
  DRIVE_FOLDER_ID,
  DRIVE_OWNER_EMAIL,
  DriveSession,
  assertEncryptedBackup,
  downloadEncryptedBackup,
  isValidClientId,
  uploadEncryptedBackup,
  verifyDriveAccess,
} from '../src/storage/driveBackup.js';

async function makeEncryptedEnvelope(password = 'drive-vault-passphrase') {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await deriveKey(password, salt);
  const payload = {
    products: [{ id: 'lamp_1', name: 'Secret Lamp', draft: true }],
    models: [{ productId: 'lamp_1', fileName: 'secret-original.glb', dataBase64: 'Z2xURg==' }],
  };
  const { iv, ciphertext } = await sealJSON(key, 'backup', payload);
  return {
    key,
    payload,
    text: JSON.stringify({
      version: 2,
      salt: encodeBytes(salt),
      iv: encodeBytes(iv),
      ciphertext: encodeBytes(ciphertext),
    }),
  };
}

test('the Drive boundary rejects plaintext JSON, raw 3D models, and extra fields', async () => {
  const { text } = await makeEncryptedEnvelope();
  assert.equal(assertEncryptedBackup(text).version, 2);

  for (const bad of [
    '',
    'glTF\x02\x00\x00\x00binary-model',
    JSON.stringify({ products: [], models: [] }),
    JSON.stringify({ version: 1, salt: 'AAAAAAAAAAAAAAAA', iv: 'AAAAAAAAAAAAAAAA', ciphertext: 'AAAAAAAAAAAAAAAA' }),
    JSON.stringify({ ...JSON.parse(text), models: [{ fileName: 'leak.glb' }] }),
    JSON.stringify({ ...JSON.parse(text), token: 'ya29.secret' }),
  ]) {
    assert.throws(() => assertEncryptedBackup(bad), /drive_unencrypted/);
  }
  assert.equal(isValidClientId('1234567890-abc123.apps.googleusercontent.com'), true);
  assert.equal(isValidClientId('not-a-client-id'), false);
});

test('only the owner account with write access to the target folder is authorized', async (t) => {
  let email = 'other@example.com';
  let canAdd = true;
  let mimeType = 'application/vnd.google-apps.folder';
  t.mock.method(globalThis, 'fetch', async (url, opts) => {
    assert.equal(new URL(url).origin, 'https://www.googleapis.com');
    assert.equal(opts.credentials, 'omit');
    assert.equal(opts.redirect, 'error');
    assert.equal(opts.referrerPolicy, 'no-referrer');
    if (url.includes('/about')) return Response.json({ user: { emailAddress: email } });
    return Response.json({
      id: DRIVE_FOLDER_ID,
      name: '3d โคมไฟ',
      mimeType,
      trashed: false,
      capabilities: { canAddChildren: canAdd, canListChildren: true },
    });
  });

  await assert.rejects(verifyDriveAccess('ya29.mock'), /drive_not_owner/);
  email = DRIVE_OWNER_EMAIL;
  canAdd = false;
  await assert.rejects(verifyDriveAccess('ya29.mock'), /drive_folder/);
  canAdd = true;
  mimeType = 'application/json';
  await assert.rejects(verifyDriveAccess('ya29.mock'), /drive_folder/);
  mimeType = 'application/vnd.google-apps.folder';
  const ok = await verifyDriveAccess('ya29.mock');
  assert.equal(ok.email, DRIVE_OWNER_EMAIL);
  assert.equal(ok.folderId, DRIVE_FOLDER_ID);
});

test('uploading creates or updates an encrypted vault in 3d โคมไฟ without leaking plaintext, and restores cleanly', async (t) => {
  const { key, payload, text } = await makeEncryptedEnvelope();
  let stored = null;
  const requests = [];

  t.mock.method(globalThis, 'fetch', async (url, opts = {}) => {
    requests.push({ url, method: opts.method || 'GET', body: opts.body });
    if (url.includes('/about')) return Response.json({ user: { emailAddress: DRIVE_OWNER_EMAIL } });
    if (url.includes(`/files/${DRIVE_FOLDER_ID}?fields=`)) {
      return Response.json({
        id: DRIVE_FOLDER_ID,
        name: '3d โคมไฟ',
        mimeType: 'application/vnd.google-apps.folder',
        trashed: false,
        capabilities: { canAddChildren: true, canListChildren: true },
      });
    }
    if (url.includes('/drive/v3/files?q=')) {
      return Response.json({ files: stored ? [stored.meta] : [] });
    }
    if (url.includes('uploadType=multipart')) {
      assert.equal(opts.method, 'POST');
      assert.doesNotMatch(opts.body, /Secret Lamp|secret-original\.glb|Z2xURg==/);
      assert.match(opts.body, new RegExp(DRIVE_FOLDER_ID));
      stored = {
        meta: { id: 'drive_file_123456', name: DRIVE_BACKUP_NAME, size: String(text.length), modifiedTime: '2026-12-28T08:00:00Z' },
        body: text,
      };
      return Response.json(stored.meta);
    }
    if (url.includes('uploadType=media')) {
      assert.equal(opts.method, 'PATCH');
      assert.equal(opts.body, text);
      stored.meta.modifiedTime = '2026-12-28T08:05:00Z';
      return Response.json(stored.meta);
    }
    if (url.includes('/files/drive_file_123456?fields=')) {
      return Response.json({ id: 'drive_file_123456', name: DRIVE_BACKUP_NAME, parents: [DRIVE_FOLDER_ID], trashed: false });
    }
    if (url.includes('/files/drive_file_123456?alt=media')) {
      return new Response(stored.body, { headers: { 'Content-Type': 'application/json' } });
    }
    throw new Error('Unexpected fetch: ' + url);
  });

  // First upload creates the file inside 3d โคมไฟ.
  const first = await uploadEncryptedBackup('ya29.mock', text);
  assert.equal(first.updated, false);
  assert.equal(first.id, 'drive_file_123456');

  // Second upload updates the same file in-place via PATCH.
  const second = await uploadEncryptedBackup('ya29.mock', text);
  assert.equal(second.updated, true);

  // Download verifies parent folder & AES-256-GCM envelope and decrypts back to original payload.
  const downloaded = await downloadEncryptedBackup('ya29.mock', 'drive_file_123456');
  const envelope = JSON.parse(downloaded);
  const b64 = (s) => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const decrypted = await readJSON(key, 'backup', { iv: b64(envelope.iv), ciphertext: b64(envelope.ciphertext) });
  assert.deepEqual(decrypted, payload);

  // Session holds token only in memory and clears on disconnect.
  const session = new DriveSession();
  await session.connectWithToken('ya29.mock');
  assert.equal(session.connected, true);
  session.disconnect();
  assert.equal(session.connected, false);
  await assert.rejects(session.listBackups(), /drive_auth/);
});
