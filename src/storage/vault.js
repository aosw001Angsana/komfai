// The password unlocks this browser's local files. GitHub independently
// authorizes the administrator and every write to the public repository.
const encoder = new TextEncoder();
const decoder = new TextDecoder();
const random = size => crypto.getRandomValues(new Uint8Array(size));

export async function deriveKey(password, salt) {
  const material = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations: 600000, hash: 'SHA-256' },
    material, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'],
  );
}

export async function seal(key, purpose, bytes) {
  const iv = random(12);
  const algorithm = { name: 'AES-GCM', iv, additionalData: encoder.encode(purpose) };
  return { iv, ciphertext: await crypto.subtle.encrypt(algorithm, key, bytes) };
}

export async function unseal(key, purpose, { iv, ciphertext }) {
  const algorithm = { name: 'AES-GCM', iv, additionalData: encoder.encode(purpose) };
  try { return await crypto.subtle.decrypt(algorithm, key, ciphertext); }
  catch { throw new Error('admin_bad_password'); }
}

export function sealJSON(key, purpose, data) {
  return seal(key, purpose, encoder.encode(JSON.stringify(data)));
}

export async function readJSON(key, purpose, record) {
  return JSON.parse(decoder.decode(await unseal(key, purpose, record)));
}

async function verifyOwner(token) {
  if (!token?.startsWith('github_pat_')) throw new Error('publish_auth');
  const get = async path => {
    const res = await fetch('https://api.github.com/' + path, {
      credentials: 'omit', cache: 'no-store', redirect: 'error', referrerPolicy: 'no-referrer',
      headers: { Authorization: 'Bearer ' + token, Accept: 'application/vnd.github+json' },
    });
    if (!res.ok) throw new Error('publish_auth');
    return res.json();
  };
  const user = await get('user');
  if (user.id !== 353350409) throw new Error('admin_not_owner');
  const repo = await get('repos/aosw001Angsana/komfai');
  if (repo.owner?.id !== user.id || !repo.permissions?.push) throw new Error('publish_auth');
}

export async function unlockVault(config, { password, token, remember }) {
  if (!config && password.length < 12) throw new Error('admin_password_min');
  const salt = config?.salt ?? random(16);
  const key = await deriveKey(password, salt);
  const saved = config ? await readJSON(key, 'admin-login', config) : null;
  const credential = token || saved?.token;
  await verifyOwner(credential);
  const secret = await sealJSON(key, 'admin-login', { token: remember ? credential : null });
  return { key, token: credential, config: { ...secret, salt, remember } };
}
