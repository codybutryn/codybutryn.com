// The model on its spore print. The model turns, the paper stays put, so the
// dark half of the print always lies on the light half of the page.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { skin } from './shape.js';

export class View {
  constructor(canvas) {
    this.canvas = canvas;
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: false });
    r.setPixelRatio(Math.min(2, devicePixelRatio));
    r.toneMapping = THREE.NeutralToneMapping;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    this.scene = new THREE.Scene();
    const pm = new THREE.PMREMGenerator(r);
    this.scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.62;
    pm.dispose();
    this.cam = new THREE.PerspectiveCamera(24, 1, 5, 6000);
    this.key = new THREE.DirectionalLight('#fff4e6', 2.3);
    this.key.castShadow = true;
    this.key.shadow.mapSize.set(2048, 2048);
    this.key.shadow.normalBias = 0.6;
    this.key.shadow.radius = 5;
    this.rim = new THREE.DirectionalLight('#cfe0ff', 1.1);
    this.scene.add(this.key, this.key.target, this.rim);
    this.model = new THREE.Group();
    const stand = new THREE.Group();
    stand.rotation.x = -Math.PI / 2;
    stand.add(this.model);
    this.scene.add(stand);
    this.plant = this.makePlant();
    this.mats = {};
    for (const k of ['cap', 'spots', 'stem', 'base', 'ink']) this.mats[k] = this.plastic();
    this.ground = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.print(), transparent: true, depthWrite: false, toneMapped: false }));
    this.ground.rotation.x = -Math.PI / 2;
    this.ground.position.y = -0.4;
    this.scene.add(this.ground);
    Object.assign(this, { clock: -1, az: -0.45, el: 0.24, zoom: 1, apart: 0, wantApart: 0, dist: 0, spin: !matchMedia('(prefers-reduced-motion: reduce)').matches, need: true, look: new THREE.Vector3(), pieces: [] });
    this.controls();
    new ResizeObserver(() => this.fit()).observe(canvas.parentElement);
    this.fit();
    let last = performance.now();
    const frame = now => { requestAnimationFrame(frame); const dt = Math.min(0.05, (now - last) / 1000); last = now; this.tick(dt); };
    requestAnimationFrame(frame);
  }

  plastic() {
    const m = new THREE.MeshPhysicalMaterial({ roughness: 0.5, clearcoat: 0.12, clearcoatRoughness: 0.5 });
    // faint layer lines, like a real print, that fade before they can shimmer
    m.onBeforeCompile = s => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vLay;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLay = position.z;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vLay;\nuniform mat3 normalMatrix;')
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nfloat lay = vLay / 0.8; normal = normalize(normal + normalMatrix * vec3(0., 0., 1.) * sin(lay * 6.2832) * 0.13 * (1. - smoothstep(0.08, 0.3, fwidth(lay))));');
    };
    return m;
  }
  // gills leave fine lines of spores: pale where the paper is dark, dark where it's pale
  print() {
    const c = document.createElement('canvas'), n = c.width = c.height = 1024, g = c.getContext('2d'), h = n / 2;
    let s = 11;
    const rnd = () => (s = s * 16807 % 2147483647) / 2147483647;
    const glow = g.createRadialGradient(h, h, 0, h, h, h * 0.62);
    glow.addColorStop(0, 'rgba(10,12,16,.5)'); glow.addColorStop(1, 'rgba(10,12,16,0)');
    g.fillStyle = glow; g.fillRect(0, 0, n, n);
    for (let i = 0; i < 190; i++) {
      const a = (i + (rnd() - 0.5) * 0.5) / 190 * Math.PI * 2, cos = Math.cos(a), sin = Math.sin(a), from = h * (i % 3 ? 0.5 + rnd() * 0.14 : 0.2 + rnd() * 0.03), to = h * (0.82 + rnd() * 0.03);
      for (let k = 0; k < 95; k++) {
        const r = from + (to - from) * rnd(), w = (rnd() - 0.5) * 5, x = h + cos * r - sin * w, y = h + sin * r + cos * w;
        g.fillStyle = x < h ? `rgba(240,236,226,${0.16 + rnd() * 0.4})` : `rgba(44,34,40,${0.16 + rnd() * 0.42})`;
        g.beginPath(); g.arc(x, y, 0.7 + rnd() * 1.1, 0, 7); g.fill();
      }
    }
    for (let i = 0; i < 900; i++) { const a = rnd() * 6.283, r = h * (0.84 + rnd() ** 3 * 0.15), x = h + Math.cos(a) * r; g.fillStyle = x < h ? `rgba(240,236,226,${rnd() * 0.4})` : `rgba(44,34,40,${rnd() * 0.4})`; g.fillRect(x, h + Math.sin(a) * r, 1.6, 1.6); }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    return t;
  }
  // something growing in the pot, for scale. It isn't part of the files.
  makePlant() {
    const g = new THREE.Group(), leaf = new THREE.MeshStandardMaterial({ color: '#5d9a4c', roughness: 0.7, side: THREE.DoubleSide }), soil = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.04, 48), new THREE.MeshStandardMaterial({ color: '#3b2b22', roughness: 1 }));
    soil.rotation.x = Math.PI / 2;
    g.add(soil);
    for (let i = 0; i < 17; i++) {
      const a = i * 2.4, out = 0.35 + (i % 5) * 0.2, up = 1.9 - (i % 5) * 0.2, n = 14, pos = [], idx = [];
      for (let k = 0; k <= n; k++) {
        const t = k / n, r = 0.12 + out * t ** 1.6, z = up * t - t ** 3 * 0.35, w = 0.13 * Math.sin(Math.PI * (0.12 + t * 0.88)) + 0.004;
        for (const e of [-1, 0, 1]) pos.push(Math.cos(a) * r - Math.sin(a) * w * e, Math.sin(a) * r + Math.cos(a) * w * e, z + Math.abs(e) * w * 0.35);
        if (k < n) { const o = k * 3; idx.push(o, o + 1, o + 3, o + 1, o + 4, o + 3, o + 1, o + 2, o + 4, o + 2, o + 5, o + 4); }
      }
      const q = new THREE.BufferGeometry();
      q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); q.setIndex(idx); q.computeVertexNormals();
      const m = new THREE.Mesh(q, leaf);
      m.castShadow = true;
      g.add(m);
    }
    return g;
  }

  paint(colors) { for (const k in this.mats) this.mats[k].color.set(colors[k]); this.need = true; }
  show(d, pieces) {
    for (const p of this.pieces) p.group.traverse(o => o.geometry?.dispose());
    this.model.clear();
    let low = 1e9, high = -1e9, wide = 0;
    this.pieces = pieces.map(p => {
      const group = new THREE.Group();
      for (const b of p.bodies) {
        const m = skin(b.solid), g = new THREE.BufferGeometry(), ib = new THREE.InterleavedBuffer(m.vertProperties, m.numProp);
        g.setAttribute('position', new THREE.InterleavedBufferAttribute(ib, 3, 0)); g.setAttribute('normal', new THREE.InterleavedBufferAttribute(ib, 3, 3)); g.setIndex(new THREE.BufferAttribute(m.triVerts, 1));
        const mesh = new THREE.Mesh(g, this.mats[b.color]);
        mesh.castShadow = mesh.receiveShadow = true;
        group.add(mesh);
      }
      if (p.tip) group.rotation.x = p.tip * Math.PI / 180;
      group.position.set(...p.at);
      this.model.add(group);
      const box = new THREE.Box3();
      group.updateMatrixWorld(true);
      for (const m of group.children) { m.geometry.computeBoundingBox(); const q = m.geometry.boundingBox.clone(); if (p.tip) { q.applyMatrix4(new THREE.Matrix4().makeRotationX(p.tip * Math.PI / 180)); } box.union(q); }
      low = Math.min(low, box.min.z + p.at[2]); high = Math.max(high, box.max.z + p.at[2]); wide = Math.max(wide, Math.hypot(box.max.x, 0), -box.min.x, box.max.y, -box.min.y);
      return { group, z: p.at[2], lift: p.lift };
    });
    if (d.kind === 'planter') {
      const R = d.stemW / 2 - 3;
      this.plant.scale.setScalar(R); this.plant.position.set(0, 0, d.stemH * 0.84);
      this.model.add(this.plant);
      high += R * 0.9;
    }
    this.low = low; this.high = high; this.wide = wide;
    this.mid = d.kind === 'tower' ? 32 : 0;        // the tray sticks out in front
    this.need = true;
  }

  fit() {
    const b = this.canvas.parentElement.getBoundingClientRect();
    if (!b.width) return;
    this.r.setSize(b.width, b.height, false);
    this.cam.aspect = b.width / b.height;
    // on a phone, keep clear of the title and the name tag
    this.pad = b.width < 700 ? Math.min(88, b.height * 0.2) : 0;
    if (this.pad) this.cam.setViewOffset(b.width, b.height, 0, -this.pad / 2, b.width, b.height); else this.cam.clearViewOffset();
    this.room = b.height / (b.height - this.pad);
    this.cam.updateProjectionMatrix();
    this.need = true;
  }
  tick(dt) {
    if (!this.pieces.length) return;
    if (this.spin) { this.clock += dt; this.az = -0.1 + Math.sin(this.clock * 0.5) * 0.75; this.need = true; }
    const go = this.wantApart - this.apart;
    if (Math.abs(go) > 0.001) { this.apart += go * Math.min(1, dt * 7); this.need = true; } else this.apart = this.wantApart;
    const up = Math.max(0, ...this.pieces.map(p => p.lift)) * this.apart, down = Math.min(0, ...this.pieces.map(p => p.lift)) * this.apart;
    const tall = this.high - this.low + up - down, half = Math.max(tall / 2 * 1.16 * this.room, this.wide * 1.2 / Math.min(1, this.cam.aspect * 0.98)), want = half / Math.tan(this.cam.fov * Math.PI / 360) * this.zoom + this.wide * 0.6, base = this.low + down;
    if (!this.dist) { this.dist = want; this.at = tall / 2; }
    if (Math.abs(want - this.dist) > 0.05 || Math.abs(tall / 2 - this.at) > 0.05) { const k = Math.min(1, dt * 6); this.dist += (want - this.dist) * k; this.at += (tall / 2 - this.at) * k; this.need = true; }
    if (!this.need) return;
    this.need = false;
    for (const p of this.pieces) p.group.position.z = p.z + p.lift * this.apart - base;
    if (this.plant.parent) { this.plant.visible = this.apart < 0.03; this.plant.position.z = this.plantZ ?? this.plant.position.z; }
    this.model.rotation.z = this.az;
    const c = Math.cos(this.el);
    this.cam.position.set(0, this.at + Math.sin(this.el) * this.dist, c * this.dist);
    this.cam.lookAt(0, this.at * 0.94, 0);
    const s = Math.max(tall, this.wide * 2);
    this.key.position.set(-s * 0.9, s * 1.7, s * 1.3); this.key.target.position.set(0, this.at, 0);
    this.rim.position.set(s, s * 0.8, -s);
    const q = this.key.shadow.camera;
    q.left = q.bottom = -s * 0.95; q.right = q.top = s * 0.95; q.near = 1; q.far = s * 4.5; q.updateProjectionMatrix();
    this.ground.scale.setScalar(this.wide * 3.5);
    this.r.render(this.scene, this.cam);
  }

  controls() {
    const el = this.canvas, on = new Map();
    let pinch = 0;
    el.addEventListener('pointerdown', e => { on.set(e.pointerId, [e.clientX, e.clientY]); try { el.setPointerCapture(e.pointerId); } catch { /* gone */ } this.spin = false; pinch = 0; });
    el.addEventListener('pointermove', e => {
      const was = on.get(e.pointerId);
      if (!was) return;
      if (on.size === 1) { this.az += (e.clientX - was[0]) * 0.009; this.el = Math.min(1.25, Math.max(-0.02, this.el + (e.clientY - was[1]) * 0.006)); }
      on.set(e.pointerId, [e.clientX, e.clientY]);
      if (on.size === 2) { const [a, b] = [...on.values()], gap = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) this.nearer(pinch / gap); pinch = gap; }
      this.need = true;
    });
    for (const t of ['pointerup', 'pointercancel']) el.addEventListener(t, e => { on.delete(e.pointerId); pinch = 0; });
    el.addEventListener('wheel', e => { e.preventDefault(); this.nearer(Math.exp(e.deltaY * 0.0012)); }, { passive: false });
    el.addEventListener('keydown', e => {
      const k = { ArrowLeft: [-0.15, 0], ArrowRight: [0.15, 0], ArrowUp: [0, 0.1], ArrowDown: [0, -0.1] }[e.key];
      if (k) { e.preventDefault(); this.spin = false; this.az += k[0]; this.el = Math.min(1.25, Math.max(-0.02, this.el + k[1])); this.need = true; } else if (e.key === '+' || e.key === '=') this.nearer(0.9); else if (e.key === '-') this.nearer(1.1);
    });
  }
  nearer(k) { this.zoom = Math.min(1.8, Math.max(0.35, this.zoom * k)); this.need = true; }

  // a small picture for the shelf
  snap() {
    const keep = [this.az, this.spin, this.el];
    this.az = -0.35; this.el = 0.2; this.need = true; this.tick(0);
    const c = document.createElement('canvas'), w = this.canvas.width, h = this.canvas.height, s = Math.min(w, h);
    c.width = c.height = 220;
    const g = c.getContext('2d');
    g.fillStyle = '#1b1a20'; g.fillRect(0, 0, 110, 220); g.fillStyle = '#f1f2ee'; g.fillRect(110, 0, 110, 220);
    g.drawImage(this.canvas, (w - s) / 2, (h - s) / 2, s, s, 0, 0, 220, 220);
    [this.az, this.spin, this.el] = keep; this.need = true;
    return c.toDataURL('image/jpeg', 0.82);
  }
}
