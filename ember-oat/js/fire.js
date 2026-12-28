// The fire: glowing logs, layered flame sheets, sparks, and the light it throws.
import * as THREE from 'three';
import { T, M, mesh, group, tube, ball, rng, damp, clamp } from './kit.js';

const vert = `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`;
const frag = `
varying vec2 vUv; uniform float t,seed,level,gain;
float h(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<4;i++){ s+=a*n(p); p=p*2.03+17.1; a*=.5; } return s; }
void main(){
  float x=(vUv.x-.5)*2., y=vUv.y, body=0., rim=0.;
  float w1=fbm(vec2(x*1.7+seed,y*1.7-t*1.15))-.47, w2=fbm(vec2(x*4.+seed*2.,y*3.4-t*2.3))-.47;
  float sx=x+(w1*1.05+w2*.32)*(.12+y*1.05);
  for(int i=0;i<6;i++){
    float fi=float(i), a=h(vec2(fi+1.,seed)), c=(fi-2.5)*.235+(a-.5)*.16;
    float hh=(.42+.5*n(vec2(t*.85+a*40.,fi*7.+seed)))*(1.-.42*abs(c))*level;
    float yy=y/max(hh,.05), wd=(.085+.075*a)*pow(max(1.-yy,0.),.62)*(1.+.8*exp(-yy*5.));
    float d=abs(sx-c)/max(wd,.0008);
    float b=smoothstep(1.,.25,d)*smoothstep(1.02,.72,yy);
    body+=b; rim+=smoothstep(.45,.85,d)*smoothstep(1.06,.86,d)*smoothstep(1.02,.6,yy);
  }
  float lick=fbm(vec2(sx*8.+seed,y*2.6-t*2.7));
  float streak=smoothstep(.28,.72,lick);
  float v=(min(body,1.4)*(.3+.85*streak)+min(rim,1.)*.55*(.35+streak));
  v*=smoothstep(0.,.07,y)*smoothstep(1.,.82,abs(x));
  float heat=clamp(v*(1.25-y*.75),0.,1.6);
  vec3 col=mix(vec3(1.,.13,.012),vec3(1.,.4,.06),smoothstep(.08,.55,heat));
  col=mix(col,vec3(1.,.72,.27),smoothstep(.5,1.15,heat));
  col+=vec3(.05,.12,.4)*smoothstep(.13,.0,y)*body*.25;
  gl_FragColor=vec4(col*v*gain,1.);
}`;

export function makeFire(scene, x, y, z) {
  const root = group(); root.position.set(x, y, z);
  const r = rng(31), logs = group();
  const logGeo = (len, rad) => {
    const g = new THREE.CylinderGeometry(rad, rad * 1.08, len, 20, 6), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const k = 1 + Math.sin(p.getY(i) * 9 + Math.atan2(p.getZ(i), p.getX(i)) * 3) * 0.05; p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); }
    g.computeVertexNormals(); return g;
  };
  // Bark that glows orange between the scales, brightest underneath.
  const ember = new THREE.MeshStandardMaterial({ map: T.bark, bumpMap: T.bark, bumpScale: 5, color: 0x55443a, roughness: 1 });
  const U = { t: { value: 0 }, hot: { value: 1 } };
  ember.onBeforeCompile = (s) => {
    s.uniforms.uT = U.t; s.uniforms.uHot = U.hot; s.uniforms.uN = { value: T.cloud };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWn;').replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvWn=normalize(mat3(modelMatrix)*objectNormal);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWn; uniform float uT,uHot; uniform sampler2D uN;')
      .replace('#include <emissivemap_fragment>', `
        float cr=texture2D(uN,vMapUv*2.3).r, cr2=texture2D(uN,vMapUv*5.+vec2(uT*.012,0.)).r;
        float vein=smoothstep(.075,.0,abs(cr-.5))*(.5+.8*cr2);
        float under=smoothstep(.45,-.9,vWn.y);
        float pulse=.7+.3*sin(uT*1.3+cr*14.);
        totalEmissiveRadiance+=(vec3(1.,.2,.025)*vein*(.35+2.2*under)+vec3(1.,.26,.04)*under*cr2*.9)*pulse*uHot*2.4;`);
  };
  const put = (len, rad, px, py, pz, ry, rz) => { const m = mesh(logGeo(len, rad), ember, px, py, pz); m.rotation.set(0, ry, Math.PI / 2 + rz, 'YXZ'); logs.add(m); };
  put(0.86, 0.075, 0, 0.13, -0.09, 0.05, 0.02);
  put(0.8, 0.068, 0.02, 0.125, 0.09, -0.08, -0.03);
  put(0.7, 0.062, -0.04, 0.25, 0.0, 0.3, 0.12);
  put(0.55, 0.05, 0.1, 0.335, -0.02, -0.45, -0.18);
  const coal = ember;
  for (let i = 0; i < 46; i++) { const b = ball(0.018 + r() * 0.03, coal, (r() - 0.5) * 0.8, 0.02 + r() * 0.03, (r() - 0.5) * 0.3, { seg: 7 }); b.scale.y = 0.7; b.castShadow = false; logs.add(b); }
  // Fire dogs
  for (const s of [-1, 1]) {
    logs.add(tube([[s * 0.36, 0.0, 0.26], [s * 0.36, 0.09, 0.22], [s * 0.36, 0.09, -0.15]], 0.014, M.iron), tube([[s * 0.36 - 0.06, 0, 0.27], [s * 0.36, 0.05, 0.24], [s * 0.36 + 0.06, 0, 0.27]], 0.012, M.iron), tube([[s * 0.36, 0.05, 0.24], [s * 0.36, 0.26, 0.24]], 0.014, M.brass), ball(0.028, M.brass, s * 0.36, 0.28, 0.24));
  }
  root.add(logs);

  const sheets = [];
  [[-0.11, 1.12, 1.12, 1.1], [0.0, 1.16, 1.1, 7.7], [0.1, 1.0, 0.94, 3.3]].forEach(([dz, w, h, seed]) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h).translate(0, h / 2, 0), new THREE.ShaderMaterial({
      vertexShader: vert, fragmentShader: frag, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      uniforms: { t: { value: 0 }, seed: { value: seed }, level: { value: 1 }, gain: { value: 1.7 } },
    }));
    m.position.set(0, 0.07, dz); m.renderOrder = 5; m.userData.noAO = m.userData.keep = true; sheets.push(m); root.add(m);
  });

  // Sparks
  const N = 46, pos = new Float32Array(N * 3), life = Array.from({ length: N }, () => ({ a: 9, l: 1, vx: 0, vy: 0, vz: 0 }));
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  const pts = new THREE.Points(pg, new THREE.PointsMaterial({ color: new THREE.Color(5, 1.7, 0.4), size: 0.011, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  pts.frustumCulled = false; root.add(pts); pos.fill(-50);
  const burst = (n) => { for (const p of life) if (n > 0 && p.a > p.l) { const i = life.indexOf(p) * 3; n--; p.a = 0; p.l = 0.5 + Math.random() * 1.1; p.vx = (Math.random() - 0.5) * 0.5; p.vy = 0.5 + Math.random() * 0.8; p.vz = Math.random() * 0.12; pos[i] = (Math.random() - 0.5) * 0.6; pos[i + 1] = 0.25; pos[i + 2] = 0; } };

  scene.add(root);
  const spot = new THREE.SpotLight(0xff8a36, 0, 11, 1.32, 1, 1.75);
  spot.position.set(x, y + 0.5, z + 0.12); spot.target.position.set(x, y + 0.35, z + 4);
  spot.castShadow = true; spot.shadow.mapSize.set(1024, 1024); spot.shadow.camera.near = 0.25; spot.shadow.bias = -0.002; spot.shadow.normalBias = 0.03; spot.shadow.radius = 6;
  const spill = new THREE.PointLight(0xff7a2a, 0, 3.4, 2); spill.position.set(x, y + 0.5, z + 0.75);
  const inner = new THREE.PointLight(0xff6a20, 0, 1.6, 2); inner.position.set(x, y + 0.42, z + 0.02);
  scene.add(spot, spot.target, spill, inner);

  const F = {
    root, level: 1, heat: 1, next: 2, burst,
    poke() { F.heat = 1.75; burst(26); },
    tick(t, dt) {
      F.heat = damp(F.heat, 1, 0.35, dt);
      const fl = 0.86 + 0.1 * Math.sin(t * 7.1) * Math.sin(t * 3.3) + 0.08 * Math.sin(t * 12.7 + 1) + 0.09 * Math.sin(t * 1.7);
      F.level = damp(F.level, fl * F.heat, 14, dt);
      sheets.forEach((s, i) => { s.material.uniforms.t.value = t * (1 + i * 0.07) + i * 9; s.material.uniforms.level.value = clamp(0.92 * F.heat, 0, 1.3); });
      U.t.value = t; U.hot.value = 0.75 + 0.3 * F.level;
      spot.intensity = 62 * F.level; spill.intensity = 4.2 * F.level; inner.intensity = 2.2 * F.level;
      spot.position.x = x + Math.sin(t * 5.3) * 0.02; spot.position.y = y + 0.5 + Math.sin(t * 6.7) * 0.015;
      F.next -= dt; if (F.next < 0) { burst(2 + Math.random() * 6 | 0); F.next = 0.8 + Math.random() * 3; }
      life.forEach((p, i) => {
        if (p.a > p.l) { pos[i * 3 + 1] = -50; return; }
        p.a += dt; pos[i * 3] += (p.vx * Math.sin(p.a * 9 + i) + Math.sin(t * 6 + i) * 0.12) * dt; pos[i * 3 + 1] += p.vy * dt; pos[i * 3 + 2] += p.vz * dt; p.vy *= 1 - 0.4 * dt;
      });
      pg.attributes.position.needsUpdate = true;
    },
  };
  return F;
}
