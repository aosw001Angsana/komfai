import { instructions, validPrompt, validateDesign } from './schema.js';

export async function generateDesign({ request, current }, token) {
  if (!validPrompt(request) || !token) throw new Error('invalid');
  const settings = validateDesign(current);
  const response = await fetch('https://models.github.ai/inference/chat/completions', {
    method: 'POST', redirect: 'error', credentials: 'omit', referrerPolicy: 'no-referrer',
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json', Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' },
    body: JSON.stringify({
      model: 'openai/gpt-4.1-mini', max_tokens: 400, temperature: 0.35,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: instructions },
        { role: 'user', content: JSON.stringify({ request, current: settings }) },
      ],
    }),
    signal: AbortSignal.timeout(30000),
  });
  if (response.status === 429) throw new Error('limit');
  if (!response.ok) {
    const detail = await response.json().catch(() => ({}));
    const code = String(detail?.error?.code ?? detail?.code ?? '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
    throw new Error('model-' + response.status + '-' + code);
  }
  const result = await response.json().catch(() => { throw new Error('model-' + response.status + '-not-json'); });
  const choice = result?.choices?.[0];
  const content = choice?.message?.content?.trim() ?? '';
  if (!content || choice.finish_reason === 'length') throw new Error('model-200-incomplete');
  let plan;
  try { plan = JSON.parse(content.replace(/^```(?:json)?\s*|\s*```$/gi, '')); }
  catch { throw new Error('model-200-output-format'); }
  return validateDesign(plan);
}
