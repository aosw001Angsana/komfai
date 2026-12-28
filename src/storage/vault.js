// Local credentials unlock this browser's AES-256-GCM vault.
// GitHub independently authorizes the repository owner before publishing to Pages.
const encoder = new TextEncoder();
const decoder = new TextDecoder();
const random = size => crypto.getRandomValues(new Uint8Array(size));
const fromBase64 = b64 => Uint8Array.from(atob(b64), c => c.charCodeAt(0));

// Salted PBKDF2-SHA256 (600,000 iterations) verifier for the configured admin account.
const AUTH_SALT = fromBase64('wtAgcg9fgn5ZqSDmqEcGug==');
const AUTH_DIGEST = fromBase64('DHUYkGTmXk2a/vcItUQMOpcHe7ZUFw4CpZ+G6kVBkFY=');

const AUTH_VERIFIER = { salt: AUTH_SALT, digest: AUTH_DIGEST };

function constantTimeEqual(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

export async function deriveCredentialDigest(username, password, salt) {
  const user = typeof username === 'string' ? username.trim() : '';
  const pass = typeof password === 'string' ? password : '';
  const material = await crypto.subtle.importKey(
    'raw', encoder.encode(`${user}\n${pass}`), 'PBKDF2', false, ['deriveBits']
  );
  return new Uint8Array(await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations: 600000, hash: 'SHA-256' },
    material, 256
  ));
}

export async function verifyAdminCredentials(username, password, verifier = AUTH_VERIFIER) {
  const user = typeof username === 'string' ? username.trim() : '';
  const pass = typeof password === 'string' ? password : '';
  if (!user || !pass) throw new Error('admin_bad_credentials');
  const digest = await deriveCredentialDigest(user, pass, verifier.salt);
  if (!constantTimeEqual(digest, verifier.digest)) {
    throw new Error('admin_bad_credentials');
  }
}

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

export async function verifyOwner(token) {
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

export async function unlockVault(config, { username, password }, verifier = AUTH_VERIFIER) {
  await verifyAdminCredentials(username, password, verifier);
  const salt = config?.salt ?? random(16);
  const key = await deriveKey(password, salt);
  const saved = config ? await readJSON(key, 'admin-login', config) : null;
  const remember = Boolean(config?.remember && saved?.token);
  const nextConfig = config || {
    ...(await sealJSON(key, 'admin-login', { token: null })),
    salt,
    remember: false,
  };
  return { key, token: saved?.token || null, config: { ...nextConfig, remember } };
}

export async function savePublishToken(key, config, { token, remember = false }) {
  const trimmed = typeof token === 'string' ? token.trim() : '';
  await verifyOwner(trimmed);
  const secret = await sealJSON(key, 'admin-login', { token: remember ? trimmed : null });
  return {
    token: trimmed,
    config: { ...secret, salt: config.salt, remember: Boolean(remember) },
  };
}
