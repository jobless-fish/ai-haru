/* 3D 방: 벽·가구·물건 24개와 카메라. 물건의 이름은 바깥(js/app.js)에서 API 응답으로 받아 put()으로 넣는다. */
import * as T from '../vendor/three.room.min.js';
import { ITEMS } from './items.js';
const { RoundedBoxGeometry } = T;
export const LANG = {
  ko: { id: 'ko', n: '한국', wall: '#2f6f73', wall2: '#286165', floor: '#d9b48a', bg: '#f2c14e', rug: '#e4572e', bed: '#f7f3e8', skin: '#e9b48c', hair: '#1f1a1a', cloth: '#1d1f27', cat: ['#f3eadb', '#6b5648'], car: '#e9edf0', shoe: '#7a4a2b', snack: '#5a2f22', can: '#8fd0c8', bike: '#e4572e' },
  en: { id: 'en', n: '북미', wall: '#c8553d', wall2: '#b4472f', floor: '#b98556', bg: '#8ecae6', rug: '#f6e7cb', bed: '#31456a', skin: '#c98f68', hair: '#6b3f22', cloth: '#5b6f5a', cat: ['#f0e6d6', '#7b8291'], car: '#28518c', shoe: '#f4f1ea', snack: '#f5c518', can: '#f49ac2', bike: '#111418' },
  ja: { id: 'ja', n: '일본', wall: '#ece4d6', wall2: '#ded3c0', floor: '#c9b27c', bg: '#e9808a', rug: '#33476b', bed: '#dfe6ee', skin: '#efc19d', hair: '#2b2220', cloth: '#6f5b86', cat: ['#8d95a1', '#707884'], car: '#cf3b32', shoe: '#17181c', snack: '#f08a24', can: '#e8eef0', bike: '#2c7a68' },
};

export function createRoom(cv, pins, onPick) {
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const R = new T.WebGLRenderer({ canvas: cv, antialias: true, preserveDrawingBuffer: true });
R.setPixelRatio(Math.min(devicePixelRatio, 2)); R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; R.outputColorSpace = T.SRGBColorSpace;
const S = new T.Scene(), cam = new T.OrthographicCamera(-6, 6, 6, -6, .1, 80), world = new T.Group(); S.add(world);
S.background = new T.Color(LANG.ko.bg);
S.add(new T.HemisphereLight('#ffffff', '#b9a58c', 1.7));
const sun = new T.DirectionalLight('#fff1d8', 2.5); sun.position.set(9, 14, 5); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 11, bottom: -11, near: 1, far: 40 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .03; S.add(sun);

const mat = (c, o = {}) => new T.MeshStandardMaterial({ color: c, roughness: .78, ...o });
const mesh = (g, m, p = [0, 0, 0], r = [0, 0, 0]) => { const x = new T.Mesh(g, m.isMaterial ? m : mat(m)); x.position.set(...p); x.rotation.set(...r); x.castShadow = x.receiveShadow = true; return x; };
const box = (w, h, d, c, p, r, rad = .06) => mesh(new RoundedBoxGeometry(w, h, d, 3, Math.min(rad, w / 2.1, h / 2.1, d / 2.1)), c, p, r);
const cyl = (a, b, h, c, p, r, s = 24) => mesh(new T.CylinderGeometry(a, b, h, s), c, p, r);
const sph = (r, c, p, sc) => { const m = mesh(new T.SphereGeometry(r, 24, 18), c, p); if (sc) m.scale.set(...sc); return m; };
const G = (...a) => { const g = new T.Group(); g.add(...a.filter(Boolean)); return g; };
const hue = s => { let h = 0; for (const c of s) h = (h * 31 + c.codePointAt(0)) >>> 0; return h; };
const tint = (base, k) => { // 지난주들의 1위는 이름마다 다른 색으로
  if (k.name === k.last) return base; const c = new T.Color(base), h = {}; c.getHSL(h); return new T.Color().setHSL((h.h + .12 + (hue(k.name) % 70) / 100) % 1, Math.max(.38, h.s), Math.min(.62, Math.max(.32, h.l)));
};
/* 글자가 있는 면: 실제 1위 이름을 물건에 적는다 */
function label(txt, w, h, bg, fg, o = {}) {
  const px = 220, c = document.createElement('canvas'); c.width = w * px; c.height = h * px; const x = c.getContext('2d');
  x.fillStyle = bg; x.fillRect(0, 0, c.width, c.height); if (o.deco) o.deco(x, c.width, c.height);
  const box = o.box || [.1, .1, .8, .8], bw = box[2] * c.width, bh = box[3] * c.height; let fs = o.max || c.height * .3, lines;
  const wrap = () => { const out = []; let cur = ''; for (const t of txt.match(/[A-Za-z0-9’'&.\-+®]+|\s|./gu) || []) { if (x.measureText(cur + t).width > bw && cur.trim()) { out.push(cur.trim()); cur = t.trim(); } else cur += t; } if (cur.trim()) out.push(cur.trim()); return out; };
  for (; fs > 12; fs *= .92) { x.font = `800 ${fs}px "Pretendard Variable",Pretendard,"Hiragino Sans",sans-serif`; lines = wrap(); if (lines.length * fs * 1.16 <= bh && lines.every(l => x.measureText(l).width <= bw)) break; }
  x.fillStyle = fg; x.textBaseline = 'top'; lines.forEach((l, i) => x.fillText(l, box[0] * c.width, box[1] * c.height + i * fs * 1.16));
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
  return new T.MeshStandardMaterial({ map: t, roughness: .8, ...(o.glow ? { emissive: '#ffffff', emissiveMap: t, emissiveIntensity: .75 } : {}) });
}
const plane = (w, h, m, p, r) => mesh(new T.PlaneGeometry(w, h), m, p, r);

/* ---------- 집 ---------- */
const L0 = LANG.ko, M = { wall: mat(L0.wall), wall2: mat(L0.wall2), floor: mat(L0.floor), rug: mat(L0.rug), slab: mat('#fbf6ea'), wood: mat('#8a5a3a'), pale: mat('#efe3cf') };
world.add(box(8.3, .35, 8.3, M.slab, [0, -.19, 0]), box(8, .06, 8, M.floor, [0, 0, 0], [0, 0, 0], .02));
for (let i = -3; i <= 3; i++) world.add(box(.02, .01, 8, '#000000', [i * 1.0 + .5, .035, 0], [0, 0, 0], .004)).children.at(-1).material.opacity = .18, world.children.at(-1).material.transparent = true, world.children.at(-1).castShadow = false;
world.add(box(.22, 5.6, 8.2, M.wall, [-4.08, 2.8, -.0]), box(8.2, 5.6, .22, M.wall2, [0, 2.8, -4.08]));
world.add(box(.08, .28, 7.9, M.slab, [-3.93, .17, 0]), box(7.9, .28, .08, M.slab, [0, .17, -3.93]));
const rug = mesh(new T.CylinderGeometry(1.95, 1.95, .05, 48), M.rug, [.75, .05, 1.1]); world.add(rug);
world.add(G(box(3.5, .14, 1.45, M.wood, [1.95, 1.5, -3.2]), ...[[.35, -3.75], [3.55, -3.75], [.35, -2.65], [3.55, -2.65]].map(p => box(.12, 1.45, .12, M.wood, [p[0], .73, p[1]]))));
world.add(box(3.1, .12, .75, M.wood, [2.05, 3.45, -3.6]));
// 차고
const garage = G(box(6.2, .3, 5, M.slab, [0, -.15, 0]), box(6, .05, 4.8, '#4b5058', [0, .02, 0], [0, 0, 0], .02), ...[-1.6, 0, 1.6].map(x => box(.8, .02, .1, '#f7f3e8', [x, .055, 2.15], [0, 0, 0], .01)));
garage.position.set(4.7, -3.6, 5.1); world.add(garage);

/* ---------- 물건 (k: {name,last}) ---------- */
const OBJ = {
  bed: { at: [-2.75, 0, 1.75], pin: [.9, .75, -.5], make: (C, k) => G(box(2.3, .35, 3.9, '#8a5a3a', [0, .32, 0]), box(2.2, .5, 3.75, '#ffffff', [0, .68, 0], [0, 0, 0], .16), box(2.26, .2, 2.5, tint(C.bed, k), [0, .92, .64], [0, 0, 0], .1), box(1.6, .28, .7, '#ffffff', [0, 1.02, -1.4], [.12, 0, 0], .13), box(2.3, 1.3, .16, '#8a5a3a', [0, .85, -1.98])) },
  cat: { at: [-2.45, 1.02, 2.75], ry: .85, pin: [0, 1.75, 0], make: (C, k) => { const a = tint(C.cat[0], k), b = tint(C.cat[1], k), fold = C.id === 'ja', g = G(sph(.42, a, [0, .36, -.1], [.9, .95, 1.15]), sph(.31, a, [0, .86, .28]), sph(.13, b, [0, .8, .52], [1.15, .8, .7]), sph(.045, '#d87f86', [0, .84, .61]), sph(.05, C.id === 'ja' ? '#d99a2b' : '#3f8fd6', [-.12, .92, .54]), sph(.05, C.id === 'ja' ? '#d99a2b' : '#3f8fd6', [.12, .92, .54]), sph(.1, b, [-.16, .08, .32]), sph(.1, b, [.16, .08, .32]));
    for (const s of [-1, 1]) g.add(fold ? mesh(new T.ConeGeometry(.12, .12, 4), b, [s * .19, 1.1, .36], [1.1, .7, s * -.3]) : mesh(new T.ConeGeometry(.12, .26, 4), b, [s * .19, 1.17, .24], [0, .75, s * -.18]));
    const tail = mesh(new T.TorusGeometry(.34, .085, 10, 20, 2.6), b, [.3, .2, -.42], [Math.PI / 2, 0, .4]); g.add(tail); g.userData.tail = tail; return g; } },
  tv: { at: [-3.9, 3.7, 1.7], pin: [.2, 1.1, 0], make: (C, k) => G(box(.1, 1.75, 3, '#111216', [0, 0, 0], [0, 0, 0], .04), plane(2.86, 1.6, label(k.name, 2.86, 1.6, '#131a3a', '#fff', { glow: 1, box: [.08, .14, .84, .6], deco: (x, w, h) => { const g = x.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#2b3f9e'); g.addColorStop(.55, '#a63d73'); g.addColorStop(1, '#f2994a'); x.fillStyle = g; x.fillRect(0, 0, w, h); } }), [.056, 0, 0], [0, Math.PI / 2, 0])) },
  poster: { at: [-2.0, 3.75, -3.95], pin: [0, 1.45, .1], make: (C, k) => G(plane(1.75, 2.4, label(k.name, 1.75, 2.4, '#fdf3dc', '#17181c', { box: [.09, .07, .82, .34], max: 100, deco: (x, w, h) => { const cs = ['#e4572e', '#f2c14e', '#2f6f73', '#1f2a52'], n = hue(k.name); for (let i = 0; i < 5; i++) { x.fillStyle = cs[(n + i) % 4]; x.beginPath(); x.arc(w * .5, h * 1.02, w * (.62 - i * .12), Math.PI, 0); x.fill(); } } }), [0, 0, 0])) },
  plant: { at: [-3.1, .04, -3.0], pin: [0, 2.3, 0], make: (C, k) => { const g = G(cyl(.42, .32, .6, C.id === 'en' ? '#f6e7cb' : '#e8dcc6', [0, .3, 0]), cyl(.37, .37, .05, '#4b3324', [0, .59, 0]));
    if (C.id === 'ja') { g.add(cyl(.025, .03, 1.7, '#7a8f45', [0, 1.4, 0])); for (let i = 0; i < 9; i++) { const a = i * 2.4, y = .95 + i * .13; g.add(...[sph(.2, '#4f8a3d', [Math.cos(a) * .3, y, Math.sin(a) * .3], [1.3, .45, .9]), i % 2 ? null : sph(.1, '#e23c2e', [Math.cos(a + 1) * .36, y - .06, Math.sin(a + 1) * .36])].filter(Boolean)); } }
    else if (C.id === 'en') { for (let i = 0; i < 9; i++) { const a = i * .7; g.add(mesh(new T.ConeGeometry(.09, .8, 6), i % 2 ? '#7bab4a' : '#5b9344', [Math.cos(a) * .2, .95, Math.sin(a) * .2], [Math.sin(a) * .5, 0, -Math.cos(a) * .5])); } g.add(plane(.62, .8, label(k.name, .62, .8, '#fffaf0', '#2f5b2a', { box: [.08, .1, .84, .8] }), [.38, .62, .5], [-.1, .75, 0])); }
    else for (let i = 0; i < 11; i++) { const a = i * 2.39, h = 1.15 + (i % 4) * .22; g.add(mesh(new T.ConeGeometry(.12, h, 4), i % 3 ? '#4f7f4a' : '#b9c46a', [Math.cos(a) * .19, .6 + h / 2, Math.sin(a) * .19], [Math.sin(a) * .16, a, -Math.cos(a) * .16])); } return g; } },
  laptop: { at: [1.25, 1.58, -3.15], pin: [0, 1.05, 0], make: (C, k) => G(box(1.15, .06, .78, '#c9ccd2', [0, .03, .1], [0, 0, 0], .03), box(.95, .01, .36, '#3b3e46', [0, .066, .02], [0, 0, 0], .004), box(1.15, .78, .05, '#c9ccd2', [0, .43, -.38], [-.2, 0, 0], .03), plane(1.05, .68, label(k.name, 1.05, .68, '#0f1d2b', '#ffc93c', { glow: 1 }), [0, .435, -.348], [-.2, 0, 0])) },
  coffee: { at: [3.05, 1.58, -3.2], pin: [0, 1.4, 0], make: (C, k) => { const c = tint(C.id === 'ko' ? '#c8ccd0' : C.id === 'en' ? '#d8432f' : '#26282d', k); return G(box(.8, .14, .8, '#2a2c31', [0, .07, 0]), box(.8, .95, .32, c, [0, .55, -.24]), box(.8, .3, .8, c, [0, 1.02, 0]), cyl(.09, .07, .14, '#2a2c31', [0, .82, .16]), cyl(.13, .1, .2, '#fff', [0, .24, .16]), sph(.05, '#ffc93c', [.25, 1.02, .4])); } },
  can: { at: [2.2, 1.58, -2.8], pin: [0, .62, 0], make: (C, k) => { const m = label(k.name, 1.25, .55, '#' + new T.Color(tint(C.can, k)).getHexString(), '#17181c', { box: [.3, .2, .4, .65] }); m.map.offset.x = 0; const b = mesh(new T.CylinderGeometry(.2, .2, .52, 28, 1, true), m, [0, .28, 0], [0, Math.PI + .75, 0]); return G(b, cyl(.17, .2, .05, '#d5d9dd', [0, .56, 0]), cyl(.2, .17, .04, '#d5d9dd', [0, .02, 0])); } },
  book: { at: [1.25, 3.52, -3.5], ry: .3, pin: [0, 1.35, 0], make: (C, k) => { const cs = ['#e4572e', '#f2c14e', '#e9dcc3', '#8ecae6'], bg = cs[hue(k.name) % 4]; return G(box(.86, 1.2, .2, '#fbf6ea', [0, .6, 0], [0, 0, 0], .02), plane(.9, 1.24, label(k.name, .9, 1.24, bg, '#17181c', { box: [.1, .1, .8, .55], max: 62, deco: (x, w, h) => { x.fillStyle = '#17181c'; x.fillRect(w * .1, h * .88, w * .3, 6); } }), [0, .62, .106]), ...['#2f6f73', '#7a4a2b', '#1f2a52'].map((c, i) => box(.16, 1.05 - i * .12, .62, c, [-.62 - i * .19, .52 - i * .06, -.05], [0, 0, 0], .02))); } },
  watch: { at: [2.7, 3.52, -3.5], ry: .35, pin: [0, 1.05, 0], make: (C, k) => { const c = C.id === 'ko' ? '#c9ccd2' : C.id === 'en' ? '#d8a93a' : '#25272c', g = G(cyl(.24, .3, .16, '#efe3cf', [0, .08, 0]), box(.2, .95, .07, C.id === 'ja' ? '#7a4a2b' : c, [0, .55, 0], [0, 0, 0], .03), cyl(.27, .27, .11, c, [0, .57, .03], [Math.PI / 2, 0, 0], 32), cyl(.225, .225, .02, tint(C.id === 'en' ? '#1c6b46' : '#fbf6ea', k), [0, .57, .09], [Math.PI / 2, 0, 0], 32)); const hc = C.id === 'en' ? '#fff' : '#17181c'; const a = G(box(.025, .17, .01, hc, [0, .07, 0], [0, 0, 0], .004)), b = G(box(.035, .12, .01, hc, [0, .045, 0], [0, 0, 0], .004)); a.position.set(0, .57, .106); b.position.set(0, .57, .108); b.rotation.z = -1; g.add(a, b); g.userData.hand = a; return g; } },
  piano: { at: [3.3, 0, .35], pin: [0, 1.5, 0], make: C => { const g = G(box(.95, .24, 2.9, '#1b1c21', [0, 1.05, 0]), box(.12, 1, .12, '#1b1c21', [0, .5, -1.2]), box(.12, 1, .12, '#1b1c21', [0, .5, 1.2]), box(.5, .05, 2.7, '#fff', [-.2, 1.18, 0], [0, 0, 0], .01)); for (let i = 0; i < 17; i++) if (![2, 6, 9, 13].includes(i)) g.add(box(.28, .05, .09, '#17181c', [-.09, 1.22, -1.27 + i * .158], [0, 0, 0], .01)); return g; } },
  person: { at: [.65, .08, .85], ry: .75, pin: [.62, 1.7, 0], make: (C, k) => { const c = tint(C.cloth, k), g = G(cyl(.17, .15, 1.0, c, [-.2, .58, 0]), cyl(.17, .15, 1.0, c, [.2, .58, 0]), sph(.17, C.skin, [-.2, .1, .08], [1, .6, 1.5]), sph(.17, C.skin, [.2, .1, .08], [1, .6, 1.5]), box(.8, 1.05, .46, c, [0, 1.52, 0], [0, 0, 0], .2), cyl(.12, .12, .2, C.skin, [0, 2.12, 0]));
    const al = G(cyl(.12, .1, .85, c, [0, -.38, 0]), sph(.12, C.skin, [0, -.86, 0])), ar = al.clone(); al.position.set(-.5, 1.93, 0); ar.position.set(.5, 1.93, 0); al.rotation.z = -.14; ar.rotation.z = .14; g.add(al, ar);
    const h = G(sph(.42, C.skin, [0, .36, 0], [.95, 1.05, .95]), sph(.45, C.hair, [0, .5, -.09], [.98, .86, .96]), sph(.045, '#17181c', [-.14, .36, .385]), sph(.045, '#17181c', [.14, .36, .385]), sph(.05, C.skin, [0, .27, .42]), box(.16, .022, .02, '#9b4a3f', [0, .15, .385], [0, 0, 0], .008)); if (C.id === 'en') h.add(sph(.2, C.hair, [0, .98, -.12])); if (C.id === 'ja') h.add(box(.72, .16, .2, C.hair, [0, .58, .3], [0, 0, 0], .07)); h.position.y = 2.18; g.add(h); g.userData.head = h; g.userData.arm = ar; return g; } },
  shoes: { at: [-.6, .04, 3.35], ry: .5, pin: [0, .65, 0], make: (C, k) => { const c = tint(C.shoe, k), g = new T.Group(); for (const s of [-1, 1]) g.add(G(box(.32, .1, .85, C.id === 'en' ? '#b5773a' : '#2a2420', [s * .24, .06, 0], [0, 0, 0], .05), box(.3, .24, .5, c, [s * .24, .22, -.15], [0, 0, 0], .1), sph(.17, c, [s * .24, .17, .22], [.9, .7, 1.25]), ...(C.id === 'en' ? [-.1, 0, .1].map(z => box(.31, .16, .035, '#17181c', [s * .24, .2, z - .1], [.3, 0, 0], .01)) : []))); return g; } },
  snack: { at: [1.45, .06, 3.05], ry: .8, pin: [0, 1.0, 0], make: (C, k) => { const c = '#' + new T.Color(tint(C.snack, k)).getHexString(), fg = C.id === 'ko' ? '#ffe9b8' : '#17181c'; return G(box(.78, .95, .3, c, [0, .5, 0], [-.12, 0, 0], .13), plane(.62, .62, label(k.name, .62, .62, c, fg, { box: [.06, .12, .88, .76] }), [0, .53, .158], [-.12, 0, 0])); } },
  car: { on: garage, at: [-.8, .05, -.75], ry: .0, pin: [0, 1.75, 0], make: (C, k) => { const c = tint(C.car, k), j = C.id === 'ja', len = j ? 3.2 : 3.9, g = G(box(len, .62, 1.6, c, [0, .62, 0], [0, 0, 0], .22), box(j ? 2.1 : 2.1, .62, 1.4, '#20303c', [j ? -.35 : -.15, 1.12, 0], [0, 0, 0], .22), box(j ? 1.75 : 1.6, .12, 1.32, c, [j ? -.38 : -.15, 1.44, 0], [0, 0, 0], .06)); for (const x of [-1, 1]) { for (const z of [-.76, .76]) g.add(cyl(.34, .34, .2, '#17181c', [x * len * .31, .34, z], [Math.PI / 2, 0, 0]), cyl(.17, .17, .22, '#c9ccd2', [x * len * .31, .34, z], [Math.PI / 2, 0, 0])); } g.add(box(.06, .15, .32, '#fff6cf', [len / 2, .7, .52]), box(.06, .15, .32, '#fff6cf', [len / 2, .7, -.52])); return g; } },
  bike: { on: garage, at: [-.3, .05, 1.35], ry: .06, pin: [0, 1.6, 0], make: (C, k) => { const c = mat(tint(C.bike, k)), bar = (a, b, r = .045) => { const A = new T.Vector3(...a), B = new T.Vector3(...b), m = cyl(r, r, A.distanceTo(B), c, [0, 0, 0]); m.position.copy(A).lerp(B, .5); m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), B.clone().sub(A).normalize()); return m; }; const w = x => G(mesh(new T.TorusGeometry(.48, .05, 10, 36), '#17181c', [x, .5, 0]), cyl(.06, .06, .12, '#c9ccd2', [x, .5, 0], [Math.PI / 2, 0, 0])); return G(w(-.8), w(.8), bar([-.8, .5, 0], [-.1, .45, 0]), bar([-.8, .5, 0], [-.3, 1.12, 0]), bar([-.1, .45, 0], [-.35, 1.25, 0]), bar([-.3, 1.12, 0], [.6, 1.15, 0]), bar([-.1, .45, 0], [.6, 1.1, 0]), bar([.8, .5, 0], [.55, 1.35, 0]), box(.34, .08, .18, '#17181c', [-.36, 1.29, 0]), box(.08, .08, .56, '#17181c', [.55, 1.38, 0])); } },
  fridge: { at: [-.52, .03, -3.42], pin: [.2, 2.2, .5], make: (C, k) => { const c = tint(C.id === 'ko' ? '#efe6d4' : C.id === 'en' ? '#b9bec4' : '#fbfbf8', k), w = C.id === 'ja' ? .95 : 1.15, g = G(box(w, 2.85, .95, c, [0, 1.45, 0], [0, 0, 0], .07), box(w - .04, .025, .02, '#55565c', [0, C.id === 'en' ? 1.05 : 1.2, .475], [0, 0, 0], .005)); if (C.id !== 'ja') g.add(box(.025, 1.6, .02, '#55565c', [0, C.id === 'en' ? 1.98 : 2.02, .475], [0, 0, 0], .005)); for (const x of C.id === 'ja' ? [-.36] : [-.08, .08]) g.add(box(.04, .75, .06, '#55565c', [x, 1.95, .5], [0, 0, 0], .015)); if (C.id === 'en') g.add(box(.26, .4, .02, '#17181c', [-.32, 1.95, .48], [0, 0, 0], .01)); return g; } },
  bird: { at: [-.52, 2.93, -3.42], ry: .7, pin: [0, 1.35, 0], make: (C, k) => { const c = tint(C.id === 'ko' ? '#63b04b' : C.id === 'en' ? '#f0c63a' : '#5aa7de', k), g = G(cyl(.42, .42, .08, '#e9dcc3', [0, .04, 0])); for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; g.add(cyl(.012, .012, .8, '#c9ccd2', [Math.cos(a) * .39, .46, Math.sin(a) * .39], [0, 0, 0], 6)); } g.add(mesh(new T.SphereGeometry(.4, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat('#c9ccd2', { wireframe: true }), [0, .85, 0]), cyl(.02, .02, .7, '#8a5a3a', [0, .3, 0], [0, 0, Math.PI / 2])); const b = G(sph(.15, c, [0, .5, 0], [.9, 1.25, .95]), sph(.12, C.id === 'ja' ? '#ffffff' : '#ffe76b', [0, .72, .03]), mesh(new T.ConeGeometry(.035, .09, 6), '#e8862e', [0, .7, .16], [1.7, 0, 0]), sph(.02, '#17181c', [-.06, .75, .12]), sph(.02, '#17181c', [.06, .75, .12]), box(.07, .3, .04, c, [0, .28, -.12], [.5, 0, 0], .015)); g.add(b); g.userData.hop = b; return g; } },
  phone: { at: [.65, .08, .85], ry: .75, off: [-.62, 1.12, .2], pin: [-.75, 1.25, .3], make: (C, k) => { const p = G(box(.3, .56, .045, tint(C.id === 'ja' ? '#e7e1d3' : '#30333b', k), [0, 0, 0], [0, 0, 0], .02), plane(.265, .52, label(k.name, .53, 1.04, '#ffffff', '#17181c', { glow: 1, box: [.08, .12, .84, .7], max: 34 }), [0, 0, .025])); p.position.set(-.62, 1.12, .2); p.rotation.x = -.35; return G(p); } },
  buds: { at: [3.15, 1.23, 1.35], ry: .8, pin: [0, .5, 0], make: (C, k) => { const c = tint(C.id === 'ko' ? '#ffffff' : '#c9ccd2', k); return G(box(.44, .2, .34, c, [0, .1, 0], [0, 0, 0], .1), box(.44, .3, .1, c, [0, .3, -.17], [-.25, 0, 0], .05), ...[-.1, .1].flatMap(x => [sph(.065, c, [x, .24, .02]), cyl(.022, .022, .14, c, [x, .3, .05], [.3, 0, 0], 10)])); } },
  cream: { at: [-1.12, .03, .05], pin: [0, 1.45, 0], make: (C, k) => { const c = '#' + new T.Color(tint(C.id === 'ko' ? '#dff0ef' : C.id === 'en' ? '#ffffff' : '#7d2f45', k)).getHexString(), fg = C.id === 'ja' ? '#ffe9b8' : '#17181c'; return G(cyl(.36, .36, .06, '#8a5a3a', [0, .72, 0], [0, 0, 0], 32), cyl(.045, .06, .7, '#8a5a3a', [0, .36, 0]), cyl(.24, .26, .05, '#8a5a3a', [0, .025, 0]), box(.34, .46, .2, c, [0, .99, 0], [0, .7, 0], .06), mesh(new T.PlaneGeometry(.29, .32), label(k.name, .87, .96, c, fg, { box: [.04, .2, .92, .7] }), [.067, .99, .08], [0, .7, 0]), cyl(.06, .06, .13, '#55565c', [0, 1.27, 0])); } },
  bag: { at: [-1.75, .03, -2.1], ry: .75, pin: [0, 1.15, 0], make: (C, k) => { const c = tint(C.id === 'ko' ? '#a5532a' : C.id === 'en' ? '#3b4a3f' : '#7a5636', k), g = G(box(.95, .62, .34, c, [0, .33, 0], [0, 0, 0], .09), mesh(new T.TorusGeometry(.27, .03, 10, 24, Math.PI), c, [0, .6, 0]), box(.16, .1, .04, '#e0b04a', [0, .42, .18], [0, 0, 0], .015)); if (C.id === 'en') g.add(box(.97, .3, .36, tint('#56685a', k), [0, .5, .01], [0, 0, 0], .06)); return g; } },
  suitcase: { at: [3.35, .03, 2.75], ry: .55, pin: [0, 1.6, 0], make: (C, k) => { const c = tint(C.id === 'ko' ? '#3f7fc1' : C.id === 'en' ? '#22242a' : '#f2c14e', k), g = G(box(.72, 1.02, .4, c, [0, .63, 0], [0, 0, 0], .1), box(.05, .38, .04, '#55565c', [-.17, 1.27, -.08], [0, 0, 0], .01), box(.05, .38, .04, '#55565c', [.17, 1.27, -.08], [0, 0, 0], .01), box(.42, .06, .07, '#17181c', [0, 1.46, -.08], [0, 0, 0], .02)); for (const y of [.38, .56, .74, .92]) g.add(box(.6, .03, .42, tint(C.id === 'ko' ? '#356fab' : C.id === 'en' ? '#34373f' : '#d9a93a', k), [0, y, 0], [0, 0, 0], .01)); for (const x of [-.25, .25]) for (const z of [-.12, .12]) g.add(sph(.07, '#17181c', [x, .07, z])); return g; } },
  moto: { on: garage, at: [2.15, .05, -.35], ry: Math.PI / 2 + Math.PI, pin: [0, 1.75, 0], make: (C, k) => { const big = C.id === 'en', c = tint(C.id === 'ko' ? '#f7f3e8' : big ? '#2456a6' : '#2f3a48', k), r = big ? .42 : .32, w = x => G(mesh(new T.TorusGeometry(r, .11, 10, 28), '#17181c', [x, r + .1, 0]), cyl(.13, .13, .16, '#c9ccd2', [x, r + .1, 0], [Math.PI / 2, 0, 0])), g = G(w(-.78), w(.78)); if (big) g.add(box(1.0, .46, .42, '#3b3e46', [0, .62, 0], [0, 0, 0], .12), box(.62, .36, .46, c, [.22, 1.05, 0], [0, 0, .12], .15), box(.7, .14, .36, '#17181c', [-.4, 1.08, 0], [0, 0, 0], .06), box(.34, .4, .4, c, [.68, 1.08, 0], [0, 0, .3], .1)); else g.add(box(.95, .2, .44, c, [.02, .4, 0], [0, 0, 0], .08), box(.72, .5, .46, c, [-.42, .72, 0], [0, 0, 0], .15), box(.78, .13, .38, '#17181c', [-.36, 1.02, 0], [0, 0, 0], .06), box(.16, .85, .5, c, [.6, .78, 0], [0, 0, .22], .07)); g.add(cyl(.035, .035, .66, '#17181c', [.52, 1.3, 0], [Math.PI / 2, 0, 0]), sph(.09, '#fff6cf', [.78, big ? 1.12 : 1.05, 0]), box(.03, .3, .32, '#cfe6ee', [.68, 1.45, 0], [0, 0, .3], .01)); return g; } },
};

/* ---------- 놓기·움직이기 ---------- */
const live = {}, el = {}; let lang = 'ko', sel = null;
for (const { id } of ITEMS) { const b = document.createElement('button'); b.className = 'pin'; b.type = 'button'; b.hidden = true; b.onclick = () => onPick(id); pins.append(b); el[id] = b; }
function drop(id) { const o = live[id]; if (!o) return; o.parent.remove(o); o.traverse(m => { m.geometry?.dispose(); m.material?.map?.dispose(); m.material?.dispose?.(); }); delete live[id]; el[id].hidden = true; }
function put(id, name, last, delay = 0) {
  const o = OBJ[id], g = o.make(LANG[lang], { name, last }); drop(id);
  g.position.set(...o.at); g.rotation.y = o.ry || 0; g.traverse(m => { m.userData.k = id; }); (o.on || world).add(g); live[id] = g; el[id].hidden = false;
  g.userData.pop = reduce ? null : { t: -delay, y: o.at[1] }; if (g.userData.pop) g.scale.setScalar(.001);
}
const target = Object.fromEntries(['bg', 'wall', 'wall2', 'floor', 'rug'].map(c => [c, new T.Color(LANG.ko[c])]));
function theme(l) { lang = l; for (const c in target) target[c].set(LANG[l][c]); }

let yaw = Math.PI / 4, yawT = yaw, vis = { cx: 0, cy: 0, z: 1 }, view = { cx: 0, cy: 0, z: 1 }, base = .04, box0 = {}; const EL = .52, ctr = new T.Vector3(), v3 = new T.Vector3(), off = new T.Vector3();
const project = (x, y, z) => { const c = Math.cos(yawT), s = Math.sin(yawT); return [x * s - z * c, y * Math.cos(EL) - (x * c + z * s) * Math.sin(EL)]; };
/* 방이 들어갈 빈자리(여백)를 화면에서 받아 크기와 위치를 맞춘다 */
function layout(b) {
  if (b) box0 = b; const { top, bottom, left, sheet, wide } = box0, w = innerWidth, h = innerHeight; R.setSize(w, h, false);
  base = Math.max(12.6 / (w - left), 17.6 / (h - top - bottom));
  if (sel && live[sel]) { v3.set(...OBJ[sel].pin); const o = OBJ[sel]; ctr.set(...o.at); if (o.off) ctr.add(off.set(...o.off)); (o.on || world).localToWorld(ctr); const p = project(ctr.x, ctr.y + Math.min(.9, v3.y / 2), ctr.z), z = wide ? 1.6 : 2.1; view = { cx: p[0], cy: p[1] - (wide ? 0 : (sheet / 2 - 30) * base / z), z }; }
  else view = { cx: -left / 2 * base, cy: -.35 + (top - bottom) / 2 * base, z: 1 };
}
function focus(id) { sel = id; layout(); }
let drag = null; cv.onpointerdown = e => { drag = { x: e.clientX, y: e.clientY, yaw: yawT, m: 0 }; cv.setPointerCapture(e.pointerId); };
cv.onpointermove = e => { if (!drag) return; const d = e.clientX - drag.x; drag.m = Math.max(drag.m, Math.hypot(d, e.clientY - drag.y)); if (!sel) yawT = Math.min(1.25, Math.max(.32, drag.yaw + d * .004)); };
cv.onpointercancel = () => { drag = null; };
cv.onpointerup = e => { const m = drag?.m; drag = null; if (!(m <= 8)) return; const rc = new T.Raycaster(); rc.setFromCamera(new T.Vector2(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2), cam); const h = rc.intersectObjects(Object.values(live), true)[0]; onPick(h ? h.object.userData.k : null); };
/* 곧 바뀔 추천에 꼬이는 파리 */
const swarm = {};
function flies(ids) {
  for (const id in swarm) if (!ids.has(id)) { swarm[id].parent.remove(swarm[id]); delete swarm[id]; }
  for (const id of ids) if (!swarm[id]) { const o = OBJ[id], g = new T.Group(); for (let i = 0; i < 3; i++) { const f = G(sph(.1, '#17181c', [0, 0, 0], [1.3, .9, .9]), sph(.1, '#ffffff', [-.04, .09, .09], [1.1, .3, .75]), sph(.1, '#ffffff', [-.04, .09, -.09], [1.1, .3, .75])); f.traverse(m => { m.castShadow = false; }); g.add(f); } const [x, y, z] = o.pin, c = Math.cos(o.ry || 0), s = Math.sin(o.ry || 0); g.position.set(o.at[0] + x * c + z * s, o.at[1] + y, o.at[2] - x * s + z * c); (o.on || world).add(g); swarm[id] = g; }
}
function buzz(t) { let n = 0; for (const id in swarm) { n++; swarm[id].children.forEach((f, i) => { const a = t * (2.3 + i * .55) + i * 2.1 + n, r = .62 + .1 * Math.sin(t * 3.1 + i * 2); f.position.set(Math.cos(a) * r, .02 + Math.sin(t * 4.3 + i * 1.7 + n) * .28, Math.sin(a) * r); f.rotation.y = -a - Math.PI / 2; }); } }
const back = t => 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2; let lt = 0;
function draw(ms) {
  const t = ms / 1000, dt = Math.min(.05, t - lt); lt = t; const e = reduce ? 1 : 1 - Math.exp(-dt * 7);
  yaw += (yawT - yaw) * e; for (const a in vis) vis[a] += (view[a] - vis[a]) * e;
  S.background.lerp(target.bg, e * .8); for (const c of ['wall', 'wall2', 'floor', 'rug']) M[c].color.lerp(target[c], e * .8);
  for (const k in live) { const g = live[k], p = g.userData.pop; if (!p) continue; p.t += dt; const u = Math.min(1, Math.max(0, p.t / .5)); g.scale.setScalar(Math.max(.001, back(u))); g.position.y = p.y + (1 - u) ** 2 * 1.2; if (u === 1) { g.userData.pop = null; g.scale.setScalar(1); } }
  buzz(reduce ? 1 : t);
  if (!reduce) {
    const u = k => live[k]?.userData || {}; if (u('cat').tail) u('cat').tail.rotation.z = .4 + Math.sin(t * 2) * .25;
    if (u('person').head) { u('person').head.rotation.y = Math.sin(t * .6) * .35; u('person').arm.rotation.z = .14 + Math.max(0, Math.sin(t * .5) - .8) * 9; }
    if (u('watch').hand) u('watch').hand.rotation.z = -t * .5; if (u('bird').hop) { u('bird').hop.position.y = Math.max(0, Math.sin(t * 3.2)) ** 6 * .07; u('bird').hop.rotation.y = Math.sin(t * .9) * .6; }
  }
  const k = base / vis.z, W = innerWidth, H = innerHeight; cam.left = -W / 2 * k; cam.right = W / 2 * k; cam.top = H / 2 * k; cam.bottom = -H / 2 * k; cam.updateProjectionMatrix();
  const f = new T.Vector3(Math.cos(yaw) * Math.cos(EL), Math.sin(EL), Math.sin(yaw) * Math.cos(EL)), r = new T.Vector3(Math.sin(yaw), 0, -Math.cos(yaw)), up = new T.Vector3().crossVectors(f, r);
  const o = r.clone().multiplyScalar(vis.cx).addScaledVector(up, vis.cy); cam.position.copy(o).addScaledVector(f, 30); cam.lookAt(o); R.render(S, cam);
  for (const id in live) { const q = OBJ[id]; v3.set(...q.pin).applyEuler(live[id].rotation).add(off.set(...q.at)); v3.y += .2; (q.on || world).localToWorld(v3); v3.project(cam); el[id].style.transform = `translate(${(v3.x + 1) / 2 * W}px,${(1 - v3.y) / 2 * H}px)`; }
}
const loop = ms => { draw(ms); requestAnimationFrame(loop); };
/* 결과 카드에 넣을 방 그림: 화면 크기와 상관없이 방만 잘라 준다 */
function snapshot() { Object.assign(vis, view); yaw = yawT; for (const k in live) if (live[k].userData.pop) live[k].userData.pop.t = 9; draw(lt * 1000); const c = document.createElement('canvas'), q = cv.height / innerHeight, h = 17.6 / base * q, w = 12.6 / base * q, { top, bottom, left } = box0; c.width = w; c.height = h; c.getContext('2d').drawImage(cv, (innerWidth + left) / 2 * q - w / 2, (top + innerHeight - bottom) / 2 * q - h / 2, w, h, 0, 0, w, h); return c; }
return { put, drop, flies, theme, focus, layout, snapshot, el, start() { Object.assign(vis, view); requestAnimationFrame(loop); } };
}
