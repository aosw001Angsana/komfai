import { instructions, validPrompt, validateDesign } from './schema.js';

// Server-side only. The Pages application never receives an OpenAI credential.
export async function generateDesign({ request, current }, token) {
  if (!validPrompt(request)) throw new Error('invalid');
  if (!token) throw new Error('setup');
  const settings = validateDesign(current);
  const response = await fetch('https://api.openai.com/v1/responses', {
    method: 'POST', redirect: 'error', credentials: 'omit',
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: 'gpt-5-mini', store: false, max_output_tokens: 1200,
      reasoning: { effort: 'minimal' },
      text: { format: { type: 'json_object' } },
      instructions, input: JSON.stringify({ request, current: settings }),
    }),
    signal: AbortSignal.timeout(45000),
  });
  if (response.status === 429) throw new Error('limit');
  if ([401, 403].includes(response.status)) throw new Error('setup');
  if (!response.ok) throw new Error('failed');
  const result = await response.json();
  const message = result.output?.find(m => m.type === 'message');
  const text = message?.content?.find(part => part.type === 'output_text')?.text;
  if (result.status !== 'completed' || !text) throw new Error('invalid');
  return validateDesign(JSON.parse(text));
}
