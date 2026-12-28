import * as THREE from 'three/webgpu';
import { ZOOM } from '../state.js';

// First-person look-around + walk-on-floor (WASD + Arrows, Thai & English safe via e.code)
// + drag-to-move active fixture across dynamic multi-room bounds!
export class Controller {
  constructor({ camera, canvas, getRoomSpec, getSceneRoot, getFixtureHolder, getMountType, callbacks }) {
    this.camera = camera;
    this.canvas = canvas;
    this.getRoomSpec = getRoomSpec;
    this.getSceneRoot = getSceneRoot;
    this.getFixtureHolder = getFixtureHolder;
    this.getMountType = getMountType;
    this.cb = callbacks;

    this.mode = 'look';
    this.pos = new THREE.Vector3(0, 1.72, 3.15);
    this.yaw = 0;
    this.pitch = 0.14;
    this.eyeLevel = 1.70;

    this.anim = null;
    this.shiftX = this.shiftY = 0;
    this.keys = new Set();
    this.ray = new THREE.Raycaster();
    this.ndc = new THREE.Vector2();
    this.dragPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    this.hitPt = new THREE.Vector3();

    this.pointerDown = null;
    this.draggingCam = false;
    this.draggingFixture = false;
    this.dragOffset = new THREE.Vector3();

    this._applyCamera();
    this._bindEvents();
  }

  setMode(mode) {
    this.mode = mode;
    this.canvas.style.cursor = mode === 'move' ? 'grab' : 'default';
  }

  setEyeLevel(y) {
    this.eyeLevel = THREE.MathUtils.clamp(y, 1.0, 2.2);
    this.pos.y = this.eyeLevel;
    this._applyCamera();
  }

  setFov(fov) {
    this.camera.fov = THREE.MathUtils.clamp(fov, 28, 84);
    this.camera.updateProjectionMatrix();
  }

  // Magnify around the optical centre, preserving the fixture size and the
  // base framing even if a wall or furniture is directly behind the camera.
  setZoom(percent) {
    this.camera.zoom = percent / 100;
    if (this.anim?.zoom1 != null) this.anim.zoom0 = this.anim.zoom1 = this.camera.zoom;
    this.camera.updateProjectionMatrix();
  }

  goView(name, instant = false) {
    const spec = this.getRoomSpec();
    let v = name === 'chandelier' ? this.cb.getFixtureView() : spec.views[name] || spec.views.room;
    if (!v) return;
    if (name === 'room' && this.getMountType() === 'wall' && this.camera.aspect < 1) {
      // A portrait crop of the wide foyer would cut off its left display.
      const [x, , z] = spec.mountWall;
      const angle = Math.atan2(v.pos[0] - x, v.pos[2] - z);
      v = { ...v, yaw: THREE.MathUtils.lerp(v.yaw, angle, 0.65) };
    }
    const targetPos = new THREE.Vector3(v.pos[0], v.pos[1], v.pos[2]);
    const zoom = this.cb.getZoom(name) / 100;
    if (instant) {
      this.pos.copy(targetPos);
      this.yaw = v.yaw;
      this.pitch = v.pitch;
      this.camera.zoom = zoom;
      this._shiftLens(v.shiftX ?? 0, v.shiftY ?? 0);
      this.anim = null;
      this._applyCamera();
      return;
    }
    this.anim = {
      start: performance.now(),
      p0: this.pos.clone(),
      p1: targetPos,
      y0: this.yaw,
      y1: this._nearestAngle(this.yaw, v.yaw),
      pt0: this.pitch,
      pt1: v.pitch,
      zoom0: this.camera.zoom, zoom1: zoom,
      sx0: this.shiftX, sx1: v.shiftX ?? 0,
      sy0: this.shiftY, sy1: v.shiftY ?? 0,
    };
  }

  _shiftLens(x, y) {
    this.shiftX = x;
    this.shiftY = y;
    const aspect = this.camera.aspect;
    if (!x && !y) this.camera.clearViewOffset();
    else this.camera.setViewOffset(aspect, 1, aspect * x, y, aspect, 1);
  }

  _stopAnimation() {
    // A manual pan or walk can interrupt a transition between two zoom levels.
    if (this.anim?.zoom1 != null) this.setZoom(this.cb.getZoom());
    this.anim = null;
  }

  _nearestAngle(from, to) {
    let diff = ((to - from + Math.PI) % (Math.PI * 2)) - Math.PI;
    if (diff < -Math.PI) diff += Math.PI * 2;
    return from + diff;
  }

  _applyCamera() {
    const spec = this.getRoomSpec();
    const hw = spec.w / 2 - 0.38;
    const hd = spec.d / 2 - 0.38;
    this.pos.x = THREE.MathUtils.clamp(this.pos.x, -hw, hw);
    this.pos.z = THREE.MathUtils.clamp(this.pos.z, -hd, hd);
    this.pos.y = THREE.MathUtils.clamp(this.pos.y, 0.9, spec.h - 0.35);
    this.pitch = THREE.MathUtils.clamp(this.pitch, -1.25, 1.25);

    this.camera.position.copy(this.pos);
    this.camera.quaternion.setFromEuler(new THREE.Euler(this.pitch, this.yaw, 0, 'YXZ'));
    this.camera.updateMatrixWorld(true);
  }

  _raycast(clientX, clientY, objects) {
    const r = this.canvas.getBoundingClientRect();
    this.ndc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    this.ray.setFromCamera(this.ndc, this.camera);
    // Hidden rooms and furnishings must not intercept clicks on visible objects.
    const targets = [];
    for (const root of objects) {
      root.traverseVisible((object) => {
        if (object.isMesh) targets.push(object);
      });
    }
    return this.ray.intersectObjects(targets, false);
  }

  _bindEvents() {
    const el = this.canvas;
    const touches = new Map();
    let pinch = null;
    const fingerDistance = () => {
      const [first, second] = touches.values();
      return Math.max(1, Math.hypot(second.clientX - first.clientX, second.clientY - first.clientY));
    };

    el.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      el.focus({ preventScroll: true });
      el.setPointerCapture(e.pointerId);
      if (e.pointerType === 'touch') {
        touches.set(e.pointerId, e);
        if (touches.size > 1) {
          if (touches.size === 2) pinch = { distance: fingerDistance(), zoom: this.cb.getZoom() };
          // A pinch takes over from a single-finger gesture without clicking or dragging the model.
          if (this.draggingFixture && this.pointerDown?.moved) this.cb.onFixtureDragEnd();
          this.pointerDown = null;
          this.draggingCam = this.draggingFixture = false;
          el.style.cursor = this.mode === 'move' ? 'grab' : 'default';
          return;
        }
      }
      this.pointerDown = { id: e.pointerId, x: e.clientX, y: e.clientY, lastX: e.clientX, lastY: e.clientY, moved: false };
      this._stopAnimation();

      if (this.mode === 'move') {
        const holder = this.getFixtureHolder();
        const hits = holder ? this._raycast(e.clientX, e.clientY, [holder]) : [];
        if (hits.length) {
          this.draggingFixture = true;
          const wall = this.getMountType() === 'wall';
          this.dragPlane.setFromNormalAndCoplanarPoint(
            wall ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0, 1, 0), hits[0].point
          );
          if (this.ray.ray.intersectPlane(this.dragPlane, this.hitPt)) {
            this.dragOffset.subVectors(holder.position, this.hitPt);
          }
          el.style.cursor = 'grabbing';
          return;
        }
      }
      this.draggingCam = true;
    });

    el.addEventListener('pointermove', (e) => {
      if (touches.has(e.pointerId)) {
        touches.set(e.pointerId, e);
        if (pinch && touches.size === 2) {
          this.cb.onZoom(pinch.zoom * fingerDistance() / pinch.distance);
          return;
        }
      }
      if (this.pointerDown?.id !== e.pointerId) return;
      const dx = e.clientX - this.pointerDown.lastX;
      const dy = e.clientY - this.pointerDown.lastY;
      if (Math.hypot(e.clientX - this.pointerDown.x, e.clientY - this.pointerDown.y) > 4) {
        this.pointerDown.moved = true;
      }
      this.pointerDown.lastX = e.clientX;
      this.pointerDown.lastY = e.clientY;

      if (this.draggingFixture) {
        const r = el.getBoundingClientRect();
        this.ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
        this.ray.setFromCamera(this.ndc, this.camera);
        if (this.ray.ray.intersectPlane(this.dragPlane, this.hitPt)) {
          const nx = this.hitPt.x + this.dragOffset.x;
          const nz = this.hitPt.z + this.dragOffset.z;
          this.cb.onFixtureDrag(nx, nz, this.hitPt.y + this.dragOffset.y);
        }
        return;
      }

      if (this.draggingCam) {
        this.yaw += dx * 0.0042;
        this.pitch += dy * 0.0038;
        this._applyCamera();
      }
    });

    const endPointer = (e) => {
      if (touches.delete(e.pointerId)) {
        pinch = touches.size === 2 ? { distance: fingerDistance(), zoom: this.cb.getZoom() } : null;
      }
      if (this.pointerDown?.id !== e.pointerId) return;
      const wasClick = !this.pointerDown.moved;
      const wasDrag = this.draggingFixture;
      this.pointerDown = null;
      this.draggingCam = false;
      this.draggingFixture = false;
      el.style.cursor = this.mode === 'move' ? 'grab' : 'default';

      if (wasDrag && !wasClick) {
        this.cb.onFixtureDragEnd();
        return;
      }

      if (wasClick && e.type === 'pointerup' && wasDrag) {
        this.cb.onSelectView('chandelier');
        return;
      }
      if (wasClick && e.type === 'pointerup' && this.mode === 'look') {
        const hits = this._raycast(e.clientX, e.clientY, [this.getSceneRoot()]);
        if (!hits.length) return;
        const hit = hits[0];
        const ud = hit.object.userData || {};

        if (ud.lamp) {
          this.cb.onSelectView('chandelier');
          return;
        }
        if (ud.surface === 'floor') {
          this.anim = {
            start: performance.now(),
            p0: this.pos.clone(),
            p1: new THREE.Vector3(hit.point.x, this.eyeLevel, hit.point.z),
            y0: this.yaw,
            y1: this.yaw,
            pt0: this.pitch,
            pt1: this.pitch,
          };
        }
      }
    };

    el.addEventListener('pointerup', endPointer);
    el.addEventListener('pointercancel', endPointer);
    el.addEventListener('lostpointercapture', endPointer);

    el.addEventListener('wheel', (e) => {
      e.preventDefault();
      if (!e.deltaY) return;
      if (this.mode === 'move' && !e.ctrlKey) {
        this.cb.onFixtureRotate(Math.sign(e.deltaY) * 10);
        return;
      }
      const step = e.deltaMode === 0 ? Math.min(ZOOM.step, Math.max(1, Math.abs(e.deltaY) / 10)) : ZOOM.step;
      this.cb.onZoom(this.cb.getZoom() - Math.sign(e.deltaY) * step);
    }, { passive: false });

    const isTextInput = (target) => {
      if (document.querySelector('.admin-modal.open')) return true;
      if (!target) return false;
      if (target.tagName === 'TEXTAREA' || target.tagName === 'SELECT') return true;
      if (target.tagName === 'INPUT') {
        const ty = (target.type || '').toLowerCase();
        return ty === 'text' || ty === 'search' || ty === 'email' || ty === 'password' || ty === 'number';
      }
      return false;
    };

    const MOVE_CODES = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ShiftLeft', 'ShiftRight', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);

    addEventListener('keydown', (e) => {
      if (isTextInput(e.target) || (e.target.type === 'range' && e.code.startsWith('Arrow'))) return;
      const code = e.code;

      if ((e.ctrlKey || e.metaKey) && code === 'KeyZ') { e.preventDefault(); this.cb.onUndo(); return; }
      if ((e.ctrlKey || e.metaKey) && code === 'KeyY') { e.preventDefault(); this.cb.onRedo(); return; }
      if (code === 'KeyM') { this.cb.onToggleMode(); return; }
      if (code === 'KeyH') { this.cb.onToggleUI(); return; }
      if (code === 'KeyL') { this.cb.onToggleAllLamps(); return; }
      if (code.startsWith('Digit')) {
        const idx = Number(code.slice(5)) - 1;
        const names = Object.keys(this.getRoomSpec().views);
        if (idx >= 0 && idx < names.length) {
          this.cb.onSelectView(names[idx]);
          return;
        }
      }

      if (this.mode === 'move') {
        const step = e.shiftKey ? 0.10 : 0.02;
        if (code === 'KeyQ') { this.cb.onFixtureRotate(10); return; }
        if (code === 'KeyE') { this.cb.onFixtureRotate(-10); return; }
        if (code === 'ArrowLeft')  { e.preventDefault(); this.cb.onFixtureNudge(-step, 0); return; }
        if (code === 'ArrowRight') { e.preventDefault(); this.cb.onFixtureNudge(step, 0); return; }
        if (code === 'ArrowUp')    { e.preventDefault(); this.cb.onFixtureNudge(0, -step); return; }
        if (code === 'ArrowDown')  { e.preventDefault(); this.cb.onFixtureNudge(0, step); return; }
      }

      if (MOVE_CODES.has(code)) {
        if (code.startsWith('Arrow') && e.target?.tagName === 'INPUT') return;
        if (code.startsWith('Arrow')) e.preventDefault();
        this.keys.add(code);
      }
    });

    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => this.keys.clear());
  }

  update(dt) {
    let dirty = false;

    if (this.anim) {
      const t = Math.min(1, (performance.now() - this.anim.start) / 520);
      const e = 1 - Math.pow(1 - t, 3);
      this.pos.lerpVectors(this.anim.p0, this.anim.p1, e);
      this.yaw = THREE.MathUtils.lerp(this.anim.y0, this.anim.y1, e);
      this.pitch = THREE.MathUtils.lerp(this.anim.pt0, this.anim.pt1, e);
      if (this.anim.sx1 != null) {
        this.camera.zoom = THREE.MathUtils.lerp(this.anim.zoom0, this.anim.zoom1, e);
        this._shiftLens(THREE.MathUtils.lerp(this.anim.sx0, this.anim.sx1, e),
          THREE.MathUtils.lerp(this.anim.sy0, this.anim.sy1, e));
      }
      if (t >= 1) this.anim = null;
      dirty = true;
    }

    const fwd = this.keys.has('KeyW') || (this.mode === 'look' && this.keys.has('ArrowUp'));
    const back = this.keys.has('KeyS') || (this.mode === 'look' && this.keys.has('ArrowDown'));
    const left = this.keys.has('KeyA') || (this.mode === 'look' && this.keys.has('ArrowLeft'));
    const right = this.keys.has('KeyD') || (this.mode === 'look' && this.keys.has('ArrowRight'));

    if (!this.draggingFixture && (fwd || back || left || right)) {
      this._stopAnimation();
      const fast = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
      const speed = (fast ? 3.6 : 1.95) * dt;
      const fwdX = -Math.sin(this.yaw), fwdZ = -Math.cos(this.yaw);
      const rightX = Math.cos(this.yaw), rightZ = -Math.sin(this.yaw);
      if (fwd)   { this.pos.x += fwdX * speed;   this.pos.z += fwdZ * speed;   dirty = true; }
      if (back)  { this.pos.x -= fwdX * speed;   this.pos.z -= fwdZ * speed;   dirty = true; }
      if (right) { this.pos.x += rightX * speed; this.pos.z += rightZ * speed; dirty = true; }
      if (left)  { this.pos.x -= rightX * speed; this.pos.z -= rightZ * speed; dirty = true; }
    }

    if (dirty) this._applyCamera();
    return dirty;
  }
}
