import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three/webgpu';
import { Controller } from '../src/controls/Controller.js';
import { defaultState, setViewZoom, viewZoom } from '../src/state.js';

test('zoom is bounded, and each view remembers its own magnification without resizing the fixture', () => {
  const state = defaultState();
  const original = { ...state.fixture };
  assert.equal(viewZoom(state), 100);
  assert.equal(setViewZoom(state, 10), 50);
  state.view = 'chandelier';
  assert.equal(viewZoom(state), 100);
  assert.equal(setViewZoom(state, 300), 250);
  assert.equal(setViewZoom(state, 127.8), 128);
  assert.equal(viewZoom(state, 'room'), 50);
  assert.equal(viewZoom(state), 128);
  assert.deepEqual(state.fixture, original);
});

test('lens zoom preserves the off-centre subject, survives reframing and restores the room zoom', () => {
  const camera = new THREE.PerspectiveCamera(65, 1.6, 0.05, 160);
  const state = defaultState();
  state.roomZoom = 80;
  const room = { pos: [0, 1.6, 4], yaw: 0, pitch: 0 };
  const close = { pos: [-2, 2, 1], yaw: 0, pitch: 0, shiftX: -0.15, shiftY: 0.04 };
  class TestController extends Controller {
    _bindEvents() {}
  }
  const controller = new TestController({
    camera,
    getRoomSpec: () => ({ w: 8, h: 6, d: 10, views: { room } }),
    getMountType: () => 'wall',
    callbacks: {
      getFixtureView: () => close,
      getZoom: view => viewZoom(state, view),
    },
  });
  controller.goView('chandelier', true);
  const centre = () => new THREE.Vector3(-2, 2, 0).project(camera);
  const radius = () => new THREE.Vector3(-1.9, 2, 0).project(camera).x - centre().x;
  const before = centre(), extent = radius();
  state.view = 'chandelier';
  controller.setZoom(setViewZoom(state, 150));
  assert.ok(Math.abs(radius() / extent - 1.5) < 1e-6);
  assert.ok(centre().distanceTo(before) < 1e-6);
  controller.goView('chandelier', true);
  assert.equal(camera.zoom, 1.5);
  controller.goView('room', true);
  assert.equal(camera.zoom, 0.8);
  assert.equal(camera.view.enabled, false);
  assert.equal(camera.fov, 65);
});
