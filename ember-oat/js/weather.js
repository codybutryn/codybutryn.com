// The view through the window: a painted street, with rain, snow, stars or a low sun on the glass.
import * as THREE from 'three';
import { canvasTex, rng, damp } from './kit.js';

const W = 1024, H = 512;
const SKY = {
  rain: ['#0c1524', '#1d2d41', '#3a4756'],
  snow: ['#141c30', '#33405a', '#6b7488'],
  stars: ['#040818', '#0c1838', '#2a3560'],
  sunset: ['#4a5a86', '#e08a55', '#ffcf86'],
  morning: ['#6f9cc8', '#a9c8dc', '#f3e2c4'],
};
function paint(kind) {
  return canvasTex(W, H, (g) => {
    const r = rng(77), am = kind === 'morning', day = kind === 'sunset' || am, sky = g.createLinearGradient(0, 0, 0, H * 0.72);
    SKY[kind].forEach((c, i) => sky.addColorStop(i / 2, c)); g.fillStyle = sky; g.fillRect(0, 0, W, H);
    const dot = (x, y, rad, c, a) => { const q = g.createRadialGradient(x, y, 0, x, y, rad); q.addColorStop(0, `rgba(${c},${a})`); q.addColorStop(0.3, `rgba(${c},${a * 0.32})`); q.addColorStop(1, `rgba(${c},0)`); g.fillStyle = q; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); };
    if (kind === 'stars') {
      for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(225,232,255,${0.25 + r() * 0.75})`; const s = r() < 0.1 ? 2 : 1; g.fillRect(r() * W, r() * H * 0.55, s, s); }
      dot(640, 96, 120, '200,212,255', 0.5); g.fillStyle = '#eef0ff'; g.beginPath(); g.arc(640, 96, 19, 0, 7); g.fill();
    }
    if (am) for (let i = 0; i < 26; i++) { const x = r() * W, y = 40 + r() * 150; for (let k = 0; k < 5; k++) dot(x + (r() - 0.5) * 130, y + (r() - 0.5) * 22, 46 + r() * 40, '255,252,244', 0.2); }
    if (day && !am) { dot(610, 250, 300, '255,214,140', 0.95); g.fillStyle = '#fff3cf'; g.beginPath(); g.arc(610, 250, 24, 0, 7); g.fill(); }
    // Rooftops far and near
    const row = (base, hMin, hMax, body, lit, seed) => {
      const q = rng(seed); let x = -20;
      while (x < W) {
        const w = 54 + q() * 70, h = hMin + q() * (hMax - hMin), y = base - h; g.fillStyle = body; g.fillRect(x, y, w, h + 60);
        if (q() < 0.65) { g.beginPath(); g.moveTo(x - 5, y + 1); g.lineTo(x + w / 2, y - 18 - q() * 22); g.lineTo(x + w + 5, y + 1); g.fill(); } else g.fillRect(x + w * 0.65, y - 20, 9, 22);
        if (kind === 'snow') { g.fillStyle = 'rgba(226,232,246,.8)'; g.fillRect(x - 3, y - 2, w + 6, 4); }
        for (let wy = y + 14; wy < base - 16; wy += 22) for (let wx = x + 9; wx < x + w - 12; wx += 17) if (q() < lit) { g.fillStyle = `rgba(255,${180 + q() * 50 | 0},${95 + q() * 60 | 0},${day ? 0.35 : 0.5 + q() * 0.5})`; g.fillRect(wx, wy, 8, 12); }
        x += w + 2;
      }
    };
    row(352, 60, 130, am ? '#a7a5a6' : day ? '#9a6656' : kind === 'snow' ? '#2c3548' : '#152031', 0.22, 5);
    row(392, 90, 170, am ? '#7c7274' : day ? '#5e3a36' : kind === 'snow' ? '#1c2334' : '#0b121d', 0.3, 12);
    // Shopfronts
    const q = rng(40);
    for (let x = 10; x < W; x += 150) {
      g.fillStyle = ['#3b1714', '#1b2f2a', '#26223a', '#3a2a14'][q() * 4 | 0]; g.fillRect(x, 322, 138, 80);
      g.fillStyle = day ? 'rgba(255,205,140,.5)' : 'rgba(255,190,105,.95)'; g.fillRect(x + 9, 344, 74, 46); g.fillRect(x + 94, 344, 30, 58);
      g.fillStyle = 'rgba(40,15,8,.75)'; for (let k = 0; k < 4; k++) g.fillRect(x + 14 + k * 18, 372 - q() * 12, 11, 18); g.fillRect(x + 44, 344, 2, 46);
      for (let k = 0; k < 7; k++) { g.fillStyle = k & 1 ? '#d8c6a4' : '#8c2f27'; g.fillRect(x + 4 + k * 12, 332, 12, 11); }
      if (!day) dot(x + 50, 366, 90, '255,170,80', 0.28);
    }
    // Pavement and road
    const rd = g.createLinearGradient(0, 400, 0, H);
    (kind === 'snow' ? ['#9aa6bd', '#56617a'] : am ? ['#c3b8a8', '#8b8178'] : day ? ['#a8765c', '#5a3a34'] : ['#1b2430', '#080c12']).forEach((c, i) => rd.addColorStop(i, c)); g.fillStyle = rd; g.fillRect(0, 400, W, H - 400);
    if (kind === 'rain') for (let x = 10; x < W; x += 150) { g.fillStyle = 'rgba(255,170,85,.13)'; for (let k = 0; k < 14; k++) g.fillRect(x + 6 + Math.sin(k * 2) * 5, 404 + k * 8, 78 - k * 3, 4); }
    for (let x = 70; x < W; x += 236) {
      g.fillStyle = '#07090c'; g.fillRect(x - 2, 262, 4, 146); g.fillRect(x - 9, 258, 18, 4);
      if (!day) { dot(x, 248, 105, '255,186,100', 0.75); g.fillStyle = '#ffe6b4'; } else g.fillStyle = '#d9b88c'; g.fillRect(x - 6, 240, 12, 17);
      if (kind === 'rain') { g.fillStyle = 'rgba(255,190,110,.26)'; for (let k = 0; k < 16; k++) g.fillRect(x - 8 + Math.sin(k * 1.7) * 4, 412 + k * 6, 16, 3); }
    }
  }, { repeat: false });
}

const vs = `varying vec2 vUv; varying vec3 vW; void main(){ vUv=uv; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`;
const fs = `
varying vec2 vUv; varying vec3 vW; uniform sampler2D map; uniform float t,rain,snow,gain,flash; uniform vec2 size,mid; uniform float depth;
float h1(vec2 p){ p=fract(p*vec2(233.34,851.73)); p+=dot(p,p+23.45); return fract(p.x*p.y); }
vec2 h2(vec2 p){ float n=h1(p); return vec2(n,h1(p+n+3.1)); }
// xy: how far the drop bends the view, z: how much water is there
vec3 runners(vec2 uv,float k){
  uv*=k; vec2 cell=vec2(15.,3.2); uv*=cell; float col=floor(uv.x); float n=h1(vec2(col,7.3));
  uv.y+=t*(.16+.22*n)+n*11.; vec2 id=floor(uv), f=fract(uv)-vec2(.5,0.); float m=h1(id);
  if(m<.42) return vec3(0.);
  float wig=sin(vUv.y*k*21.+m*6.)*.12+ (m-.5)*.42; float tt=fract(t*(.1+.1*m)+m*7.);
  float yy=.5+.42*sin(tt*6.283+sin(tt*6.283)*.9);
  vec2 d=(f-vec2(wig,yy))*vec2(.62,1.5);
  float drop=smoothstep(.16,.03,length(d*vec2(.55,.62)));
  float trail=smoothstep(yy,yy+.03,f.y)*smoothstep(1.,yy,f.y)*smoothstep(.1,.03,abs(f.x-wig));
  float bead=trail*smoothstep(.3,.1,length(vec2((f.x-wig)*4.,fract(f.y*9.)-.5)));
  return vec3(d*drop*1.1+vec2(f.x-wig,0.)*bead*.5,max(drop,max(bead,trail*.5)));
}
vec3 beads(vec2 uv){ uv*=vec2(46.,34.); vec2 id=floor(uv); vec2 n=h2(id); vec2 f=fract(uv)-.5-(n-.5)*.6; float life=fract(t*.06+n.x*9.); float s=smoothstep(.34*n.y+.06,.0,length(f))*smoothstep(1.,.75,life)*smoothstep(0.,.05,life)*step(.38,n.x); return vec3(f*s,s); }
void main(){
  vec3 ray=vW-cameraPosition; ray/=max(-ray.z,.12*length(ray)); vec2 hit=vW.xy+ray.xy*depth;
  vec2 uv=(hit-mid)/size+.5; vec3 w=vec3(0.);
  vec2 g=vUv*vec2(1.4,1.);
  if(rain>.01) w=(runners(g,1.)+runners(g+3.7,1.7)+beads(g))*rain;
  float clear=clamp(w.z,0.,1.), fog=mix(1.,2.1,rain)*(1.-clear);
  uv+=-w.xy*.2; uv=clamp(uv,.004,.996);
  vec3 c=vec3(0.); float s=fog*.0024;
  c+=textureLod(map,uv,fog).rgb*.4; c+=textureLod(map,uv+vec2(s,s*1.4),fog).rgb*.15; c+=textureLod(map,uv+vec2(-s,s*1.4),fog).rgb*.15; c+=textureLod(map,uv+vec2(s,-s*1.4),fog).rgb*.15; c+=textureLod(map,uv+vec2(-s,-s*1.4),fog).rgb*.15;
  // Falling rain beyond the glass
  if(rain>.01){ vec2 q=hit*vec2(3.2,.32); q.x+=q.y*.25; q.y+=t*2.6; float a=h1(floor(q)); float l=smoothstep(.06,.0,abs(fract(q.x)-.2-.6*a))*step(.55,a)*fract(q.y); c+=vec3(.55,.68,.85)*l*.07*rain; }
  if(snow>.01){ float s2=0.; for(int i=0;i<5;i++){ float fi=float(i); vec2 q=(vW.xy+ray.xy*(1.+fi*1.5))*(1.5+fi*.12); q.y+=t*(.42+.05*fi); q.x+=sin(t*.4+fi+q.y*.7)*.35; vec2 id=floor(q*1.6), f=fract(q*1.6)-.5; vec2 n=h2(id+fi*17.); s2+=smoothstep(.075,.02,length(f-(n-.5)*.7))*step(.3,n.x); } c+=vec3(.82,.88,1.)*s2*.5*snow;
    vec2 e=abs(vUv-.5)*2.; float fr=smoothstep(.62,1.25,length(e*e)+h1(floor(vUv*180.))*.09+.1*sin(vUv.x*40.)*sin(vUv.y*31.)); c=mix(c,vec3(.6,.7,.86)*.5,fr*.7*snow); }
  c*=gain; c+=vec3(.5,.6,.85)*flash; c+=clear*vec3(.09,.11,.13)*rain*.45;
  gl_FragColor=vec4(c,1.);
}`;

export const WEATHER = {
  rain: { name: 'Rainy evening', gain: 0.85, light: 0x86a6d8, k: 22, amb: 0.2, sky: 0x3b4a66 },
  snow: { name: 'Snowfall', gain: 0.95, light: 0xa9c0ec, k: 28, amb: 0.26, sky: 0x5a6884 },
  stars: { name: 'Starry night', gain: 0.9, light: 0x8ba4ea, k: 22, amb: 0.17, sky: 0x2a3660 },
  sunset: { name: 'Golden hour', gain: 1.5, light: 0xffa552, k: 190, amb: 0.4, sky: 0xd99566 },
  morning: { name: 'Clear morning', gain: 1.25, light: 0xffe9c8, k: 210, amb: 0.62, sky: 0xc4d6e4 },
};

export function makeWindow(x, y, z, w, h) {
  const tex = {};
  const U = { map: { value: null }, t: { value: 0 }, rain: { value: 1 }, snow: { value: 0 }, gain: { value: 1 }, flash: { value: 0 }, size: { value: new THREE.Vector2(14, 7) }, mid: { value: new THREE.Vector2(x, 1.45) }, depth: { value: 5.5 } };
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: fs, uniforms: U }));
  pane.position.set(x, y, z); pane.userData.keep = true;
  const light = new THREE.SpotLight(0xffffff, 0, 16, 0.62, 0.4, 1.2);
  light.position.set(x + 1.6, y + 2.3, z - 4.4); light.target.position.set(x - 0.7, 0.2, z + 2.6);
  light.castShadow = true; light.shadow.mapSize.set(1024, 1024); light.shadow.camera.near = 2; light.shadow.bias = -0.001; light.shadow.normalBias = 0.02;
  const S = {
    pane, light, kind: null, flash: 0,
    set(kind) { S.kind = kind; U.map.value = tex[kind] ||= paint(kind); const c = WEATHER[kind]; U.gain.value = c.gain; light.color.set(c.light); light.intensity = c.k; },
    tick(t, dt) {
      U.t.value = t % 3600; U.rain.value = damp(U.rain.value, S.kind === 'rain' ? 1 : 0, 3, dt); U.snow.value = damp(U.snow.value, S.kind === 'snow' ? 1 : 0, 3, dt);
      S.flash = Math.max(0, S.flash - dt * 2.2); const f = S.flash * (0.6 + 0.4 * Math.sin(t * 60)); U.flash.value = f * 0.35; light.intensity = WEATHER[S.kind].k * (1 + f * 4);
    },
  };
  return S;
}
