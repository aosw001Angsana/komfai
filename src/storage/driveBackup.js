// End-to-end encrypted Google Drive vault backup & restore for the komfai Admin Back-Office.
// Only AES-256-GCM encrypted v2 bundles (from catalogDB.exportBundleJSON) may cross this boundary.
// Plaintext 3D models, file names, passwords, and GitHub tokens are never uploaded.
export const DRIVE_FOLDER_ID = '1JF7RJ3_ymlYDVw6orHs-UPSuUXqfdMJd';
export const DRIVE_FOLDER_URL = `https://drive.google.com/drive/folders/${DRIVE_FOLDER_ID}`;
export const DRIVE_OWNER_EMAIL = 'nattanicha.pimpakul@gmail.com';
export const DRIVE_BACKUP_NAME = 'komfai-vault-latest.enc.json';
export const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive';

const DRIVE_API = 'https://www.googleapis.com/drive/v3';
const DRIVE_UPLOAD_API = 'https://www.googleapis.com/upload/drive/v3';
const GIS_SCRIPT_URL = 'https://accounts.google.com/gsi/client';
const CLIENT_ID_STORAGE_KEY = 'komfai_drive_client_id_v1';
const BASE64_PATTERN = /^[A-Za-z0-9+/]+={0,2}$/;
const CLIENT_ID_PATTERN = /^[0-9]+-[a-z0-9-]+\.apps\.googleusercontent\.com$/i;
const FOLDER_ID_PATTERN = /^[A-Za-z0-9_-]{10,128}$/;
const MAX_BACKUP_BYTES = 100 * 1024 * 1024;
const ALLOWED_ENVELOPE_KEYS = new Set(['version', 'salt', 'iv', 'ciphertext']);

export function isValidClientId(value) {
  return typeof value === 'string' && CLIENT_ID_PATTERN.test(value.trim());
}

export function isValidFolderId(value) {
  return typeof value === 'string' && FOLDER_ID_PATTERN.test(value.trim());
}

// Enforce the cryptographic upload/download boundary: only v2 AES-256-GCM vault envelopes pass.
export function assertEncryptedBackup(text) {
  if (typeof text !== 'string' || !text.length) throw new Error('drive_unencrypted');
  if (new TextEncoder().encode(text).byteLength > MAX_BACKUP_BYTES) throw new Error('publish_size');
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error('drive_unencrypted');
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('drive_unencrypted');
  const keys = Object.keys(parsed);
  if (keys.length !== ALLOWED_ENVELOPE_KEYS.size || keys.some(k => !ALLOWED_ENVELOPE_KEYS.has(k))) {
    throw new Error('drive_unencrypted');
  }
  if (parsed.version !== 2) throw new Error('drive_unencrypted');
  for (const field of ['salt', 'iv', 'ciphertext']) {
    const val = parsed[field];
    if (typeof val !== 'string' || val.length < 12 || !BASE64_PATTERN.test(val)) {
      throw new Error('drive_unencrypted');
    }
  }
  return parsed;
}

async function driveFetch(url, accessToken, { method = 'GET', headers = {}, body } = {}) {
  if (!accessToken || typeof accessToken !== 'string') throw new Error('drive_auth');
  const parsed = new URL(url);
  if (parsed.origin !== 'https://www.googleapis.com') throw new Error('drive_failed');
  const response = await fetch(url, {
    method,
    credentials: 'omit',
    cache: 'no-store',
    redirect: 'error',
    referrerPolicy: 'no-referrer',
    headers: {
      Authorization: 'Bearer ' + accessToken.trim(),
      ...headers,
    },
    body,
  });
  if (response.status === 401 || response.status === 403) throw new Error('drive_auth');
  if (response.status === 404) throw new Error('drive_folder');
  if (!response.ok) throw new Error('drive_failed');
  return response;
}

export async function verifyDriveAccess(accessToken, folderId = DRIVE_FOLDER_ID) {
  if (!isValidFolderId(folderId)) throw new Error('drive_folder');
  const aboutRes = await driveFetch(
    `${DRIVE_API}/about?fields=user(emailAddress,displayName)`,
    accessToken
  );
  const about = await aboutRes.json();
  const email = about?.user?.emailAddress?.trim().toLowerCase() || '';
  if (email !== DRIVE_OWNER_EMAIL) throw new Error('drive_not_owner');

  const folderRes = await driveFetch(
    `${DRIVE_API}/files/${encodeURIComponent(folderId)}?fields=id,name,mimeType,trashed,capabilities(canAddChildren,canListChildren)`,
    accessToken
  );
  const folder = await folderRes.json();
  if (
    folder?.id !== folderId ||
    folder?.mimeType !== 'application/vnd.google-apps.folder' ||
    folder?.trashed ||
    !folder?.capabilities?.canAddChildren
  ) {
    throw new Error('drive_folder');
  }
  return { email, folderId: folder.id, folderName: folder.name || '3d โคมไฟ' };
}

export async function listDriveBackups(accessToken, folderId = DRIVE_FOLDER_ID) {
  if (!isValidFolderId(folderId)) throw new Error('drive_folder');
  const q = `'${folderId}' in parents and trashed = false and mimeType != 'application/vnd.google-apps.folder'`;
  const params = new URLSearchParams({
    q,
    orderBy: 'modifiedTime desc',
    pageSize: '20',
    fields: 'files(id,name,size,modifiedTime,mimeType)',
  });
  const res = await driveFetch(`${DRIVE_API}/files?${params}`, accessToken);
  const data = await res.json();
  const files = Array.isArray(data?.files) ? data.files : [];
  return files
    .filter(f => typeof f?.name === 'string' && /\.json$/i.test(f.name))
    .map(f => ({
      id: f.id,
      name: f.name,
      size: Number(f.size) || 0,
      modifiedTime: f.modifiedTime || '',
    }));
}

export async function uploadEncryptedBackup(
  accessToken,
  bundleText,
  { folderId = DRIVE_FOLDER_ID, fileName = DRIVE_BACKUP_NAME } = {}
) {
  assertEncryptedBackup(bundleText);
  await verifyDriveAccess(accessToken, folderId);

  const existingFiles = await listDriveBackups(accessToken, folderId);
  const existing = existingFiles.find(f => f.name === fileName);

  if (existing) {
    const res = await driveFetch(
      `${DRIVE_UPLOAD_API}/files/${encodeURIComponent(existing.id)}?uploadType=media&fields=id,name,size,modifiedTime`,
      accessToken,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json; charset=UTF-8' },
        body: bundleText,
      }
    );
    const saved = await res.json();
    return {
      id: saved.id,
      name: saved.name || fileName,
      size: Number(saved.size) || bundleText.length,
      modifiedTime: saved.modifiedTime || new Date().toISOString(),
      updated: true,
    };
  }

  const boundary = 'komfai_enc_' + crypto.randomUUID().replace(/-/g, '');
  const metadata = JSON.stringify({
    name: fileName,
    parents: [folderId],
    mimeType: 'application/json',
  });
  const multipartBody =
    `--${boundary}\r\n` +
    'Content-Type: application/json; charset=UTF-8\r\n\r\n' +
    `${metadata}\r\n` +
    `--${boundary}\r\n` +
    'Content-Type: application/json; charset=UTF-8\r\n\r\n' +
    `${bundleText}\r\n` +
    `--${boundary}--`;

  const res = await driveFetch(
    `${DRIVE_UPLOAD_API}/files?uploadType=multipart&fields=id,name,size,modifiedTime`,
    accessToken,
    {
      method: 'POST',
      headers: { 'Content-Type': `multipart/related; boundary=${boundary}` },
      body: multipartBody,
    }
  );
  const saved = await res.json();
  return {
    id: saved.id,
    name: saved.name || fileName,
    size: Number(saved.size) || bundleText.length,
    modifiedTime: saved.modifiedTime || new Date().toISOString(),
    updated: false,
  };
}

export async function downloadEncryptedBackup(accessToken, fileId, folderId = DRIVE_FOLDER_ID) {
  if (!isValidFolderId(fileId) || !isValidFolderId(folderId)) throw new Error('drive_folder');
  await verifyDriveAccess(accessToken, folderId);

  const metaRes = await driveFetch(
    `${DRIVE_API}/files/${encodeURIComponent(fileId)}?fields=id,name,parents,trashed`,
    accessToken
  );
  const meta = await metaRes.json();
  if (meta?.trashed || !Array.isArray(meta?.parents) || !meta.parents.includes(folderId)) {
    throw new Error('drive_folder');
  }

  const mediaRes = await driveFetch(
    `${DRIVE_API}/files/${encodeURIComponent(fileId)}?alt=media`,
    accessToken
  );
  const text = await mediaRes.text();
  assertEncryptedBackup(text);
  return text;
}

let gisLoadPromise = null;
function loadGoogleIdentityServices() {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return Promise.reject(new Error('drive_failed'));
  }
  if (window.google?.accounts?.oauth2?.initTokenClient) return Promise.resolve();
  if (gisLoadPromise) return gisLoadPromise;
  gisLoadPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = GIS_SCRIPT_URL;
    script.async = true;
    script.defer = true;
    script.onload = () => {
      if (window.google?.accounts?.oauth2?.initTokenClient) resolve();
      else {
        gisLoadPromise = null;
        reject(new Error('drive_failed'));
      }
    };
    script.onerror = () => {
      gisLoadPromise = null;
      reject(new Error('drive_failed'));
    };
    document.head.append(script);
  });
  return gisLoadPromise;
}

export async function requestDriveAccessToken(clientId) {
  const trimmed = clientId?.trim() || '';
  if (!isValidClientId(trimmed)) throw new Error('drive_client_id');
  await loadGoogleIdentityServices();
  return new Promise((resolve, reject) => {
    const client = window.google.accounts.oauth2.initTokenClient({
      client_id: trimmed,
      scope: DRIVE_SCOPE,
      hint: DRIVE_OWNER_EMAIL,
      callback: (resp) => {
        if (resp?.access_token) resolve(resp.access_token);
        else reject(new Error('drive_auth'));
      },
      error_callback: () => reject(new Error('drive_auth')),
    });
    client.requestAccessToken({ prompt: '' });
  });
}

// Holds the Google OAuth access token strictly in memory (never written to disk)
// and wipes it automatically when the Admin session locks or signs out.
export class DriveSession {
  #token = '';

  constructor(folderId = DRIVE_FOLDER_ID) {
    this.folderId = folderId;
    this.folderName = '3d โคมไฟ';
    this.email = '';
    this.autoSync = true;
    this.lastSyncedAt = '';
  }

  get connected() {
    return Boolean(this.#token);
  }

  get savedClientId() {
    try {
      const value = localStorage.getItem(CLIENT_ID_STORAGE_KEY) || '';
      return isValidClientId(value) ? value : '';
    } catch {
      return '';
    }
  }

  saveClientId(clientId) {
    const trimmed = clientId?.trim() || '';
    try {
      if (isValidClientId(trimmed)) localStorage.setItem(CLIENT_ID_STORAGE_KEY, trimmed);
      else localStorage.removeItem(CLIENT_ID_STORAGE_KEY);
    } catch { /* ignore */ }
  }

  async connectWithToken(accessToken) {
    const token = accessToken?.trim() || '';
    if (!token) throw new Error('drive_auth');
    const info = await verifyDriveAccess(token, this.folderId);
    this.#token = token;
    this.email = info.email;
    this.folderName = info.folderName;
    return info;
  }

  async connectWithClientId(clientId) {
    const trimmed = clientId?.trim() || '';
    if (!isValidClientId(trimmed)) throw new Error('drive_client_id');
    const token = await requestDriveAccessToken(trimmed);
    const info = await this.connectWithToken(token);
    this.saveClientId(trimmed);
    return info;
  }

  disconnect() {
    const token = this.#token;
    this.#token = '';
    this.email = '';
    this.lastSyncedAt = '';
    if (token && typeof window !== 'undefined' && window.google?.accounts?.oauth2?.revoke) {
      try { window.google.accounts.oauth2.revoke(token, () => {}); } catch { /* ignore */ }
    }
  }

  async listBackups() {
    if (!this.#token) throw new Error('drive_auth');
    return listDriveBackups(this.#token, this.folderId);
  }

  async backupCatalog(catalogDB) {
    if (!this.#token) throw new Error('drive_auth');
    const bundleText = await catalogDB.exportBundleJSON();
    const result = await uploadEncryptedBackup(this.#token, bundleText, { folderId: this.folderId });
    this.lastSyncedAt = result.modifiedTime || new Date().toISOString();
    return result;
  }

  async downloadBackup(fileId) {
    if (!this.#token) throw new Error('drive_auth');
    return downloadEncryptedBackup(this.#token, fileId, this.folderId);
  }
}
