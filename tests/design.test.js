import { test } from 'node:test';
import assert from 'node:assert/strict';
import { defaultState } from '../src/state.js';
import { localDesign, applyDesign, roomSettings, snapshot, styled } from '../src/design/room.js';
import { validateDesign, packDesign, unpackDesign, validPrompt } from '../src/design/schema.js';
import { generateDesign } from '../src/design/model.js';
import { requestDesign } from '../src/design/dispatch.js';

test('Thai and English instant controls change the room and leave the selected product alone', () => {
  const s = defaultState();
  const prior = snapshot(s);
  const example = 'เปลี่ยนห้องนี้เป็นสไตล์ Modern Luxury เพิ่มโซฟาสีครีมและพื้นหินอ่อน';
  applyDesign(s, localDesign(example));
  assert.equal(s.materials.sofa, '#efdfc6');
  assert.equal(s.floorStyle, 'marble');
  applyDesign(s, localDesign('โถงบันได เปิดไฟซ่อน ซ่อนพรม 18:30'));
  assert.equal(s.room, 'staircase');
  assert.equal(s.time, 18.5);
  assert.equal(s.lamps.cove.on, true);
  assert.equal(s.decor.rug, false);
  applyDesign(s, localDesign('green sofa, oak floor, morning'));
  assert.equal(s.room, 'living');
  assert.equal(s.materials.sofa, '#4f6957');
  assert.equal(s.floorStyle, 'oak');
  assert.equal(s.time, 8.5);
  assert.deepEqual(localDesign('สวัสดี'), {});
  assert.equal(s.productId, defaultState().productId);
  Object.assign(s, prior);
  assert.deepEqual(s, defaultState());
});

test('only an allowlisted design can pass between the workflow and the renderer', () => {
  const s = defaultState();
  for (const look of ['ivory', 'grove', 'dusk']) {
    applyDesign(s, styled(look));
    const plan = roomSettings(s);
    const code = packDesign(plan);
    assert.deepEqual(unpackDesign(code), plan);
    assert.ok(code.length < 215);
    assert.doesNotMatch(code, /\s|#|\$/);
  }
  for (const bad of [{ room:'secret' }, { time:99 }, { time: NaN }, { sofa: 'javascript:alert(1)' },
    { token:'password' }, { fixture:{ scale: 10 } }, { plants:'false' }, { modelMeta: {} }, { url: 'https://example.com' },
    JSON.parse('{"__proto__":{"plants":false}}')]) {
    assert.throws(() => validateDesign(bad), /invalid/);
  }
  assert.throws(() => unpackDesign('v1.bad-json'), /invalid/);
  assert.equal(validPrompt('try github_pat_example'), false);
  assert.equal(validPrompt('x'.repeat(501)), false);
});

test('Responses request never contains the owner credential, product, uploads or saved drafts', async t => {
  const s = defaultState();
  s.admin = { token: 'private-admin-token', image: 'private-file.glb' };
  const current = roomSettings(s);
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url, 'https://api.openai.com/v1/responses');
    assert.equal(options.headers.Authorization, 'Bearer mock-secret');
    assert.equal(JSON.parse(options.body).store, false);
    assert.doesNotMatch(options.body, /private-admin-token|private-file|mock-secret|modern_luxury_pendant/);
    return Response.json({ status:'completed', output: [{type:'reasoning'}, {type:'message',
      content:[{type:'output_text', text:'{"floor":"marble","sofa":"#f0dede"}'}]}] });
  });
  const input = { request: 'โซฟาครีม', current, file: s.admin.image };
  assert.deepEqual(await generateDesign(input, 'mock-secret'), {floor:'marble', sofa:'#f0dede'});
  await assert.rejects(generateDesign(input, ''), /setup/);
});

test('only a matching owner run applies and the client can read public results without a privileged token', async t => {
  let title;
  t.mock.method(globalThis, 'setTimeout', fn => fn());
  t.mock.method(globalThis, 'fetch', async (url, opts) => {
    assert.equal(new URL(url).origin, 'https://api.github.com');
    if (url.endsWith('/dispatches')) {
      assert.equal(opts.headers.Authorization, 'Bearer owner');
      const payload = JSON.parse(opts.body).client_payload;
      title = 'Studio ' + payload.id;
      assert.deepEqual(Object.keys(payload).sort(), ['current', 'id', 'request']);
      return new Response(null, { status: 204 });
    }
    if (opts.headers.Authorization) return Response.json({}, {status:403});
    if (url.includes('design.yml/runs')) {
      const run = {display_title:title, event:'repository_dispatch', head_branch:'main', actor:{ id:353350409 }, id:12};
      return Response.json({workflow_runs:[{...run, id:10, actor:{id:9}}, {...run,id:11,display_title:'other'}, run]});
    }
    assert.ok(url.endsWith('/runs/12/jobs'));
    return Response.json({ jobs:[{name:'Settings ' + packDesign({ sofa:'#ccddcc' })}] });
  });
  const result = await requestDesign('owner', 'new sofa', roomSettings(defaultState()), new AbortController().signal);
  assert.deepEqual(result, { sofa:'#ccddcc' });
});
