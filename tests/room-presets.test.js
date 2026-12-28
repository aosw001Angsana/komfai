import { test } from 'node:test';
import assert from 'node:assert/strict';
import { defaultState, setRoomPreset, showSideLamps } from '../src/state.js';

test('manual room presets preserve the room, product and placement', () => {
  const room = defaultState();
  room.room = 'staircase';
  room.fixture.offsetX = 0.4;
  const original = structuredClone(room);
  for (const [preset, floor, layout] of [
    ['grove', 'oak', 'open'],
    ['dusk', 'terrazzo', 'lounge'],
    ['ivory', 'marble', 'conversation'],
  ]) {
    setRoomPreset(room, preset);
    assert.equal(room.floorStyle, floor);
    assert.equal(room.decor.layout, layout);
    assert.equal(room.room, original.room);
    assert.equal(room.productId, original.productId);
    assert.deepEqual(room.fixture, original.fixture);
    assert.ok(room.lamps.main.on && room.lamps.cove.on);
  }
});

test('an unknown preset leaves the existing room unchanged', () => {
  const room = defaultState();
  setRoomPreset(room, 'other');
  assert.deepEqual(room, defaultState());
});

test('Floor + Table hides decorative living-room side lamps across all presets', () => {
  const room = defaultState();
  assert.equal(showSideLamps(room.decor, 'ceiling'), true);
  assert.equal(showSideLamps(room.decor, 'wall'), true);
  assert.equal(showSideLamps(room.decor, 'floor'), false);
  for (const preset of ['ivory', 'grove', 'dusk']) {
    setRoomPreset(room, preset);
    assert.equal(showSideLamps(room.decor, 'floor'), false);
    assert.equal(showSideLamps(room.decor, 'ceiling'), true);
  }
  room.decor.sideLamps = false;
  assert.equal(showSideLamps(room.decor, 'ceiling'), false);
});
