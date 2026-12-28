// The cute little radio, with a glowing dial and notes that drift out while it plays.
import * as THREE from 'three';
import { M, T, std, cloth, glow, box, cyl, ball, mesh, group, tube, bake, canvasTex, damp } from './kit.js';

export function makeRadio(scene, p) {
  const g = group(), shell = std({ color: 0x8fb5a2, roughness: 0.28 }), front = std({ color: 0xf6ead2, roughness: 0.4 });
  g.add(box(0.42, 0.26, 0.17, shell, 0, 0.025, 0, { r: 0.07, seg: 7 }), box(0.37, 0.205, 0.03, front, 0, 0.052, 0.079, { r: 0.014, seg: 4 }));
  for (const x of [-0.14, 0.14]) for (const z of [-0.045, 0.045]) g.add(cyl(0.014, 0.01, 0.03, M.brass, x, 0, z, { seg: 12 }));
  g.add(mesh(new THREE.CylinderGeometry(0.078, 0.078, 0.008, 40), cloth(0xa9683a, { bumpScale: 5 }), -0.088, 0.155, 0.095, { rx: Math.PI / 2 }), mesh(new THREE.TorusGeometry(0.08, 0.0075, 10, 44), M.brass, -0.088, 0.155, 0.097));
  for (let i = -2; i < 3; i++) g.add(box(0.005, 2 * Math.sqrt(0.076 ** 2 - (i * 0.027) ** 2), 0.006, M.brass, -0.088 + i * 0.027, 0.155 - Math.sqrt(0.076 ** 2 - (i * 0.027) ** 2), 0.1, { r: 0.002 }));
  const face = canvasTex(256, 128, (c, w, h) => { const q = c.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#ffd994'); q.addColorStop(1, '#f2a548'); c.fillStyle = q; c.fillRect(0, 0, w, h); c.fillStyle = '#5a2a0c'; for (let i = 0; i < 23; i++) c.fillRect(16 + i * 10, 22, 2, i % 5 ? 16 : 30); c.font = '600 27px "Josefin Sans",sans-serif'; ['55', '70', '100', '140'].forEach((s, i) => c.fillText(s, 16 + i * 56, 88)); }, { repeat: false });
  const dialM = std({ map: face, emissive: 0xffffff, emissiveMap: face, emissiveIntensity: 0.15, roughness: 0.2 });
  g.add(mesh(new THREE.PlaneGeometry(0.135, 0.066), dialM, 0.093, 0.198, 0.0955, { cast: false }));
  const needle = box(0.003, 0.058, 0.003, std({ color: 0xb01018 }), 0.05, 0.169, 0.097, { cast: false, keep: true }); needle.userData.keep = true;
  for (const x of [0.055, 0.13]) g.add(mesh(new THREE.CylinderGeometry(0.021, 0.024, 0.024, 24), M.brass, x, 0.107, 0.103, { rx: Math.PI / 2 }), box(0.003, 0.016, 0.003, M.dark, x, 0.107, 0.115, { cast: false }));
  g.add(tube([[-0.11, 0.27, 0], [-0.1, 0.325, 0], [0.1, 0.325, 0], [0.11, 0.27, 0]], 0.009, M.woodDark), tube([[0.17, 0.26, -0.05], [0.28, 0.56, -0.07]], 0.0028, M.steel, { n: 2 }), ball(0.007, M.steel, 0.28, 0.56, -0.07, { seg: 8 }));
  bake(g); g.add(needle);
  const holder = group(g); holder.position.set(p.x - 0.12, p.y, p.z + 0.04); holder.rotation.y = 0.06; holder.scale.setScalar(1.12); scene.add(holder);

  const tx = ['♪', '♫'].map((s) => canvasTex(64, 64, (c) => { c.font = '52px serif'; c.textAlign = 'center'; c.fillStyle = '#ffd08a'; c.fillText(s, 32, 50); }, { repeat: false }));
  const notes = Array.from({ length: 4 }, (_, i) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx[i % 2], transparent: true, depthWrite: false, opacity: 0 })); s.userData.p = i / 4; s.userData.noAO = true; s.scale.setScalar(0.1); holder.add(s); return s; });
  const R = { on: false, k: 0, at: 0,
    tick(t, dt, on, pos) {
      R.k = damp(R.k, on ? 1 : 0, 4, dt); dialM.emissiveIntensity = 0.12 + R.k * 1.1; R.at = damp(R.at, pos, 5, dt); needle.position.x = 0.045 + R.at * 0.1;
      const b = on ? Math.max(0, Math.sin(t * 7.9)) * 0.012 : 0; g.scale.set(1 - b * 0.4, 1 + b, 1);
      notes.forEach((n, i) => { n.userData.p = (n.userData.p + dt * 0.17) % 1; const v = n.userData.p; n.position.set(-0.05 + Math.sin(v * 7 + i * 2) * 0.08 + v * 0.12 * (i & 1 ? 1 : -1), 0.34 + v * 0.6, 0.06); n.material.opacity = Math.sin(v * Math.PI) * 0.85 * R.k; n.material.rotation = Math.sin(v * 9 + i) * 0.25; });
    } };
  return R;
}
