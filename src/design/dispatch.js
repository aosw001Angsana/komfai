import { unpackDesign, validPrompt, validateDesign } from './schema.js';

const repo = 'https://api.github.com/repos/aosw001Angsana/komfai';
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

// The owner token is sent only to this repository. Each reply must match
// the random request ID and a run triggered on main by the owner.
export async function requestDesign(token, request, settings, signal) {
  if (!validPrompt(request)) throw new Error('invalid');
  const current = validateDesign(settings);
  const id = crypto.randomUUID();
  const end = Date.now() + 120000;
  let anonymousRead = false;
  async function api(path, body) {
    signal.throwIfAborted();
    const headers = { Accept: 'application/vnd.github+json' };
    if (body || !anonymousRead) headers.Authorization = 'Bearer ' + token;
    if (body) headers['Content-Type'] = 'application/json';
    const res = await fetch(repo + path, {
      headers, signal, method: body ? 'POST' : 'GET', body: body && JSON.stringify(body),
      credentials: 'omit', redirect: 'error', cache: 'no-store', referrerPolicy: 'no-referrer',
    });
    // Contents-only tokens can dispatch. Public workflow metadata needs no token.
    if (!body && !anonymousRead && [403, 404].includes(res.status)) {
      anonymousRead = true;
      return api(path);
    }
    if (res.status === 429 || res.headers.get('x-ratelimit-remaining') === '0' && !res.ok) throw new Error('limit');
    if (!res.ok) throw new Error(body ? 'denied' : 'failed');
    if (!body) return res.json();
  }
  await api('/dispatches', { event_type: 'komfai-design', client_payload: { id, request, current } });
  let runId;
  while (Date.now() < end) {
    await delay(runId ? 5000 : 3200);
    if (!runId) {
      const { workflow_runs } = await api('/actions/workflows/design.yml/runs?event=repository_dispatch&branch=main&per_page=25');
      const run = workflow_runs.find(r => r.display_title === 'Studio ' + id &&
        r.actor?.id === 353350409 && r.head_branch === 'main' && r.event === 'repository_dispatch');
      if (!Number.isSafeInteger(run?.id)) continue;
      runId = run.id;
    }
    const { jobs } = await api('/actions/runs/' + runId + '/jobs');
    const result = jobs.find(j => j.name.startsWith('Settings '));
    if (result) {
      const code = result.name.slice('Settings '.length);
      if (['setup', 'limit', 'failed', 'invalid'].includes(code)) throw new Error(code);
      return unpackDesign(code);
    }
    if (jobs.some(j => j.conclusion && j.conclusion !== 'success')) throw new Error('failed');
  }
  throw new Error('timeout');
}
