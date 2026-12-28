import { instructions, validPrompt, validateDesign } from './schema.js';

export async function generateDesign({ request, current }, token) {
  if (!validPrompt(request) || !token) throw new Error('invalid');
  const settings = validateDesign(current);
  const response = await fetch('https://models.github.ai/inference/chat/completions', {
    method: 'POST', redirect: 'error', credentials: 'omit', referrerPolicy: 'no-referrer',
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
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
  if (!response.ok) throw new Error('model');
  const result = await response.json();
  return validateDesign(JSON.parse(result.choices[0].message.content));
}
