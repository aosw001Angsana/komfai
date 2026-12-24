import * as THREE from 'three/webgpu';
import { ROOM } from '../scene/room.js';

export const VIEWPOINTS = {
  room:       { pos: [1.62, 1.54, 1.88],  yaw: 0.45,  pitch: -0.02 },
  chandelier: { pos: [1.18, 2.18, 1.24],  yaw: 0.68,  pitch: 0.14 },
  window:     { pos: [-1.10, 1.54, 0.95], yaw: -0.42, pitch: -0.04 },
  door:       { pos: [-0.95, 1.54, -1.25], yaw: -2.72, pitch: -0.04 },
};

// First-person look-around + walk-on-floor + drag-to-move-furniture controller
export class Controller {
  constructor({ camera, canvas, room, callbacks }) {
    this.camera = camera;
    this.canvas = canvas;
    this.room = room;
    this.cb = callbacks;

    this.mode = 'look'; // 'look' | 'move'
    this.pos = new THREE.Vector3(1.46, 1.58, 1.88);
    this.yaw = 0.44;   // 0 = looking toward -Z (window), +PI/2 = looking toward -X (mirror)
    this.pitch = -0.14;
    this.eyeLevel = 1.56;
    this.fov = 62;

    this.anim = null;
    this.keys = new Set();
    this.ray = new THREE.Raycaster();
    this.ndc = new THREE.Vector2();
    this.dragPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    this.hitPt = new THREE.Vector3();

    this.pointerDown = null;
    this.draggingCam = false;
    this.draggingItem = null;
    this.dragOffset = new THREE.Vector3();
    this.selected = null;
    this.moved = false;

    this._applyCamera();
    this._bindEvents();
  }

  setMode(mode) {
    this.mode = mode;
    if (mode !== 'move') this.selected = null;
    this.canvas.style.cursor = mode === 'move' ? 'grab' : 'default';
  }

  setEyeLevel(y) {
    this.eyeLevel = THREE.MathUtils.clamp(y, 1.0, 1.95);
    this.pos.y = this.eyeLevel;
    this._applyCamera();
    this.cb.onCameraChange();
  }

  setFov(fov) {
    this.fov = THREE.MathUtils.clamp(fov, 28, 82);
    this.camera.fov = this.fov;
    this.camera.updateProjectionMatrix();
    this.cb.onCameraChange();
  }

  goView(name, instant = false) {
    const v = VIEWPOINTS[name];
    if (!v) return;
    const targetPos = new THREE.Vector3(v.pos[0], name === 'chandelier' || name === 'sofa' ? v.pos[1] : this.eyeLevel, v.pos[2]);
    if (instant) {
      this.pos.copy(targetPos);
      this.yaw = v.yaw;
      this.pitch = v.pitch;
      this.anim = null;
      this._applyCamera();
      this.cb.onCameraChange();
      return;
    }
    this.anim = {
      t: 0,
      p0: this.pos.clone(),
      p1: targetPos,
      y0: this.yaw,
      y1: this._nearestAngle(this.yaw, v.yaw),
      pt0: this.pitch,
      pt1: v.pitch,
    };
  }

  _nearestAngle(from, to) {
    let diff = ((to - from + Math.PI) % (Math.PI * 2)) - Math.PI;
    if (diff < -Math.PI) diff += Math.PI * 2;
    return from + diff;
  }

  _applyCamera() {
    const hw = ROOM.w / 2 - 0.28;
    const hd = ROOM.d / 2 - 0.28;
    this.pos.x = THREE.MathUtils.clamp(this.pos.x, -hw, hw);
    this.pos.z = THREE.MathUtils.clamp(this.pos.z, -hd, hd);
    this.pos.y = THREE.MathUtils.clamp(this.pos.y, 0.85, ROOM.h - 0.22);
    this.pitch = THREE.MathUtils.clamp(this.pitch, -1.25, 1.25);

    this.camera.position.copy(this.pos);
    const euler = new THREE.Euler(this.pitch, this.yaw, 0, 'YXZ');
    this.camera.quaternion.setFromEuler(euler);
    this.camera.updateMatrixWorld(true);
  }

  _raycast(clientX, clientY, objects) {
    const r = this.canvas.getBoundingClientRect();
    this.ndc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    this.ray.setFromCamera(this.ndc, this.camera);
    return this.ray.intersectObjects(objects, true);
  }

  _findMovable(obj) {
    let cur = obj;
    while (cur) {
      if (cur.userData?.movable) {
        return this.room.movables.find((m) => m.key === cur.userData.movable) || null;
      }
      cur = cur.parent;
    }
    return null;
  }

  _clampMovable(item) {
    const hw = ROOM.w / 2 - Math.max(item.rx, 0.14) - 0.06;
    const hd = ROOM.d / 2 - Math.max(item.rz, 0.14) - 0.06;
    item.group.position.x = THREE.MathUtils.clamp(item.group.position.x, -hw, hw);
    item.group.position.z = THREE.MathUtils.clamp(item.group.position.z, -hd, hd);
    if (item.ceiling) {
      item.group.position.y = item.fixedY;
    } else if (item.air) {
      item.group.position.y = THREE.MathUtils.clamp(item.group.position.y, 0.5, ROOM.h - 0.35);
    } else {
      item.group.position.y = 0;
    }
  }

  _bindEvents() {
    const el = this.canvas;

    el.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      el.focus({ preventScroll: true });
      el.setPointerCapture(e.pointerId);
      this.pointerDown = { x: e.clientX, y: e.clientY, lastX: e.clientX, lastY: e.clientY, moved: false };
      this.anim = null;

      if (this.mode === 'move') {
        const visibleGroups = this.room.movables.filter((m) => m.group.visible).map((m) => m.group);
        const hits = this._raycast(e.clientX, e.clientY, visibleGroups);
        if (hits.length) {
          const item = this._findMovable(hits[0].object);
          if (item) {
            this.selected = item;
            this.draggingItem = item;
            // Drag plane at hit height (so ceiling chandelier drags intuitively!)
            this.dragPlane.constant = -hits[0].point.y;
            if (this.ray.ray.intersectPlane(this.dragPlane, this.hitPt)) {
              this.dragOffset.set(item.group.position.x - this.hitPt.x, 0, item.group.position.z - this.hitPt.z);
            }
            el.style.cursor = 'grabbing';
            return;
          }
        }
      }
      this.draggingCam = true;
    });

    el.addEventListener('pointermove', (e) => {
      if (!this.pointerDown) return;
      const dx = e.clientX - this.pointerDown.lastX;
      const dy = e.clientY - this.pointerDown.lastY;
      if (Math.hypot(e.clientX - this.pointerDown.x, e.clientY - this.pointerDown.y) > 4) {
        this.pointerDown.moved = true;
      }
      this.pointerDown.lastX = e.clientX;
      this.pointerDown.lastY = e.clientY;

      if (this.draggingItem) {
        const r = el.getBoundingClientRect();
        this.ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
        this.ray.setFromCamera(this.ndc, this.camera);
        if (this.ray.ray.intersectPlane(this.dragPlane, this.hitPt)) {
          this.draggingItem.group.position.x = this.hitPt.x + this.dragOffset.x;
          this.draggingItem.group.position.z = this.hitPt.z + this.dragOffset.z;
          this._clampMovable(this.draggingItem);
          this.draggingItem.group.updateMatrixWorld(true);
          this.cb.onObjectMoving();
        }
        return;
      }

      if (this.draggingCam) {
        this.yaw += dx * 0.0042;
        this.pitch += dy * 0.0038;
        this._applyCamera();
        this.cb.onCameraChange();
      }
    });

    const endPointer = (e) => {
      if (!this.pointerDown) return;
      const wasClick = !this.pointerDown.moved;
      const dragged = this.draggingItem;
      this.pointerDown = null;
      this.draggingCam = false;
      this.draggingItem = null;
      el.style.cursor = this.mode === 'move' ? 'grab' : 'default';

      if (dragged && !wasClick) {
        this.cb.onObjectMoved();
        return;
      }

      if (wasClick && this.mode === 'look') {
        const hits = this._raycast(e.clientX, e.clientY, [this.room.root]);
        if (!hits.length) return;
        const hit = hits[0];
        const ud = hit.object.userData || {};

        if (ud.lamp) {
          this.cb.onLampClick(ud.lamp);
          return;
        }
        if (ud.surface === 'floor') {
          // Smooth walk to clicked spot on the floor
          const target = new THREE.Vector3(hit.point.x, this.eyeLevel, hit.point.z);
          this.anim = {
            t: 0,
            p0: this.pos.clone(),
            p1: target,
            y0: this.yaw,
            y1: this.yaw,
            pt0: this.pitch,
            pt1: this.pitch,
          };
          return;
        }
        if (ud.thing) {
          this.cb.onThingClick(ud.thing);
        } else if (ud.tab === 'walls') {
          this.cb.onWallsClick();
        }
      }
    };

    el.addEventListener('pointerup', endPointer);
    el.addEventListener('pointercancel', endPointer);

    // Wheel: rotate dragged/selected furniture in move mode, or zoom FOV in look mode
    el.addEventListener('wheel', (e) => {
      e.preventDefault();
      if (this.mode === 'move' && (this.draggingItem || this.selected)) {
        const item = this.draggingItem || this.selected;
        item.group.rotation.y += Math.sign(e.deltaY) * (Math.PI / 18);
        item.group.updateMatrixWorld(true);
        this.cb.onObjectMoved();
        return;
      }
      this.setFov(this.fov + Math.sign(e.deltaY) * 2.5);
      this.cb.onFovWheel(this.fov);
    }, { passive: false });

    const isTextInput = (el) => {
      if (!el) return false;
      if (el.tagName === 'TEXTAREA') return true;
      if (el.tagName === 'INPUT') {
        const ty = (el.type || '').toLowerCase();
        return ty === 'text' || ty === 'search' || ty === 'email' || ty === 'password' || ty === 'number';
      }
      return false;
    };

    const MOVE_CODES = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ShiftLeft', 'ShiftRight', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);

    // Use physical e.code so shortcuts & WASD work in BOTH Thai (ไ ฟ ห ก) and English keyboard layouts!
    addEventListener('keydown', (e) => {
      if (isTextInput(e.target)) return;
      const code = e.code;

      if ((e.ctrlKey || e.metaKey) && code === 'KeyZ') { e.preventDefault(); this.cb.onUndo(); return; }
      if ((e.ctrlKey || e.metaKey) && code === 'KeyY') { e.preventDefault(); this.cb.onRedo(); return; }
      if (code === 'KeyM') { this.cb.onToggleMode(); return; }
      if (code === 'KeyH') { this.cb.onToggleUI(); return; }
      if (code === 'KeyL') { this.cb.onToggleAllLamps(); return; }
      if (code.startsWith('Digit')) {
        const idx = Number(code.slice(5)) - 1;
        const names = Object.keys(VIEWPOINTS);
        if (idx >= 0 && idx < names.length) {
          this.cb.onSelectView(names[idx]);
          return;
        }
      }

      if (this.mode === 'move' && this.selected) {
        const step = e.shiftKey ? 0.05 : 0.01;
        let changed = false;
        if (code === 'KeyQ') { this.selected.group.rotation.y += Math.PI / 24; changed = true; }
        if (code === 'KeyE') { this.selected.group.rotation.y -= Math.PI / 24; changed = true; }
        if (code === 'ArrowLeft')  { this.selected.group.position.x -= step; changed = true; }
        if (code === 'ArrowRight') { this.selected.group.position.x += step; changed = true; }
        if (code === 'ArrowUp')    { this.selected.group.position.z -= step; changed = true; }
        if (code === 'ArrowDown')  { this.selected.group.position.z += step; changed = true; }
        if (changed) {
          e.preventDefault();
          this._clampMovable(this.selected);
          this.selected.group.updateMatrixWorld(true);
          this.cb.onObjectMoved();
          return;
        }
      }

      if (MOVE_CODES.has(code)) {
        if (code.startsWith('Arrow') && e.target?.tagName === 'INPUT') return;
        if (code.startsWith('Arrow')) e.preventDefault();
        this.keys.add(code);
      }
    });

    addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });
    addEventListener('blur', () => {
      this.keys.clear();
    });
  }

  update(dt) {
    let dirty = false;

    if (this.anim) {
      this.anim.t = Math.min(1, this.anim.t + dt * 2.2);
      const e = 1 - Math.pow(1 - this.anim.t, 3);
      this.pos.lerpVectors(this.anim.p0, this.anim.p1, e);
      this.yaw = THREE.MathUtils.lerp(this.anim.y0, this.anim.y1, e);
      this.pitch = THREE.MathUtils.lerp(this.anim.pt0, this.anim.pt1, e);
      if (this.anim.t >= 1) this.anim = null;
      dirty = true;
    }

    const fwd = this.keys.has('KeyW') || (this.mode === 'look' && this.keys.has('ArrowUp'));
    const back = this.keys.has('KeyS') || (this.mode === 'look' && this.keys.has('ArrowDown'));
    const left = this.keys.has('KeyA') || (this.mode === 'look' && this.keys.has('ArrowLeft'));
    const right = this.keys.has('KeyD') || (this.mode === 'look' && this.keys.has('ArrowRight'));

    if (!this.draggingItem && (fwd || back || left || right)) {
      this.anim = null;
      const fast = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
      const speed = (fast ? 2.6 : 1.45) * dt;
      const fwdX = -Math.sin(this.yaw), fwdZ = -Math.cos(this.yaw);
      const rightX = Math.cos(this.yaw), rightZ = -Math.sin(this.yaw);
      if (fwd)   { this.pos.x += fwdX * speed;   this.pos.z += fwdZ * speed;   dirty = true; }
      if (back)  { this.pos.x -= fwdX * speed;   this.pos.z -= fwdZ * speed;   dirty = true; }
      if (right) { this.pos.x += rightX * speed; this.pos.z += rightZ * speed; dirty = true; }
      if (left)  { this.pos.x -= rightX * speed; this.pos.z -= rightZ * speed; dirty = true; }
    }

    if (dirty) {
      this._applyCamera();
      this.cb.onCameraChange();
    }
    return dirty;
  }

  captureLayout() {
    const out = {};
    this.room.movables.forEach((m) => {
      out[m.key] = {
        x: +m.group.position.x.toFixed(4),
        y: +m.group.position.y.toFixed(4),
        z: +m.group.position.z.toFixed(4),
        rot: +m.group.rotation.y.toFixed(4),
      };
    });
    return out;
  }

  applyLayout(layout) {
    this.room.movables.forEach((m) => {
      const saved = layout?.[m.key];
      if (saved) {
        m.group.position.set(saved.x, saved.y, saved.z);
        m.group.rotation.y = saved.rot;
      } else {
        m.group.position.copy(m.initPos);
        m.group.rotation.y = m.initRot;
      }
      this._clampMovable(m);
      m.group.updateMatrixWorld(true);
    });
  }

  resetLayout() {
    this.room.movables.forEach((m) => {
      m.group.position.copy(m.initPos);
      m.group.rotation.y = m.initRot;
      m.group.updateMatrixWorld(true);
    });
    return this.captureLayout();
  }
}
