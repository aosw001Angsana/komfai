import { appendFileSync, readFileSync } from 'node:fs';
import { generateDesign } from '../src/design/model.js';
import { packDesign } from '../src/design/schema.js';

// The event file is handled as data only. Never interpolate request text in a shell or log.
const event = JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH, 'utf8'));
let result = 'setup';
if (event.client_payload?.check === true) {
  // Verify the owner-only path without making a billable API request.
  result = process.env.OPENAI_API_KEY ? 'ready' : 'setup';
} else if (process.env.OPENAI_API_KEY) {
  try {
    const design = await generateDesign(event.client_payload, process.env.OPENAI_API_KEY);
    // Only validated appearance settings can reach a public run.
    result = packDesign(design);
  } catch (error) {
    result = ['limit', 'setup', 'invalid'].includes(error.message) ? error.message : 'failed';
  }
}
appendFileSync(process.env.GITHUB_OUTPUT, 'plan=' + result + '\n');
