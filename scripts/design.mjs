import { appendFileSync, readFileSync } from 'node:fs';
import { generateDesign } from '../src/design/model.js';

// The event file is handled as data only. Never interpolate request text in a shell or log.
const event = JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH, 'utf8'));
const smoke = process.env.GITHUB_EVENT_NAME === 'workflow_dispatch';
const input = smoke ? { request: 'พื้นไม้โอ๊ค โซฟาสีครีม', current: { room: 'living' } } : event.client_payload;
let result;
try {
  const design = await generateDesign(input, process.env.GH_MODELS_TOKEN);
  if (smoke && (design.floor !== 'oak' || !design.sofa)) throw new Error('invalid');
  // Only validated, single-line appearance settings can reach a public run.
  result = JSON.stringify(design);
} catch (error) {
  result = error.message === 'limit' ? 'limit' : 'failed';
  const code = /^(model-\d+-[A-Za-z0-9_-]*|invalid|limit)$/.test(error.message) ? error.message : error.name;
  console.error('::error::Design unavailable (' + code + '). Check GitHub Models access and quotas.');
  process.exitCode = 1;
}
appendFileSync(process.env.GITHUB_OUTPUT, 'plan=' + result + '\n');
