import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/* ============================================================ CONFIG */
const CONFIG = {
  PROXY_URL: '',              // your Cloudflare Worker URL. Empty = offline Buy Orders only.
  PROXY_TIMEOUT: 2.5,

  USE_GLB_MODELS: true,       // false = never request ./models, always use the built-in low-poly cast
  MODEL_SCALE: 1,             // global multiplier on every model
  FLEX: 1,                    // how far bodies bend, 0 = stiff statues, 1.4 = rubber
  MODELS: {                   // height = target height in metres, yaw = turn the model so it faces +Z
    // rig = where the joints are, as fractions of the height: hip, knee, shoulder, neck, then arm start (distance from the centre line), arm blend width, lowest hand, and how far arms slope away from the body
    sheru:    { file: 'sheru.glb',      height: 3.1,  scale: 1, groundOffset: 0, yaw: 0, rig: [0.46, 0.25, 0.78, 0.82, 0.095, 0.03, 0.29, 0.13] },
    elf:      { file: 'elf.glb',        height: 2.1,  scale: 1, groundOffset: 0, yaw: 0, rig: [0.40, 0.21, 0.66, 0.72, 0.10, 0.03, 0.28, 0.20] },
    snowman:  { file: 'snowman.glb',    height: 3.0,  scale: 1, groundOffset: 0, yaw: 0, rig: [0.10, 0.05, 0.56, 0.66, 0.17, 0.04, 0.24, 0.08] },
    reindeer: { file: 'reindeer.glb',   height: 3.0,  scale: 1, groundOffset: 0, yaw: 0, rig: [0.40, 0.19, 0.55, 0.60, 0.30, 0.05, 0.50] },
    santa:    { file: 'santa_boss.glb', height: 7.0,  scale: 1, groundOffset: 0, yaw: 0, rig: [0.27, 0.13, 0.68, 0.76, 0.19, 0.08, 0.36, 0.25] },
    naqli:    { copyOf: 'sheru',        height: 3.9,  scale: 1, groundOffset: 0, yaw: 0, rig: [0.46, 0.25, 0.78, 0.82, 0.095, 0.03, 0.29, 0.13] }, // Sheru's model, suit dyed black in the shader
    tree:     { file: 'tree.glb',       height: 11.5, scale: 1, groundOffset: 0, yaw: 0 },
  },

  ARENA: { radius: 27, treeRadius: 3.3, spawnRadius: 35, firstSpawnRadius: 23 },
  HERO: { speed: 10.5, accel: 13, slipAccel: 1.9, dashSpeed: 34, dashTime: 0.17, dashCooldown: 1.0, dashDamage: 16 },
  GUN: { interval: 0.32, damage: 13, speed: 30, range: 25, coneDeg: 55, closeRange: 11, maxFireBonus: 1.2 },
  TREE: { hp: 200, regenPerShop: 25 },
  ORNAMENT: { hp: 1, fire: 0.004, max: 150 },
  ENEMIES: {
    elf:      { hp: 24,  speed: 4.8, dmg: 3,  every: 1.0, radius: 0.8, score: 10,  coins: 1, ult: 3 },
    snowman:  { hp: 105, speed: 2.0, dmg: 8,  every: 1.6, radius: 1.3, score: 30,  coins: 3, ult: 7 },
    reindeer: { hp: 52,  speed: 5.0, dmg: 9,  every: 1.5, radius: 1.2, score: 25,  coins: 2, ult: 5, charge: 16 },
    santa:    { hp: 3400, speed: 5.9, dmg: 20, every: 0.9, radius: 2.8, score: 500, coins: 30, ult: 40, special: 2.4, stomp: 7.5, leap: 6.8, leapDmg: 22, quakeDmg: 8, stormDmg: 8, stormGifts: 8, boss: true },
    naqli:    { hp: 2100, speed: 7.5, dmg: 20, every: 1.25, radius: 1.2, score: 400, coins: 24, ult: 35, dash: 32, dashDmg: 11, noteDmg: 4, blast: 9.5, boss: true },
    marco:    { hp: 3000, speed: 4.6, dmg: 18, every: 1.5, radius: 2.1, score: 450, coins: 28, ult: 38, special: 2.6, slam: 7, quakeDmg: 11, charge: 27, chargeDmg: 22, crateDmg: 13, dizzy: 2, boss: true },
    sahur:    { hp: 3600, speed: 6.6, dmg: 12, every: 1.1, radius: 2, score: 1000, coins: 40, ult: 50, special: 2.2, slam: 5.4, quakeDmg: 6, charge: 29, chargeDmg: 14, batDmg: 9, boss: true },
    gift:     { hp: 14,  speed: 0,   dmg: 16, every: 9,   radius: 0.9, score: 5,   coins: 1, ult: 1, fuse: 2.4, blast: 5 },
  },
  DUEL: {                     // boss fights: one on one, the tree is off limits
    heroHp: 100, healPerCoin: 1, coinsPerFifth: 7,   // the boss drops coins every time he loses a fifth of his health
    enrageAt: 0.45, chaos: ['gravity', 'blackout', 'surge', 'slippery'],
    dmgGrowth: 0.08, hpGrowth: 0.1,                 // boss growth per wave after wave 3, on top of the normal wave scaling
  },
  TOUCH: {                    // phones and tablets only; 1 = same as desktop
    enemyHp: 0.85, bossHp: 0.8, treeDamage: 0.8, heroDamage: 0.75, enemySpeed: 0.88, bossPace: 0.82,
    dashCooldown: 0.75, magnet: 1.7,
  },
  MAX_ENEMIES: 60,
  // Bosses repeat every bossEvery waves. In each set of six: Naqli Bhai on the 3rd, Pacha Marco on the 5th, Uncanny Santa on the 6th. Use -1 to fire Naqli or Marco.
  // finale: Tung Tung Tung Sahur breaks out of the beaten Santa, and beating him wins the game. false = Santa is just another boss.
  WAVES: { base: 9, perWave: 5, max: 100, interval: 0.95, intervalStep: 0.07, minInterval: 0.2, hpGrowth: 0.13, hpCompound: 1.06, dmgGrowth: 0.06, speedGrowth: 0.025, bossEvery: 6, naqliOn: 3, marcoOn: 5, finale: true, shopTime: 10 },
  CHAOS: { firstDelay: 11, minGap: 18, maxGap: 25, duration: 12, stackChance: 0.15, surgeMult: 2, stackMult: 3 },
  ULT: { startCharge: 45, radius: 21, damage: 170, slowmo: 0.22, slowTime: 1.15 },
  // Giant Bhai: charges from the same hits and sales as Gangster Entry, but slower (charge 0.5 = twice as long).
  GIANT: { startCharge: 20, charge: 0.5, duration: 12, damage: 2, stomp: 14 },
  // Mukhathala Sravanan: wipes out the whole wave, then rests. Times in seconds of fighting. bossCut = share of a boss's full health.
  // Pacha Marco has a real skeleton, like Sravanan.
  MARCO: { file: 'marco.glb', height: 5.6 },
  SAHUR: { file: 'sahur.glb', height: 8.8 },
  TIGER: { file: 'tiger.glb', height: 3.8 },
  ALLY: { file: 'sravanan.glb', height: 4.4, firstWait: 45, cooldown: 100, bossCut: 0.25 },
  BUY: { cost: 15, costStep: 5, startCoins: 30, duration: 32, maxChars: 40 },
  CINEMATICS: true,           // false = Gangster Entry, giant mode and Sravanan happen instantly
  BOSS_INTRO: true,           // false = bosses walk in without their cutscenes
  CLIPS: {                    // files in ./sounds. A missing file falls back to the built-in synth sound
    entry: { file: 'gangster_entry.mp3', volume: 1 },
    giant: { file: 'giant_mode.mp3',     volume: 0.85 },
    santa: { file: 'santa_boss.mp3',     volume: 0.85 },
    naqli: { file: 'naqli_entry.mp3',    volume: 0.9 },
    marco: { file: 'marco.mp3',          volume: 0.85, loopFrom: 5.65, loopTo: 20.05 }, // the quiet intro plays once, then the loud part repeats on the beat
    sahur: { file: 'sahur.mp3',          volume: 1 },
    hukum: { file: 'hukum.mp3',          volume: 0.95, loopFrom: 9.25, loopTo: 25.25 }, // the finale is timed to the drop at 9.25s
    sravanan: { file: 'sravanan_fire.m4a', volume: 0.95, from: 73.98, length: 18 }, // from: chosen so the big hit at 76.03s falls on his landing
  },
  COINS: { magnet: 4 },
  CAMERA: { distance: 11, height: 7.8, lookAhead: 5, fov: 62, orbit: 3.2, edgePan: 0.85, mouseLook: 0.0032 },
  GROVE: { trees: 30, sapling: 0.35, wind: 1 }, // the L-system forest round the plaza: how many trees (0 = none), how grown they are on wave 1 (1 = fully), wind strength
  GROUND: { relief: 1, drifts: 1.5, prints: true, refill: 40 }, // displacement mapping: height of the relief (0 = flat), metres of snow round the edge, footprints and craters, seconds until they fill up
  FX: { particles: 420, coins: 130, projectiles: 130, snow: 1400, maxPixelRatio: 2, shake: 1 },
};
const BEHAVIORS = ['pierce', 'explode', 'homing', 'boomerang', 'orbit', 'chain_lightning', 'freeze', 'bounce'];

/* ============================================================ HELPERS */
const $ = id => document.getElementById(id);
const TAU = Math.PI * 2;
const rand = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
const pick = list => list[Math.random() * list.length | 0];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const angleDelta = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
const shuffle = list => { for (let i = list.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [list[i], list[j]] = [list[j], list[i]]; } return list; };
const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _s = new THREE.Vector3(), _q = new THREE.Quaternion();
const _e = new THREE.Euler(0, 0, 0, 'YXZ'), _m = new THREE.Matrix4(), _m2 = new THREE.Matrix4(), _c = new THREE.Color();

/* ============================================================ SCENE */
const renderer = new THREE.WebGLRenderer({ canvas: $('game'), antialias: true, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(CONFIG.CAMERA.fov, 1, 0.3, 260);
const overlay = $('overlay'), ctx2d = overlay.getContext('2d');
const SKY = { night: new THREE.Color(0x251d5c), dark: new THREE.Color(0x04030c), surge: new THREE.Color(0x5a1526) };
scene.background = SKY.night.clone();
scene.fog = new THREE.Fog(SKY.night.clone(), 34, 105);

const hemi = new THREE.HemisphereLight(0xa9c4ff, 0x6a5a8c, 1.5);
const sun = new THREE.DirectionalLight(0xffd9a0, 2.5);
sun.position.set(-16, 28, -20);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
Object.assign(sun.shadow.camera, { left: -28, right: 28, top: 28, bottom: -28, near: 5, far: 80 });
sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.05;
const spot = new THREE.SpotLight(0xfff0c4, 0, 34, 0.42, 0.45, 0.6);
const treeLight = new THREE.PointLight(0xffb347, 60, 26, 1.7);
treeLight.position.set(0, 5, -6);
scene.add(hemi, sun, sun.target, spot, spot.target, treeLight);

function makePool(geometry, material, cap) {
  const mesh = new THREE.InstancedMesh(geometry, material, cap);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  for (let i = 0; i < cap; i++) mesh.setColorAt(i, _c.set(0xffffff));
  mesh.count = 0;
  return mesh;
}
function flushPool(mesh, count) {
  mesh.count = count;
  mesh.instanceMatrix.needsUpdate = true;
  mesh.instanceColor.needsUpdate = true;
}

/* ============================================================ ASSETS */
// One coloured primitive. Merged together these make a whole character in a single draw call.
function prim(geometry, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry.clone();
  g.applyMatrix4(_m.compose(_v.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(sx, sy, sz)));
  const n = g.attributes.position.count, colors = new Float32Array(n * 3);
  _c.set(color);
  for (let i = 0; i < n; i++) _c.toArray(colors, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  g.deleteAttribute('uv');
  return g;
}
const BOX = new THREE.BoxGeometry(1, 1, 1), BALL = new THREE.SphereGeometry(1, 12, 9), CONE = new THREE.ConeGeometry(1, 1, 9),
  CYL = new THREE.CylinderGeometry(1, 1, 1, 10), RING = new THREE.TorusGeometry(1, 0.16, 6, 18);
const lowPoly = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
const santaHat = (y, r, h, z = 0) => [
  prim(RING, 0xffffff, 0, y, z, Math.PI / 2, 0, 0, r, r, r * 1.5), prim(CONE, 0xd9263a, 0, y + h / 2, z, 0, 0, -0.12, r * 0.95, h, r * 0.95),
  prim(BALL, 0xffffff, h * 0.07, y + h, z, 0, 0, 0, r * 0.28, r * 0.28, r * 0.28)];

const PROCEDURAL = {
  sheru() {
    const suit = 0xf6f3ea, fur = 0xe0a04a, mane = 0xb5651d, gold = 0xffc21a, list = [
      prim(BOX, suit, 0, 1.5, 0, 0, 0, 0, 1.15, 1.1, 0.62), prim(BOX, 0xe2dccd, 0, 1.5, 0.32, 0, 0, 0, 0.34, 1.0, 0.04),
      prim(BOX, suit, -0.28, 0.55, 0, 0, 0, 0, 0.4, 0.95, 0.46), prim(BOX, suit, 0.28, 0.55, 0, 0, 0, 0, 0.4, 0.95, 0.46),
      prim(BOX, 0x15131c, -0.28, 0.08, 0.1, 0, 0, 0, 0.42, 0.16, 0.72), prim(BOX, 0x15131c, 0.28, 0.08, 0.1, 0, 0, 0, 0.42, 0.16, 0.72),
      prim(BOX, suit, -0.78, 1.45, 0, 0, 0, -0.22, 0.34, 1.0, 0.4), prim(BOX, suit, 0.78, 1.45, 0, 0, 0, 0.22, 0.34, 1.0, 0.4),
      prim(BALL, fur, -0.9, 0.88, 0, 0, 0, 0, 0.19, 0.19, 0.19), prim(BALL, fur, 0.9, 0.88, 0, 0, 0, 0, 0.19, 0.19, 0.19),
      prim(RING, gold, 0, 1.98, 0.16, 1.15, 0, 0, 0.4, 0.4, 0.5), prim(BALL, gold, 0, 1.68, 0.4, 0, 0, 0, 0.12, 0.12, 0.07),
      prim(BALL, fur, 0, 2.5, 0.08, 0, 0, 0, 0.44, 0.46, 0.44), prim(BALL, 0xf6dcae, 0, 2.38, 0.42, 0, 0, 0, 0.22, 0.16, 0.18),
      prim(BALL, 0x2a1512, 0, 2.47, 0.58, 0, 0, 0, 0.08, 0.06, 0.06),
      prim(BOX, 0x15131c, -0.18, 2.62, 0.47, 0, 0, 0, 0.27, 0.15, 0.08), prim(BOX, 0x15131c, 0.18, 2.62, 0.47, 0, 0, 0, 0.27, 0.15, 0.08)];
    for (let i = 0; i < 14; i++) { const a = i / 14 * TAU; list.push(prim(CONE, i % 2 ? mane : 0xc9802e, Math.sin(a) * 0.5, 2.48 + Math.cos(a) * 0.5, -0.06, 0, 0, -a, 0.19, 0.55, 0.19)); }
    return list.concat(santaHat(2.88, 0.38, 0.75));
  },
  elf() {
    const skin = 0xffc79b, list = [
      prim(CONE, 0x2c9b45, 0, 0.85, 0, 0, 0, 0, 0.42, 0.95, 0.42), prim(BALL, skin, 0, 1.45, 0, 0, 0, 0, 0.33, 0.33, 0.33),
      prim(CONE, 0xd9263a, 0, 1.98, 0, 0, 0, 0.2, 0.33, 0.8, 0.33), prim(CONE, skin, -0.42, 1.48, 0, 0, 0, 1.4, 0.1, 0.4, 0.07), prim(CONE, skin, 0.42, 1.48, 0, 0, 0, -1.4, 0.1, 0.4, 0.07),
      prim(BALL, 0xffffff, -0.12, 1.52, 0.27, 0, 0, 0, 0.1, 0.12, 0.08), prim(BALL, 0xffffff, 0.12, 1.52, 0.27, 0, 0, 0, 0.1, 0.12, 0.08),
      prim(BALL, 0x111111, -0.12, 1.52, 0.35, 0, 0, 0, 0.04, 0.05, 0.03), prim(BALL, 0x111111, 0.1, 1.54, 0.35, 0, 0, 0, 0.04, 0.05, 0.03),
      prim(BOX, 0xffffff, 0, 1.32, 0.3, 0, 0, 0, 0.24, 0.07, 0.06),
      prim(CYL, 0xd9263a, -0.16, 0.22, 0, 0, 0, 0, 0.08, 0.44, 0.08), prim(CYL, 0xd9263a, 0.16, 0.22, 0, 0, 0, 0, 0.08, 0.44, 0.08)];
    for (const s of [-1, 1]) { // six fingers, fanned out with pride
      list.push(prim(CYL, 0x2c9b45, s * 0.42, 1.08, 0.1, 0, 0, s * 1.1, 0.08, 0.5, 0.08), prim(BALL, skin, s * 0.68, 1.2, 0.12, 0, 0, 0, 0.12, 0.12, 0.07));
      for (let i = 0; i < 6; i++) { const a = (i - 2.5) * 0.38; list.push(prim(CYL, skin, s * 0.68 + Math.sin(a) * 0.2, 1.2 + Math.cos(a) * 0.2, 0.12, 0, 0, -a, 0.028, 0.24, 0.028)); }
    }
    return list;
  },
  snowman: () => [
    prim(CYL, 0x9fd8ff, 0, 0.05, 0, 0, 0, 0, 1.05, 0.08, 1.05), prim(BALL, 0xffffff, 0, 0.7, 0, 0, 0, 0, 0.85, 0.75, 0.85), prim(BALL, 0xf0f6ff, 0, 1.6, 0, 0, 0, 0, 0.62, 0.56, 0.62),
    prim(BALL, 0xffffff, 0.05, 2.3, 0, 0, 0, 0, 0.46, 0.43, 0.46), prim(CONE, 0xff7a1a, 0.08, 2.2, 0.62, Math.PI / 2 + 0.35, 0, 0, 0.1, 0.55, 0.1),
    prim(BALL, 0x2a6fd6, -0.14, 2.42, 0.38, 0, 0, 0, 0.13, 0.13, 0.06), prim(BALL, 0x111111, 0.22, 2.36, 0.4, 0, 0, 0, 0.09, 0.12, 0.06),
    prim(RING, 0xc2263a, 0, 1.98, 0, Math.PI / 2, 0, 0, 0.5, 0.5, 0.9), prim(CYL, 0x1c1a26, 0.05, 2.68, 0, 0, 0, 0.12, 0.6, 0.07, 0.6), prim(CYL, 0x1c1a26, 0.02, 2.98, 0, 0, 0, 0.12, 0.38, 0.6, 0.38),
    prim(CYL, 0x6b4226, -0.85, 1.75, 0, 0, 0, 1.0, 0.04, 0.85, 0.04), prim(CYL, 0x6b4226, 0.85, 1.75, 0, 0, 0, -1.0, 0.04, 0.85, 0.04)],
  reindeer() {
    const pasta = 0xf2c55c, sauce = 0xd13a1e, list = [
      prim(BALL, pasta, 0, 1.25, -0.1, 0, 0, 0, 0.45, 0.45, 0.8), prim(CYL, pasta, 0, 1.75, 0.5, 0.5, 0, 0, 0.2, 0.75, 0.2),
      prim(BALL, pasta, 0, 2.15, 0.8, 0, 0, 0, 0.32, 0.3, 0.42), prim(BALL, 0xff1a1a, 0, 2.12, 1.22, 0, 0, 0, 0.14, 0.14, 0.14),
      prim(BALL, 0xffffff, -0.17, 2.33, 1.02, 0, 0, 0, 0.12, 0.13, 0.1), prim(BALL, 0xffffff, 0.17, 2.33, 1.02, 0, 0, 0, 0.12, 0.13, 0.1),
      prim(BALL, 0x111111, -0.19, 2.33, 1.11, 0, 0, 0, 0.05, 0.05, 0.03), prim(BALL, 0x111111, 0.15, 2.35, 1.11, 0, 0, 0, 0.05, 0.05, 0.03),
      prim(RING, 0xb3202e, 0, 1.6, 0.42, 1.1, 0, 0, 0.3, 0.3, 0.6)];
    for (const [x, z] of [[-0.26, 0.4], [0.26, 0.4], [-0.26, -0.6], [0.26, -0.6]]) list.push(prim(CYL, pasta, x, 0.5, z, 0, 0, 0, 0.1, 1, 0.1), prim(BOX, 0x4a2a1a, x, 0.07, z, 0, 0, 0, 0.24, 0.14, 0.26));
    for (let i = 0; i < 5; i++) list.push(prim(RING, i % 2 ? sauce : 0xe6ad3c, 0, 1.25, -0.6 + i * 0.26, 0, 0, i, 0.44, 0.44, 0.5));
    for (const s of [-1, 1]) list.push(prim(RING, pasta, s * 0.42, 2.75, 0.7, 0, 0, 0, 0.26, 0.34, 0.4), prim(RING, pasta, s * 0.78, 3.0, 0.7, 0, 0, 0, 0.22, 0.26, 0.4), prim(BALL, sauce, s * 0.6, 2.86, 0.72, 0, 0, 0, 0.12, 0.12, 0.12));
    return list;
  },
  santa() {
    const red = 0xb3152a, list = [
      prim(BALL, red, 0, 1.55, 0, 0, 0, 0, 0.95, 0.95, 0.8), prim(CYL, 0x1c1a26, 0, 1.4, 0, 0, 0, 0, 0.98, 0.2, 0.84), prim(BOX, 0xffc21a, 0, 1.4, 0.84, 0, 0, 0, 0.36, 0.3, 0.08),
      prim(CYL, 0xffffff, 0, 0.82, 0, 0, 0, 0, 0.88, 0.2, 0.76), prim(BOX, 0x1c1a26, -0.36, 0.2, 0.1, 0, 0, 0, 0.46, 0.4, 0.75), prim(BOX, 0x1c1a26, 0.36, 0.2, 0.1, 0, 0, 0, 0.46, 0.4, 0.75),
      prim(BALL, 0xffb08a, 0, 2.6, 0.05, 0, 0, 0, 0.48, 0.46, 0.44), prim(CONE, 0xffffff, 0, 2.15, 0.32, Math.PI, 0, 0, 0.5, 0.9, 0.28),
      prim(BALL, 0xffffff, -0.18, 2.72, 0.42, 0, 0, 0, 0.13, 0.13, 0.08), prim(BALL, 0xffffff, 0.2, 2.7, 0.42, 0, 0, 0, 0.16, 0.16, 0.08), prim(BOX, 0x3a0a10, 0, 2.42, 0.46, 0, 0, 0, 0.56, 0.2, 0.08),
      prim(CYL, red, -1.0, 1.9, 0.3, 0.9, 0, 0.5, 0.24, 1.0, 0.24), prim(CYL, red, 1.0, 2.0, 0, 0, 0, -0.6, 0.24, 1.0, 0.24), prim(BALL, 0x7d0f22, 1.05, 2.1, -0.6, 0, 0, 0, 0.75, 0.85, 0.65)];
    for (let i = 0; i < 7; i++) list.push(prim(BOX, 0xfff3c4, -0.24 + i * 0.08, 2.47, 0.51, 0, 0, 0, 0.06, 0.1, 0.04));
    for (let i = 0; i < 6; i++) list.push(prim(BOX, i % 2 ? 0xd42bd0 : 0x35e0ff, 0.6 + rand(1.1), 2.4 + rand(1.1), -0.6 + rand(0.5), 0, i, 0, 0.24, 0.2, 0.24));
    return list.concat(santaHat(2.95, 0.44, 0.8));
  },
  tree() {
    const list = [prim(CYL, 0x6b3d1f, 0, 0.5, 0, 0, 0, 0, 0.5, 1.1, 0.5)];
    for (let i = 0; i < 5; i++) list.push(prim(CONE, i % 2 ? 0x2f9a3f : 0x1f7a35, 0, 1.9 + i * 1.05, 0, 0, i, 0, 2.15 - i * 0.38, 1.9, 2.15 - i * 0.38));
    list.push(prim(BALL, 0xffffff, -0.35, 4.1, 1.05, 0, 0, 0, 0.26, 0.3, 0.16), prim(BALL, 0xffffff, 0.35, 4.1, 1.05, 0, 0, 0, 0.26, 0.3, 0.16), prim(BALL, 0x22120a, -0.33, 4.08, 1.2, 0, 0, 0, 0.1, 0.12, 0.06),
      prim(BALL, 0x22120a, 0.33, 4.08, 1.2, 0, 0, 0, 0.1, 0.12, 0.06), prim(BALL, 0x5e1016, 0, 3.45, 1.35, 0, 0, 0, 0.5, 0.26, 0.16));
    for (let i = 0; i < 5; i++) list.push(prim(CONE, 0xffc93c, Math.sin(i / 5 * TAU) * 0.28, 7.15 + Math.cos(i / 5 * TAU) * 0.28, 0, 0, 0, -i / 5 * TAU, 0.17, 0.5, 0.12));
    return list;
  },
};
PROCEDURAL.naqli = PROCEDURAL.sheru;
const proceduralParts = name => [{ geometry: mergeGeometries(PROCEDURAL[name]()), material: lowPoly, matrix: new THREE.Matrix4() }];

// Scale to the target height, centre on X/Z and drop the feet onto y = 0.
function normalizeParts(parts, spec) {
  const box = new THREE.Box3(), b = new THREE.Box3();
  for (const p of parts) { p.geometry.computeBoundingBox(); box.union(b.copy(p.geometry.boundingBox).applyMatrix4(p.matrix)); }
  const k = spec.height * spec.scale * CONFIG.MODEL_SCALE / Math.max(1e-4, box.max.y - box.min.y);
  const fit = new THREE.Matrix4().makeRotationY(spec.yaw).multiply(new THREE.Matrix4().makeScale(k, k, k))
    .multiply(new THREE.Matrix4().makeTranslation(-(box.min.x + box.max.x) / 2, -box.min.y, -(box.min.z + box.max.z) / 2));
  fit.elements[13] += spec.groundOffset;
  for (const p of parts) p.matrix.premultiply(fit);
  return parts;
}
function partsFromGLTF(gltf) {
  const parts = [];
  gltf.scene.updateMatrixWorld(true);
  gltf.scene.traverse(o => {
    if (!o.isMesh) return;
    const material = o.material;
    if (material.map) { material.emissiveMap = material.map; material.emissive.set(0xffffff); material.emissiveIntensity = 0.42; } // keeps dark textures readable at night
    else if (o.geometry.attributes.color) material.color.multiplyScalar(1.5); // same idea for vertex-coloured models
    parts.push({ geometry: o.geometry, material, matrix: o.matrixWorld.clone() });
  });
  return parts;
}

/* ---- Soft rig: the models have no skeleton, so the vertex shader bends them around the joints listed in CONFIG.MODELS ---- */
const RIG_KIND = { sheru: 0, elf: 0, santa: 0, naqli: 0, guard: 0, reindeer: 1, snowman: 2, tree: 3 };
const BUILTIN_RIGS = { // the low-poly stand-ins have different proportions
  sheru: [0.27, 0.14, 0.52, 0.56, 0.155, 0.02, 0.2], elf: [0.19, 0.1, 0.5, 0.52, 0.1, 0.03, 0.38], snowman: [0.1, 0.05, 0.56, 0.62, 0.17, 0.04, 0.4],
  reindeer: [0.3, 0.15, 0.48, 0.54, 0.3, 0.05, 0.5], santa: [0.2, 0.1, 0.56, 0.58, 0.22, 0.04, 0.34], tree: [0, 0, 0, 0, 0, 0, 0], guard: [0.33, 0.16, 0.66, 0.7, 0.16, 0.02, 0.3] };
BUILTIN_RIGS.naqli = BUILTIN_RIGS.sheru;
const flexTime = { value: 0 };
const newPose = () => ({ a: new THREE.Vector4(0, 0, 0, 0), b: new THREE.Vector4(0, 0, 1, 0) }); // a: phase, stride, arm action, sideways lag. b: twist, bow, liveliness, hip turn
const heroPose = newPose(), treePose = newPose();
const FLEX_GLSL = `
uniform float fTime, fPower, fHeight; uniform vec4 fJoint; uniform vec4 fArm; uniform float fBoth;
#ifdef USE_INSTANCING
attribute vec4 aPoseA, aPoseB;
#else
uniform vec4 aPoseA, aPoseB;
#endif
vec3 flexP, flexN;
void bendX(vec2 at, float a) { float c = cos(a), s = sin(a); mat2 m = mat2(c, s, -s, c); flexP.yz = at + m * (flexP.yz - at); flexN.yz = m * flexN.yz; }
void bendY(float a) { float c = cos(a), s = sin(a); mat2 m = mat2(c, -s, s, c); flexP.xz = m * flexP.xz; flexN.xz = m * flexN.xz; }
void bendZ(vec2 at, float a) { float c = cos(a), s = sin(a); mat2 m = mat2(c, s, -s, c); flexP.xy = at + m * (flexP.xy - at); flexN.xy = m * flexN.xy; }
float below(float edge, float soft, float v) { return 1. - smoothstep(edge - soft, edge + soft, v); }
void flex(vec3 pos, vec3 nor) {
  vec3 o = pos / fHeight; flexP = o; flexN = nor;
  float ph = aPoseA.x, run = aPoseA.y * fPower, act = aPoseA.z, lag = aPoseA.w * fPower, twist = aPoseB.x * fPower, bow = aPoseB.y * fPower, live = aPoseB.z * fPower;
  float hip = fJoint.x, knee = fJoint.y, sh = fJoint.z, neck = fJoint.w, side = o.x > 0. ? 1. : -1.;
  float inner = fArm.x + max(0., sh - o.y) * fArm.w, arm = smoothstep(inner, inner + fArm.y * mix(.45, 1., smoothstep(fArm.z, sh, o.y)), abs(o.x)) * smoothstep(fArm.z - .04, fArm.z + .04, o.y) * (1. - smoothstep(sh, sh + .07, o.y));
#if RIG == 0
  float lr = smoothstep(-.025, .025, o.x) * 2. - 1., s = sin(ph) * lr, c = cos(ph) * lr;
  float up = smoothstep(hip - .04, sh, o.y), lift = fBoth > .5 ? abs(act) : act > 1.001 ? act - 1. : max(0., act * side), elbow = mix(fArm.z, sh, fBoth > .5 ? .74 : .62);
  if (fBoth > 1.5) arm *= side > 0. ? 0. : .3; // Santa: one hand stays on the sack, the other is as big as an elf
  bendX(vec2(knee, 0.), below(knee, .04, o.y) * run * (.12 + 1.05 * max(0., -c)));
  bendX(vec2(hip, 0.), below(hip - .02, .05, o.y) * (1. - arm) * run * s * .68);
  bendX(vec2(elbow, 0.), -arm * below(elbow, .05, o.y) * (.12 * live + run * .8 + lift * .5));
  bendZ(vec2(side * fArm.x, sh), arm * side * (.05 * sin(fTime * 2.1) * live + run * .1 + lift * .35));
  bendX(vec2(sh, 0.), arm * (-s * .75 * run - lift * 1.5));
  flexP.z *= 1. + .035 * live * sin(fTime * 2.4 + ph) * smoothstep(hip, sh, o.y) * (1. - smoothstep(sh, neck, o.y)) * (1. - arm);
  bendX(vec2(neck, 0.), smoothstep(neck - .03, neck + .05, o.y) * (-bow * .55 + sin(ph * 2.) * .07 * run + sin(fTime * 1.7) * .03 * live));
  bendZ(vec2(0., neck), smoothstep(neck - .03, neck + .05, o.y) * (-lag * 1.6 + sin(fTime * 1.1) * .03 * live));
  bendX(vec2(hip, 0.), up * bow);
  bendY(up * (twist + sin(ph) * .22 * run) + (1. - up) * aPoseB.w);
#elif RIG == 1
  float front = smoothstep(-.08, .08, o.z), lr = smoothstep(-.02, .02, o.x) * 2. - 1.;
  float leg = ph + mix(1.5708 * (1. - lr * (front * 2. - 1.)), front * 2.3 + lr * .25, clamp(act, 0., 1.)), at = mix(-.27, .24, front);
  bendX(vec2(knee, at), below(knee, .04, o.y) * run * (front * 2. - 1.) * (.1 + .9 * max(0., -cos(leg))));
  bendX(vec2(hip, at), below(hip - .03, .05, o.y) * run * sin(leg) * .62);
  float head = smoothstep(neck - .08, neck + .08, o.y), horn = smoothstep(.76, .92, o.y);
  bendX(vec2(neck - .05, .1), head * (bow + sin(ph * 2.) * .13 * run + sin(fTime * 2.3) * .05 * live));
  bendZ(vec2(0., neck), head * (-lag * 1.8 + sin(ph) * .12 * run));
  flexP.xy += horn * vec2(sin(fTime * 6. + o.z * 9. + ph), cos(fTime * 7. + o.x * 11.)) * .022 * live;
  flexP.x += sin(ph * 1.3 + o.y * 13. + o.z * 8.) * .013 * live;
  flexP.y += sin(o.z * 5. - ph) * .04 * run * smoothstep(hip - .05, hip + .1, o.y);
#elif RIG == 2
  float head = smoothstep(neck - .05, neck + .05, o.y), wave = sin(ph * 2. - o.y * 7.);
  flexP.xz *= 1. + .075 * wave * live * (1. - head) * smoothstep(.03, .2, o.y); flexP.y *= 1. - .035 * sin(ph * 2.) * live;
  bendZ(vec2(side * fArm.x, sh - .04), arm * side * (.2 + sin(ph * 1.5 + side) * .5 * live + abs(act) * .9));
  bendX(vec2(sh - .04, 0.), -arm * (cos(ph * 1.5) * .35 * live + abs(act) * 1.2));
  bendX(vec2(neck, 0.), head * (-bow * .5 + cos(ph) * .1 * live)); bendZ(vec2(0., neck), head * (sin(ph) * .22 * live - lag * 2.));
  bendX(vec2(.1, 0.), smoothstep(.08, .7, o.y) * bow); flexP.x += sin(ph - o.y * 3.) * .06 * live * o.y;
#else
  float r = length(o.xz);
  flexP.xz += vec2(lag, bow) * o.y * o.y; flexP.y += sin(fTime * 2.2 + o.y * 22. + atan(o.x, o.z) * 3.) * r * r * (.16 * live + act * .7);
  bendY(sin(fTime * .9 - o.y * 3.) * .07 * live * o.y);
#endif
#if RIG < 3
  flexP.x += lag * o.y * o.y;
#endif
  flexP *= fHeight;
}`;
// Naqli Bhai: anything white or grey turns black, colours stay, and a red rim light keeps him readable at night. Hit flashes still show white.
const blackSuit = code => code.replace('#include <common>', `#include <common>
vec3 dye(vec3 c) { float hi = max(c.r, max(c.g, c.b)), lo = min(c.r, min(c.g, c.b)), grey = 1. - smoothstep(.34, .52, (hi - lo) / max(hi, .001));
  return mix(c, vec3(.004, .003, .006) + c * .008, grey * smoothstep(.04, .16, hi) * (1. - smoothstep(1.3, 2.2, hi))); }`)
  .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = dye(diffuseColor.rgb);')
  .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance = dye(totalEmissiveRadiance / .42) * .42 + vec3(1., .05, .09) * pow(1. - abs(dot(normal, normalize(vViewPosition))), 3.) * .6;');
function hookFlex(material, name, rig, height, pose, vertex) {
  material.defines = { ...material.defines, RIG: RIG_KIND[name] };
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, { fTime: flexTime, fPower: { value: CONFIG.FLEX }, fHeight: { value: height }, fJoint: { value: new THREE.Vector4(...rig.slice(0, 4)) }, fArm: { value: new THREE.Vector4(rig[4], rig[5], rig[6], rig[7] || 0) }, fBoth: { value: name === 'santa' ? 2 : name === 'elf' || name === 'guard' ? 1 : 0 } });
    if (pose) Object.assign(shader.uniforms, { aPoseA: { value: pose.a }, aPoseB: { value: pose.b } });
    if (name === 'naqli') shader.fragmentShader = blackSuit(shader.fragmentShader);
    shader.vertexShader = vertex(shader.vertexShader.replace('#include <common>', '#include <common>\n' + FLEX_GLSL));
  };
  material.customProgramCacheKey = () => 'flex' + vertex.name + RIG_KIND[name] + (name === 'naqli');
  return material;
}
const bodyVertex = code => code.replace('#include <beginnormal_vertex>', 'flex(position, normal); vec3 objectNormal = flexN;\n#ifdef USE_TANGENT\nvec3 objectTangent = tangent.xyz;\n#endif').replace('#include <begin_vertex>', 'vec3 transformed = flexP;');
const shadowVertex = code => code.replace('#include <begin_vertex>', 'flex(position, vec3(0., 1., 0.)); vec3 transformed = flexP;');
// Ornaments ride the branch they hang from: same bend, evaluated at the hook.
const ornamentVertex = code => code.replace('uniform vec4 aPoseA, aPoseB;', '').replace('attribute vec4 aPoseA, aPoseB;', 'uniform vec4 aPoseA, aPoseB;')
  .replace('#include <begin_vertex>', 'vec3 hook = instanceMatrix[3].xyz; flex(hook, vec3(0., 1., 0.)); vec3 transformed = position + (flexP - hook) / length(instanceMatrix[0].xyz);');
// Bake the fit into the vertices so the shader works in metres with the feet at zero.
function makeFlexible(name, parts, rig) {
  const spec = CONFIG.MODELS[name], height = spec.height * spec.scale * CONFIG.MODEL_SCALE, pose = name === 'sheru' ? heroPose : name === 'tree' ? treePose : null;
  return parts.map(p => {
    const from = p.geometry, geometry = new THREE.BufferGeometry(), n = from.attributes.position.count, nm = new THREE.Matrix3().getNormalMatrix(p.matrix);
    if (!from.attributes.normal) from.computeVertexNormals();
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { _v.fromBufferAttribute(from.attributes.position, i).applyMatrix4(p.matrix).toArray(pos, i * 3); _v.fromBufferAttribute(from.attributes.normal, i).applyMatrix3(nm).normalize().toArray(nor, i * 3); }
    for (const key of ['uv', 'color']) if (from.attributes[key]) geometry.setAttribute(key, from.attributes[key]);
    geometry.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geometry.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geometry.setIndex(from.index);
    const shadow = pose && hookFlex(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), name, rig, height, pose, shadowVertex);
    return { geometry, material: hookFlex(p.material.clone(), name, rig, height, pose, bodyVertex), shadow, matrix: new THREE.Matrix4() };
  });
}
const heroRoot = new THREE.Group(), treeRoot = new THREE.Group();
scene.add(heroRoot, treeRoot);
let treeMaterials = [];
const enemyMeshes = {};   // type -> [{ mesh, matrix }]
const ENEMY_CAPS = { elf: 64, snowman: 64, reindeer: 64, santa: 4, naqli: 2, gift: 30 };

function setGroupModel(root, parts) {
  for (const child of root.children.filter(c => c.userData.isModel)) root.remove(child);
  for (const p of parts) {
    const mesh = new THREE.Mesh(p.geometry, p.material);
    mesh.matrixAutoUpdate = false; mesh.matrix.copy(p.matrix);
    mesh.castShadow = true; mesh.userData.isModel = true; mesh.customDepthMaterial = p.shadow; mesh.frustumCulled = false;
    root.add(mesh);
  }
}
function setEnemyModel(type, parts) {
  for (const p of enemyMeshes[type] || []) { scene.remove(p.mesh); p.mesh.dispose(); }
  enemyMeshes[type] = parts.map(p => { const cap = ENEMY_CAPS[type], mesh = makePool(p.geometry, p.material, cap), poses = [];
    for (const key of ['aPoseA', 'aPoseB']) { const at = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); at.setUsage(THREE.DynamicDrawUsage); p.geometry.setAttribute(key, at); poses.push(at); }
    scene.add(mesh); return { mesh, matrix: p.matrix, poses };
  });
}
function installModel(name, source, rig) {
  const parts = makeFlexible(name, normalizeParts(source, CONFIG.MODELS[name]), rig);
  if (name === 'sheru') setGroupModel(heroRoot, parts);
  else if (name === 'tree') {
    for (const p of parts) p.material.transparent = true;
    treeMaterials = parts.map(p => p.material);
    setGroupModel(treeRoot, parts);
    findOrnamentSpots();
  } else setEnemyModel(name, parts);
}
// The built-in cast is installed first, so the game is playable at once. Each GLB replaces its stand-in when it arrives.
function loadAssets() {
  for (const name in CONFIG.MODELS) installModel(name, proceduralParts(name), BUILTIN_RIGS[name]);
  buildAllyStandIn(); buildMarcoStandIn(); buildSahurStandIn(); buildTiger();
  if (!CONFIG.USE_GLB_MODELS) { clock.warm = true; return; }
  const loader = new GLTFLoader(), jobs = [];
  jobs.push(loader.loadAsync('./models/' + CONFIG.MARCO.file).then(gltf => {
    for (const k in MARCO_JOINTS) if (!gltf.scene.getObjectByName(k)) throw new Error('bone ' + k);
    gltf.scene.traverse(o => { if (!o.isMesh) return; o.frustumCulled = false; o.castShadow = true; marcoSkin = o.material; marcoSkin.emissiveMap = marcoSkin.map; marcoSkin.emissive.set(0xffffff); marcoSkin.emissiveIntensity = 0.3; });
    installMarco(gltf.scene, k => gltf.scene.getObjectByName(k));
  }).catch(() => console.info(`[models] ${CONFIG.MARCO.file} not available, using the built-in Marco`)));
  jobs.push(loader.loadAsync('./models/' + CONFIG.SAHUR.file).then(gltf => {
    for (const k in SAHUR_JOINTS) if (!gltf.scene.getObjectByName(k)) throw new Error('bone ' + k);
    gltf.scene.traverse(o => { if (!o.isMesh) return; o.frustumCulled = false; o.castShadow = true; const m = sahur.skin = o.material; m.emissiveMap = m.map; m.emissive.set(0xffffff); });
    installFigure(sahur, gltf.scene, k => gltf.scene.getObjectByName(k));
  }).catch(() => console.info(`[models] ${CONFIG.SAHUR.file} not available, using the built-in Sahur`)));
  jobs.push(loader.loadAsync('./models/' + CONFIG.TIGER.file).then(gltf => {
    const gun = tiger.rig.bones.gun, find = k => k === 'gun' ? gun : gltf.scene.getObjectByName(k);
    for (const k in TIGER_JOINTS) if (!find(k)) throw new Error('bone ' + k);
    gltf.scene.traverse(o => { if (!o.isMesh) return; o.frustumCulled = false; o.castShadow = true; const m = tiger.skin = o.material; m.emissiveMap = m.map; m.emissive.set(0xffffff); });
    installFigure(tiger, gltf.scene, find); gltf.scene.add(gun);
  }).catch(() => console.info(`[models] ${CONFIG.TIGER.file} not available, using the built-in Tiger`)));
  jobs.push(loader.loadAsync('./models/' + CONFIG.ALLY.file).then(gltf => {
    for (const k in ALLY_JOINTS) if (!gltf.scene.getObjectByName(k)) throw new Error('bone ' + k);
    gltf.scene.traverse(o => { if (!o.isMesh) return; o.frustumCulled = false; o.castShadow = true; const m = o.material; if (m.map) { m.emissiveMap = m.map; m.emissive.set(0xffffff); m.emissiveIntensity = 0.34; } });
    installAlly(gltf.scene, k => gltf.scene.getObjectByName(k));
  }).catch(() => console.info(`[models] ${CONFIG.ALLY.file} not available, using the built-in Sravanan`)));
  for (const name in CONFIG.MODELS) {
    if (CONFIG.MODELS[name].copyOf) continue;
    jobs.push(loader.loadAsync('./models/' + CONFIG.MODELS[name].file)
      .then(gltf => {
        const parts = partsFromGLTF(gltf);
        if (!parts.length) return;
        for (const target in CONFIG.MODELS) if (target === name || CONFIG.MODELS[target].copyOf === name) installModel(target, parts.map(p => ({ ...p, matrix: p.matrix.clone() })), CONFIG.MODELS[target].rig || BUILTIN_RIGS[target]);
      })
      .catch(() => console.info(`[models] ${CONFIG.MODELS[name].file} not available, using the built-in ${name}`)));
  }
  Promise.all(jobs).then(() => { clock.warm = true; });
}

/* ---- Mukhathala Sravanan has a real skeleton. Joint positions are fractions of his height, and match the bones in sravanan.glb ---- */
const ALLY_JOINTS = {
  hips: [null, 0, 0.56, 0.01], spine: ['hips', 0, 0.65, 0], chest: ['spine', 0, 0.74, 0], neck: ['chest', 0, 0.845, 0.005], head: ['neck', 0, 0.885, 0.015],
  armR: ['chest', -0.1, 0.785, -0.03], foreR: ['armR', -0.13, 0.64, -0.035], handR: ['foreR', -0.15, 0.735, 0.055], mace: ['handR', -0.142, 0.762, 0.088],
  armL: ['chest', 0.105, 0.785, -0.01], foreL: ['armL', 0.15, 0.655, 0.035], handL: ['foreL', 0.13, 0.525, 0.112],
  thighR: ['hips', -0.055, 0.5, 0], shinR: ['thighR', -0.082, 0.28, 0], footR: ['shinR', -0.095, 0.06, -0.03], thighL: ['hips', 0.055, 0.5, 0.01], shinL: ['thighL', 0.085, 0.28, 0.03], footL: ['shinL', 0.1, 0.06, 0.045],
  shawl1: ['foreR', -0.14, 0.68, 0.02], shawl2: ['shawl1', -0.148, 0.56, 0.03], shawl3: ['shawl2', -0.165, 0.42, 0.045],
};
const MACE_REST = new THREE.Vector3(0.437, 0.256, -0.288).normalize(), MACE_HEAD = 0.345; // direction and distance from the grip to the head
const allyRoot = new THREE.Group(), allyBody = new THREE.Group(), allyRest = {}, bones = {};
for (const k in ALLY_JOINTS) allyRest[k] = new THREE.Vector3(...ALLY_JOINTS[k].slice(1));
allyRoot.add(allyBody); allyRoot.visible = false; scene.add(allyRoot);
function installAlly(object, find) { allyBody.clear(); allyBody.add(object); allyBody.scale.setScalar(CONFIG.ALLY.height); for (const k in ALLY_JOINTS) bones[k] = find(k); }
// Bare joints for a low-poly stand-in, plus a helper that hangs primitives on them.
function jointTree(joints, rest) {
  const nodes = {}, root = new THREE.Group();
  for (const k in joints) { const parent = joints[k][0]; nodes[k] = new THREE.Object3D(); nodes[k].position.copy(rest[k]); if (parent) nodes[k].position.sub(rest[parent]); (parent ? nodes[parent] : root).add(nodes[k]); }
  const put = (k, list, material = lowPoly) => { const mesh = new THREE.Mesh(mergeGeometries(list).translate(-rest[k].x, -rest[k].y, -rest[k].z), material); mesh.castShadow = true; mesh.frustumCulled = false; nodes[k].add(mesh); return mesh; };
  return { nodes, root, put };
}
function limb(a, b, r, color) { const d = b.clone().sub(a), e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()), 'YXZ'); return prim(CYL, color, (a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2, e.x, e.y, e.z, r, d.length(), r); }
// Low-poly stand-in on the same skeleton, used until the real model arrives or if it is missing.
function buildAllyStandIn() {
  const { nodes, root, put } = jointTree(ALLY_JOINTS, allyRest), R = allyRest, skin = 0xb97b52, bronze = 0xb08840, red = 0x8c1524;
  put('hips', [prim(CYL, red, 0, 0.5, 0, 0, 0, 0, 0.11, 0.2, 0.09), prim(BALL, 0xffc93c, -0.03, 0.59, 0.09, 0, 0, 0, 0.045, 0.045, 0.02)]); put('spine', [prim(CYL, bronze, 0, 0.68, 0, 0, 0, 0, 0.085, 0.1, 0.07)]);
  put('chest', [prim(BOX, bronze, 0, 0.77, 0, 0, 0, 0, 0.21, 0.14, 0.13), prim(BALL, bronze, 0.11, 0.81, 0, 0, 0, 0, 0.06, 0.035, 0.06)]);
  put('head', [prim(CYL, skin, 0, 0.86, 0.005, 0, 0, 0, 0.032, 0.06, 0.032), prim(BALL, skin, 0, 0.92, 0.02, 0, 0, 0, 0.052, 0.062, 0.056), prim(BALL, 0x15100e, 0, 0.955, 0.005, 0, 0, 0, 0.06, 0.045, 0.062), prim(BOX, 0x15100e, 0, 0.9, 0.075, 0, 0, 0, 0.055, 0.009, 0.01), prim(BOX, 0xe0202a, 0, 0.945, 0.074, 0, 0, 0, 0.006, 0.022, 0.008)]);
  for (const s of ['R', 'L']) { put('arm' + s, [limb(R['arm' + s], R['fore' + s], 0.032, skin)]); put('fore' + s, [limb(R['fore' + s], R['hand' + s], 0.028, bronze)]); put('hand' + s, [prim(BALL, skin, R['hand' + s].x, R['hand' + s].y, R['hand' + s].z + 0.015, 0, 0, 0, 0.028, 0.032, 0.028)]); put('thigh' + s, [limb(R['thigh' + s], R['shin' + s], 0.07, red)]); put('shin' + s, [limb(R['shin' + s], R['foot' + s], 0.036, bronze)]); put('foot' + s, [prim(BOX, 0x4a2c1c, R['foot' + s].x, 0.02, R['foot' + s].z + 0.03, 0, 0, 0, 0.06, 0.04, 0.14)]); }
  const at = t => R.mace.clone().addScaledVector(MACE_REST, t), knob = at(MACE_HEAD), tip = at(MACE_HEAD + 0.1);
  put('mace', [limb(at(-0.07), at(MACE_HEAD), 0.014, bronze), prim(BALL, 0xc79a4a, knob.x, knob.y, knob.z, 0, 0, 0, 0.08, 0.08, 0.08), limb(knob, tip, 0.018, 0xffc93c)]);
  put('shawl1', [limb(R.shawl1, R.shawl2, 0.03, red)]); put('shawl2', [limb(R.shawl2, R.shawl3, 0.036, red)]); put('shawl3', [limb(R.shawl3, new THREE.Vector3(-0.18, 0.29, 0.06), 0.042, red)]);
  installAlly(root, k => nodes[k]);
}

/* ---- Pacha Marco: joints match the bones in marco.glb. He was modelled with his arms straight out ---- */
const MARCO_JOINTS = {
  hips: [null, 0, 0.42, -0.01], spine: ['hips', 0, 0.52, 0], chest: ['spine', 0, 0.62, -0.01], belly: ['spine', 0, 0.49, 0.05], neck: ['chest', 0, 0.81, 0], head: ['neck', 0, 0.87, 0.04],
  armR: ['chest', -0.2, 0.765, -0.07], foreR: ['armR', -0.43, 0.735, -0.075], handR: ['foreR', -0.61, 0.735, -0.08], fingersR: ['handR', -0.755, 0.737, -0.065], tipsR: ['fingersR', -0.811, 0.74, -0.065], armL: ['chest', 0.2, 0.765, -0.07], foreL: ['armL', 0.43, 0.735, -0.075], handL: ['foreL', 0.61, 0.735, -0.08], fingersL: ['handL', 0.755, 0.737, -0.065], tipsL: ['fingersL', 0.811, 0.74, -0.065],
  thighR: ['hips', -0.095, 0.38, -0.03], shinR: ['thighR', -0.082, 0.2, -0.02], footR: ['shinR', -0.09, 0.05, -0.03], thighL: ['hips', 0.095, 0.38, -0.03], shinL: ['thighL', 0.082, 0.2, -0.02], footL: ['shinL', 0.09, 0.05, -0.03],
};
const marcoRoot = new THREE.Group(), marcoBody = new THREE.Group(), marcoRig = { joints: MARCO_JOINTS, rest: {}, bones: {}, q: {}, p: {} }; let marcoSkin = null;
for (const k in MARCO_JOINTS) { marcoRig.rest[k] = new THREE.Vector3(...MARCO_JOINTS[k].slice(1)); marcoRig.q[k] = new THREE.Quaternion(); marcoRig.p[k] = new THREE.Vector3(); }
marcoRoot.add(marcoBody); marcoRoot.visible = false; scene.add(marcoRoot);
function installMarco(object, find) {
  marcoBody.clear(); marcoBody.add(object); marcoBody.scale.setScalar(CONFIG.MARCO.height); for (const k in MARCO_JOINTS) marcoRig.bones[k] = find(k);
  const head = marcoRig.rest.head, hat = new THREE.Mesh(mergeGeometries(santaHat(0.985, 0.05, 0.12, 0.05)).translate(-head.x, -head.y, -head.z), lowPoly); hat.rotation.z = 0.16; hat.castShadow = true; hat.frustumCulled = false; marcoRig.bones.head.add(hat); // two sizes too small
}
function buildMarcoStandIn() {
  const R = marcoRig.rest, { nodes, root, put } = jointTree(MARCO_JOINTS, R), green = 0x7fa53a, jeans = 0x5a2f70;
  put('hips', [prim(CYL, jeans, 0, 0.39, -0.01, 0, 0, 0, 0.17, 0.12, 0.15)]); put('belly', [prim(BALL, green, 0, 0.5, 0.02, 0, 0, 0, 0.19, 0.17, 0.17)]); put('chest', [prim(BALL, green, 0, 0.7, -0.03, 0, 0, 0, 0.22, 0.14, 0.17)]);
  put('head', [prim(BALL, green, 0, 0.89, 0.08, 0, 0, 0, 0.075, 0.08, 0.09), prim(BALL, 0x1d4a24, 0, 0.96, 0.05, 0, 0, 0, 0.07, 0.045, 0.08), prim(BOX, 0x33501a, 0, 0.87, 0.165, 0, 0, 0, 0.09, 0.012, 0.02), prim(BALL, 0xffffff, -0.025, 0.925, 0.155, 0, 0, 0, 0.014, 0.012, 0.01), prim(BALL, 0xffffff, 0.025, 0.925, 0.155, 0, 0, 0, 0.014, 0.012, 0.01)]);
  for (const s of ['R', 'L']) { put('arm' + s, [limb(R['arm' + s], R['fore' + s], 0.07, green)]); put('fore' + s, [limb(R['fore' + s], R['hand' + s], 0.06, green)]); put('hand' + s, [prim(BALL, green, R['hand' + s].x * 1.06, 0.735, -0.08, 0, 0, 0, 0.055, 0.045, 0.06)]); put('fingers' + s, [prim(BOX, green, R['fingers' + s].x * 1.035, 0.737, -0.065, 0, 0, 0, 0.055, 0.035, 0.12)]); put('tips' + s, [prim(BOX, green, R['tips' + s].x * 1.03, 0.74, -0.065, 0, 0, 0, 0.05, 0.032, 0.11)]); put('thigh' + s, [limb(R['thigh' + s], R['shin' + s], 0.075, jeans)]); put('shin' + s, [limb(R['shin' + s], R['foot' + s], 0.055, jeans)]); put('foot' + s, [prim(BOX, green, R['foot' + s].x, 0.025, 0.03, 0, 0, 0, 0.1, 0.05, 0.19)]); }
  installMarco(root, k => nodes[k]);
}

/* ---- Ornaments: spots are found by shooting rays at whatever tree is installed ---- */
const ornaments = [];
let freeSpots = [];
const spots = [];
const ornamentGeo = mergeGeometries([prim(BALL, 0xffffff), prim(CYL, 0xffd98a, 0, 1.1, 0, 0, 0, 0, 0.32, 0.3, 0.32)]);
const ornamentMesh = makePool(ornamentGeo, new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.25, roughness: 0.3, emissive: 0x442211 }), CONFIG.ORNAMENT.max);
hookFlex(ornamentMesh.material, 'tree', BUILTIN_RIGS.tree, CONFIG.MODELS.tree.height * CONFIG.MODELS.tree.scale * CONFIG.MODEL_SCALE, treePose, ornamentVertex);
treeRoot.add(ornamentMesh);
const FACE = { from: 0.56, half: 1.05 }; // the tree's face looks along +Z: everything above this height, this far to each side
function findOrnamentSpots() {
  const ray = new THREE.Raycaster(), from = new THREE.Vector3(), dir = new THREE.Vector3();
  const meshes = treeRoot.children.filter(c => c.userData.isModel), h = CONFIG.MODELS.tree.height, n = CONFIG.ORNAMENT.max;
  treeRoot.position.set(0, 0, 0); treeRoot.rotation.set(0, 0, 0); treeRoot.scale.setScalar(1); treeRoot.updateMatrixWorld(true);
  spots.length = 0;
  for (let i = 0; spots.length < n; i++) {
    const a = i * 2.39996, y = h * (0.2 + 0.64 * (1 - Math.sqrt(1 - (spots.length + 0.5) / n)));
    if (y > h * FACE.from && Math.abs(angleDelta(0, a)) < FACE.half) continue; // never on his face
    from.set(Math.sin(a) * 14, y, Math.cos(a) * 14); dir.set(-from.x, 0, -from.z).normalize();
    ray.set(from, dir);
    const hit = ray.intersectObjects(meshes, false)[0], r = hit ? 14 - hit.distance + 0.12 : (1 - y / h) * h * 0.3;
    spots.push(new THREE.Vector3(Math.sin(a) * r, y, Math.cos(a) * r));
  }
  ornaments.forEach(o => { o.dirty = true; });
}

/* ---- Environment ---- */
const bulbs = [];
let bulbMesh, windowMaterial, groundMaterial, snowMaterial, starSprite;
/* The ground is displacement mapped. A height texture in metres, 0 being where feet stand, moves its vertices and bends its light:
   `base` holds the untouched tiles, snow and drifts, `live` is the same with footprints and craters pressed into it. */
const GROUND_R = 62, STONE = -0.09, PRESS_CAP = 200, presses = [];
const terrain = { live: null, base: null, scene: new THREE.Scene(), eye: new THREE.Camera(), fill: null, stamps: null, fresh: true, next: 0 };
const flatPass = (fragmentShader, uniforms) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms, fragmentShader, depthTest: false, depthWrite: false, transparent: true, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }' })); m.frustumCulled = false; return m; };
function buildTerrain(small) {
  if (!renderer.extensions.has('EXT_color_buffer_float') && !renderer.extensions.has('EXT_color_buffer_half_float')) return; // very old graphics: the ground stays flat
  const size = small ? 1024 : 2048, target = mips => new THREE.WebGLRenderTarget(size, size, { format: THREE.RedFormat, type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: mips, minFilter: mips ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter, magFilter: THREE.LinearFilter });
  terrain.base = target(false); terrain.live = target(true); terrain.live.texture.anisotropy = 4;
  const relief = flatPass(`varying vec2 vUv;
    float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
    float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y); }
    float fbm(vec2 p) { return noise(p) * .55 + noise(p * 2.3 + 7.) * .28 + noise(p * 5.1 + 3.) * .17; }
    void main() {
      vec2 w = (vUv - .5) * vec2(${2 * GROUND_R}., -${2 * GROUND_R}.); float r = length(w);
      // The same rings of tiles as the colour texture: 22 pixels a ring out of 1024, the last 2 of them groove.
      float px = r * 1024. / ${2 * GROUND_R}., ring = ceil(px / 22.), across = fract(px / 22.) * 22., turn = fract(atan(w.y, w.x) / ${TAU}) * ring * 8., along = fract(turn) / .94;
      float edge = min(across - 2., 22. - across) * .12, side = min(along, 1. - along) * r * .8 / ring, tile = ${STONE} - .045 * (1. - smoothstep(0., .1, min(edge, side))) + (hash(vec2(floor(turn), ring)) - .5) * .02;
      if (ring > 12.) tile = ${STONE};
      float bank = fbm(w * .22 + 20.) + .1 * noise(w * 2.1), snow = -.2 + .2 * smoothstep(.44, .54, bank) + .05 * fbm(w * .9); snow = mix(snow, .0, smoothstep(26., 31., r));
      float h = min(max(tile, snow), .035);
      float gate = abs(mod(atan(w.x, w.y) - ${Math.PI / 16} + ${Math.PI / 4}, ${Math.PI / 2}) - ${Math.PI / 4}), clear = smoothstep(6.5, 11., sin(min(gate, 1.5)) * r); // enemies walk in through four gates
      h += ${CONFIG.GROUND.drifts.toFixed(2)} * smoothstep(29.5, 41., r) * clear * (.3 + fbm(w * .16));
      gl_FragColor = vec4(h, 0., 0., 1.);
    }`, {});
  const once = new THREE.Scene(); once.add(relief); renderer.setRenderTarget(terrain.base); renderer.render(once, terrain.eye); renderer.setRenderTarget(null);
  relief.geometry.dispose(); relief.material.dispose();
  terrain.fill = flatPass('uniform sampler2D base; uniform float amount; varying vec2 vUv; void main() { gl_FragColor = vec4(texture2D(base, vUv).x, 0., 0., amount); }', { base: { value: terrain.base.texture }, amount: { value: 1 } });
  terrain.stamps = makePool(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, transparent: true, side: THREE.DoubleSide,
    blending: THREE.CustomBlending, blendEquation: THREE.MinEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, // keeps whichever is lower, so prints never stack up into holes
    vertexShader: `varying vec2 at, spot; void main() { vec4 w = instanceMatrix * vec4(position, 1.); at = position.xz; spot = instanceMatrix[3].xz; gl_Position = vec4(w.x / ${GROUND_R}., -w.z / ${GROUND_R}., 0., 1.); }`,
    fragmentShader: `varying vec2 at, spot; void main() { float a = atan(at.y, at.x), d = length(at) * (1.06 + .05 * sin(a * 5. + spot.x * 3.) + .04 * sin(a * 9. + spot.y * 4.)); if (d > 1.) discard; gl_FragColor = vec4(mix(${STONE}, .1, smoothstep(.62, 1., d)), 0., 0., 1.); }` }), PRESS_CAP);
  terrain.stamps.renderOrder = 1; terrain.scene.add(terrain.fill, terrain.stamps);
}
function press(x, z, yaw, wide, long = wide) { if (CONFIG.GROUND.prints && presses.length < PRESS_CAP * 5) presses.push(x, z, yaw, wide, long); }
// Left and right footprints along whatever path somebody walks. A plough leaves one unbroken track instead.
function tread(who, x, z, y, size, stride, plough = false) {
  const dx = x - (who.trodX ?? 1e9), dz = z - who.trodZ, d = Math.hypot(dx, dz);
  if (d < stride) return;
  who.trodX = x; who.trodZ = z; if (d > 4 || y > 0.3) return;
  const side = plough ? 0 : (who.trodSide = -(who.trodSide || 1)) * size * 0.9 / d; press(x + dz * side, z - dx * side, Math.atan2(dx, dz), size, plough ? size : size * 1.6);
}
function updateTerrain() {
  if (!terrain.live) { presses.length = 0; return; }
  const refill = terrain.fresh || game.real >= terrain.next;
  if (!refill && !presses.length) return;
  terrain.fill.visible = refill;
  if (refill) { terrain.fill.material.uniforms.amount.value = terrain.fresh ? 1 : 0.25 / CONFIG.GROUND.refill * 3; terrain.next = game.real + 0.25; terrain.fresh = false; }
  let n = 0; for (let i = 0; i < presses.length; i += 5) terrain.stamps.setMatrixAt(n++, _m.makeRotationY(presses[i + 2]).scale(_s.set(presses[i + 3], 1, presses[i + 4])).setPosition(presses[i], 0, presses[i + 1]));
  presses.length = 0; flushPool(terrain.stamps, n);
  renderer.autoClear = false; renderer.setRenderTarget(terrain.live); renderer.render(terrain.scene, terrain.eye); renderer.setRenderTarget(null); renderer.autoClear = true;
}
function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
/* L-system trees. Every species is a tiny grammar: each generation rewrites all letters by `rules`, then a turtle walks the final text.
   F/G long and short branch, L leaf, & ^ pitch, + - turn, / roll, ! thinner and shorter, [ ] go out on a side branch and come back. */
const SPECIES = {
  oak: { axiom: 'A', generations: 5, end: 'F', angle: 27, roll: 40, width: 0.12, thin: 0.68, short: 0.84, bark: 0x9a7f92, snow: 0.8,
    rules: { A: ['F![&A]///[&A]///[&A]', 'F![&A]////[^A]', 'F![&A]//[-A]///[&&A]'] } },
  pine: { axiom: 'FA', generations: 9, end: 'L', angle: 38, roll: 61, width: 0.13, thin: 0.86, short: 0.86, bark: 0x6b4a38, snow: 0.45, leaf: 0x3fa35e, leafSize: [0.42, 0.95],
    rules: { A: ['G[&&B]/[&&B]/[&&B]/[&&B]/[&&B]/[&&B]//!A'], B: ['G[+L][-L]G[+L][-L]L', 'G[+L][-L]GL'] } },
  money: { axiom: 'A', generations: 4, end: 'F[&L][^L]//[&L]//[-L]', angle: 30, roll: 40, width: 0.14, thin: 0.7, short: 0.8, bark: 0x9a6a3c, snow: 0, leaf: 0x8dffa8, leafSize: [0.42, 0.85], note: true,
    rules: { A: ['F![&A]///[&A]///[&A]', 'F![&A]//[^A]////[&A]', 'F![&A]///[+A]///[-A]'] } },
};
const grove = { grown: 0, uniforms: { grown: { value: 0 }, wind: { value: 0 } } };
function growText(spec, random) {
  let text = spec.axiom;
  for (let g = 0; g < spec.generations; g++) text = text.replace(/[A-E]/g, k => { const list = spec.rules[k]; return list[random() * list.length | 0]; });
  return text.replace(/[A-E]/g, spec.end);
}
function growTree(spec, random) {
  const position = [], normal = [], color = [], root = [], born = [], index = [], bark = new THREE.Color(spec.bark), leaf = new THREE.Color(spec.leaf ?? 0), stack = [], rad = Math.PI / 180;
  let t = { p: new THREE.Vector3(), q: new THREE.Quaternion(), w: spec.width, l: 1, age: 0 }, oldest = 0, tall = 0, wide = 0;
  const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1), n = new THREE.Vector3(), v = new THREE.Vector3(), turn = new THREE.Quaternion();
  const vertex = (at, dir, tint, from, age) => { position.push(at.x, at.y, at.z); normal.push(dir.x, dir.y, dir.z); color.push(tint.r, tint.g, tint.b); root.push(from.x, from.y, from.z); born.push(age); tall = Math.max(tall, at.y); wide = Math.max(wide, Math.hypot(at.x, at.z)); return position.length / 3 - 1; };
  const rotate = (axis, degrees) => t.q.multiply(turn.setFromAxisAngle(axis, degrees * rad * (0.85 + random() * 0.3)));
  const branch = length => {
    const from = t.p.clone(), end = from.clone().addScaledVector(v.copy(Y).applyQuaternion(t.q), length * t.l), sides = t.w > spec.width * 0.45 ? 5 : 3, first = position.length / 3;
    for (let i = 0; i < sides; i++) { const a = i / sides * TAU; n.set(Math.sin(a), 0, Math.cos(a)).applyQuaternion(t.q); vertex(v.copy(from).addScaledVector(n, t.w), n, bark, from, t.age); vertex(v.copy(end).addScaledVector(n, t.w * spec.thin), n, bark, from, t.age); }
    for (let i = 0; i < sides; i++) { const a = first + i * 2, b = first + (i + 1) % sides * 2; index.push(a, b, a + 1, b, b + 1, a + 1); }
    t.p.copy(end); t.age++; oldest = Math.max(oldest, t.age);
  };
  const blade = () => { // a bent diamond of pine needles, or a banknote
    const [w, l] = spec.leafSize, from = t.p.clone(), tint = leaf.clone().multiplyScalar((spec.note ? 1.6 : 0.75) + random() * 0.5), at = (x, y, z) => v.set(x, y, z).multiplyScalar(Math.max(0.35, t.l)).applyQuaternion(t.q).add(from); n.copy(Z).applyQuaternion(t.q); if (n.y < 0) n.negate();
    const corners = spec.note ? [[-w / 2, 0, 0], [w / 2, 0, 0], [-w / 2, l, -0.12], [w / 2, l, -0.12]] : [[0, 0, 0], [w / 2, l * 0.45, 0.04], [-w / 2, l * 0.45, 0.04], [0, l, -0.08]];
    const [a, b, d, e] = corners.map((k, i) => vertex(at(...k), n, spec.note && i > 1 ? tint.clone().multiplyScalar(0.6) : tint, from, t.age)); index.push(a, b, d, b, e, d); oldest = Math.max(oldest, t.age + 1);
  };
  for (const letter of growText(spec, random)) {
    if (letter === 'F') branch(1); else if (letter === 'G') branch(0.5); else if (letter === 'L') blade();
    else if (letter === '&') rotate(X, spec.angle); else if (letter === '^') rotate(X, -spec.angle); else if (letter === '+') rotate(Z, spec.angle); else if (letter === '-') rotate(Z, -spec.angle); else if (letter === '/') rotate(Y, spec.roll);
    else if (letter === '!') { t.w *= spec.thin; t.l *= spec.short; }
    else if (letter === '[') stack.push({ p: t.p.clone(), q: t.q.clone(), w: t.w, l: t.l, age: t.age }); else if (letter === ']') t = stack.pop();
  }
  const g = new THREE.BufferGeometry(); // one metre tall, so a tree is simply scaled to its height
  for (const [name, list, size, k] of [['position', position, 3, 1 / tall], ['normal', normal, 3, 1], ['color', color, 3, 1], ['root', root, 3, 1 / tall], ['born', born, 1, 1 / oldest]]) g.setAttribute(name, new THREE.Float32BufferAttribute(list.map(x => x * k), size));
  g.setIndex(index); g.userData.steps = oldest; g.userData.wide = wide / tall; return g;
}
function buildGrove() {
  let seed = 20; const random = () => { seed = seed + 0x6d2b79f5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; // the same forest every time
  const spots = { oak: [], pine: [], money: [] }, total = CONFIG.GROVE.trees, lane = a => { const d = Math.abs(((a - Math.PI / 16) % (Math.PI / 2) + Math.PI / 2 + Math.PI / 4) % (Math.PI / 2) - Math.PI / 4); return Math.sin(d); };
  for (let i = 0; i < Math.min(8, total); i++) { const a = Math.PI / 16 + (i >> 1) * Math.PI / 2, side = i % 2 ? 7.5 : -7.5; spots.money.push([Math.sin(a) * 42.6 + Math.cos(a) * side, Math.cos(a) * 42.6 - Math.sin(a) * side, 8.2 + random() * 1.6]); } // a pair at every gate
  for (let i = 8; i < total; i++) { const a = (i + random() * 0.6) / (total - 8) * TAU, out = 56 + random() * 5; if (lane(a) * out > 9) spots[i % 5 < 2 ? 'oak' : 'pine'].push([Math.sin(a) * out, Math.cos(a) * out, 17 + random() * 7]); } // the tall ones look over the roofs, never so wide that twigs come out of a shop front
  for (const name in SPECIES) for (let kind = 0; kind < 2; kind++) {
    const list = spots[name].filter((_, i) => i % 2 === kind); if (!list.length) continue;
    const spec = SPECIES[name], geometry = growTree(spec, random), material = new THREE.MeshLambertMaterial({ vertexColors: true, side: spec.leaf ? THREE.DoubleSide : THREE.FrontSide });
    material.onBeforeCompile = shader => { // branches come out of their parent one after another; snow settles on whatever faces up
      Object.assign(shader.uniforms, grove.uniforms);
      shader.vertexShader = 'attribute vec3 root; attribute float born; uniform float grown, wind;\n' + shader.vertexShader
        .replace('#include <color_vertex>', `#include <color_vertex>
 vColor.rgb = mix(vColor.rgb, vec3(.86, .91, 1.), smoothstep(.35, .85, normal.y) * ${spec.snow.toFixed(2)});`)
        .replace('#include <begin_vertex>', `float open = clamp((grown * ${(1 + 1.5 / geometry.userData.steps).toFixed(4)} - born) * ${(geometry.userData.steps / 1.5).toFixed(3)}, 0., 1.); vec3 transformed = mix(root, position, open * open * (3. - 2. * open));
          float sway = (sin(wind + instanceMatrix[3].x) + .4 * sin(wind * 2.7 + position.x * 9.)) * position.y * position.y * .022; transformed.xz += vec2(sway, sway * .5);`);
    };
    material.customProgramCacheKey = () => 'grove' + geometry.userData.steps + name;
    const mesh = new THREE.InstancedMesh(geometry, material, list.length); mesh.frustumCulled = false;
    list.forEach(([x, z, height], i) => mesh.setMatrixAt(i, _m.makeRotationY(random() * TAU).scale(_s.setScalar(spec.note ? height : Math.min(height, (Math.hypot(x, z) - 45.5) / geometry.userData.wide))).setPosition(x, 0, z))); scene.add(mesh);
  }
}
// Fully grown on the title screen; in a game they start as saplings and are done by the time of the final boss.
const groveTarget = () => game.state === 'title' ? 1 : Math.min(1, CONFIG.GROVE.sapling + (1 - CONFIG.GROVE.sapling) * (wave.n - 1 + (wave.phase === 'shop' ? 1 : 0)) / 5);
function buildEnvironment() {
  const groundTex = canvasTexture(1024, 1024, (g, w) => {
    g.fillStyle = '#d5def5'; g.fillRect(0, 0, w, w);
    const c = w / 2;
    for (let r = 12; r > 0; r--) for (let i = 0; i < r * 8; i++) {
      const a = i / (r * 8) * TAU, a2 = (i + 0.94) / (r * 8) * TAU, R = r * 22, R0 = R - 20;
      g.fillStyle = (i + r) % 2 ? '#aebbe0' : (r % 4 === 0 ? '#e0a0a8' : '#c3cdec');
      g.beginPath(); g.arc(c, c, R, a, a2); g.arc(c, c, R0, a2, a, true); g.fill();
    }
  });
  const small = matchMedia('(pointer: coarse)').matches; buildTerrain(small);
  groundMaterial = new THREE.MeshStandardMaterial({ map: groundTex, roughness: 0.9 });
  if (terrain.live) {
    Object.assign(groundMaterial, { displacementMap: terrain.live.texture, displacementScale: CONFIG.GROUND.relief });
    groundMaterial.onBeforeCompile = shader => { // snow lies wherever the ground is higher than the stone, and slopes catch the light a bit more than they really would
      const step = 1.5 / terrain.live.width;
      shader.fragmentShader = 'uniform sampler2D displacementMap;\n' + shader.fragmentShader
        .replace('#include <map_fragment>', `#include <map_fragment>
          float high = texture2D(displacementMap, vMapUv).x;
          diffuseColor.rgb = mix(diffuseColor.rgb * mix(.5, 1., smoothstep(-.13, -.09, high)), diffuse * vec3(.94, .97, 1.03) * mix(.75, 1., smoothstep(-.07, .0, high)), smoothstep(-.08, -.055, high));`)
        .replace('#include <normal_fragment_maps>', `vec2 e = vec2(${step.toFixed(6)}, 0.);
          vec2 slope = vec2(texture2D(displacementMap, vMapUv + e.xy).x - texture2D(displacementMap, vMapUv - e.xy).x, texture2D(displacementMap, vMapUv + e.yx).x - texture2D(displacementMap, vMapUv - e.yx).x) * ${(1.8 * CONFIG.GROUND.relief / (2 * step * 2 * GROUND_R)).toFixed(4)};
          normal = normalize((viewMatrix * vec4(-slope.x, 1., slope.y, 0.)).xyz);`);
    };
  }
  const ground = new THREE.Mesh(new THREE.RingGeometry(0, GROUND_R, small ? 160 : 320, small ? 90 : 180), groundMaterial);
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);

  const names = ['404 TOYS', 'SLOP & SHOP', 'GULAB JAMUN PRO', 'SIX FINGER GLOVES', 'BHAI BURGER', 'CHAIN REACTION', 'UNCANNY VALET', 'REFUND? NO.', 'SNOW BIG DEAL', 'EMI FOR ELVES', 'GPU SWEETS', 'FAKE ROLEX REAL'];
  const signTex = canvasTexture(512, 768, (g) => {
    g.textAlign = 'center'; g.textBaseline = 'middle';
    names.forEach((n, i) => {
      g.fillStyle = ['#d9263a', '#1d6b3a', '#6b2a8c', '#b8560a'][i % 4]; g.fillRect(0, i * 64, 512, 64);
      g.fillStyle = '#ffd54a'; g.font = '38px Bungee, "Arial Black", Impact, sans-serif'; g.fillText(n, 256, i * 64 + 35, 480);
    });
  });
  const solid = [], glow = [], signs = [], walls = [0xc65b4a, 0x4a7fb5, 0xd9a441, 0x7a5bb0, 0x4f9e77, 0xcf6f92];
  let shop = 0;
  for (let i = 0; i < 16; i++) {
    const a = (i + 0.5) / 16 * TAU, base = new THREE.Matrix4().makeRotationY(a + Math.PI).setPosition(Math.sin(a) * 45, 0, Math.cos(a) * 45);
    const add = (list, g) => list.push(g.applyMatrix4(base));
    if (i % 4 === 0) { // gate where enemies walk in
      for (const s of [-1, 1]) for (let k = 0; k < 7; k++) add(solid, prim(CYL, k % 2 ? 0xffffff : 0xd9263a, s * 5, 0.6 + k * 1.1, 4, 0, 0, 0, 0.5, 1.1, 0.5));
      add(solid, prim(BOX, 0xd9263a, 0, 8.4, 4, 0, 0, 0, 12.5, 1.5, 1)); add(solid, prim(BOX, 0xffffff, 0, 9.3, 4, 0, 0, 0, 13, 0.4, 1.4));
      continue;
    }
    const h = rand(7.5, 12), wall = walls[shop % walls.length];
    add(solid, prim(BOX, wall, 0, h / 2, -3, 0, 0, 0, 15.5, h, 8)); add(solid, prim(BOX, 0xf4f8ff, 0, h + 0.35, -3, 0, 0, 0, 16.4, 0.9, 8.8));
    add(solid, prim(BOX, 0x3a2340, 0, 1.9, 1.05, 0, 0, 0, 2.4, 3.8, 0.2));
    for (let k = 0; k < 8; k++) add(solid, prim(BOX, k % 2 ? 0xffffff : 0xd9263a, -6.6 + k * 1.89, 4.5, 2, 0.45, 0, 0, 1.89, 0.15, 2.1));
    for (const x of [-4.6, 4.6]) add(glow, prim(BOX, 0xffc56b, x, 2.1, 1.05, 0, 0, 0, 4.6, 2.6, 0.15));
    for (let x = -5.4; x < 6; x += 3.6) if (h > 8.6) add(glow, prim(BOX, pick([0xffd98a, 0xff9f5a, 0x9fd8ff]), x, h - 1.3, 1.05, 0, 0, 0, 1.5, 1.4, 0.12));
    const sign = new THREE.PlaneGeometry(11, 1.4), uv = sign.attributes.uv;
    for (let k = 0; k < 4; k++) uv.setY(k, 1 - (shop + 1 - uv.getY(k)) / 12);
    signs.push(sign.translate(0, 6.2, 1.2).applyMatrix4(base)); shop++;
  }
  for (let i = 0; i < 26; i++) { // snow heaps, candy canes and gift piles round the edge
    const a = rand(TAU), r = rand(31, 37), x = Math.sin(a) * r, z = Math.cos(a) * r, k = i % 3;
    if (Math.abs(Math.sin((a / TAU * 16 - 0.5) * Math.PI / 4)) < 0.45) continue; // keep the gates clear
    if (k === 0) solid.push(prim(BALL, 0xf4f8ff, x, 0, z, 0, a, 0, rand(1.5, 3), rand(0.8, 1.6), rand(1.5, 2.6)));
    else if (k === 1) for (let j = 0; j < 6; j++) solid.push(prim(CYL, j % 2 ? 0xffffff : 0xd9263a, x, 0.35 + j * 0.65, z, 0, 0, 0, 0.24, 0.65, 0.24));
    else for (let j = 0; j < 3; j++) solid.push(prim(BOX, pick([0xd9263a, 0x2c9b45, 0xffc93c, 0x7a5bb0]), x + rand(-1, 1), 0.6, z + rand(-1, 1), 0, rand(3), 0, 1.2, 1.2, 1.2));
  }
  scene.add(new THREE.Mesh(mergeGeometries(solid), lowPoly));
  windowMaterial = new THREE.MeshBasicMaterial({ vertexColors: true });
  scene.add(new THREE.Mesh(mergeGeometries(glow), windowMaterial));
  const signMaterial = new THREE.MeshBasicMaterial({ map: signTex });
  scene.add(new THREE.Mesh(mergeGeometries(signs), signMaterial));

  const poles = [];
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * TAU, b = (i + 1) / 12 * TAU, R = 40;
    poles.push(prim(CYL, 0x4a3a66, Math.sin(a) * R, 3.6, Math.cos(a) * R, 0, 0, 0, 0.12, 7.2, 0.12));
    for (let k = 0; k < 15; k++) { const t = k / 15; bulbs.push([Math.sin(a) * R * (1 - t) + Math.sin(b) * R * t, 7 - Math.sin(t * Math.PI) * 1.7, Math.cos(a) * R * (1 - t) + Math.cos(b) * R * t]); }
  }
  scene.add(new THREE.Mesh(mergeGeometries(poles), lowPoly));
  bulbMesh = makePool(new THREE.SphereGeometry(0.24, 7, 6), new THREE.MeshBasicMaterial(), bulbs.length);
  bulbs.forEach((b, i) => bulbMesh.setMatrixAt(i, _m.makeTranslation(b[0], b[1], b[2])));
  bulbMesh.count = bulbs.length; scene.add(bulbMesh);

  const starPos = new Float32Array(700 * 3);
  for (let i = 0; i < 700; i++) { _v.set(rand(-1, 1), rand(0.05, 1), rand(-1, 1)).normalize().multiplyScalar(200).toArray(starPos, i * 3); }
  const starGeo = new THREE.BufferGeometry(); starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  scene.add(new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xfff3d6, size: 1.8, sizeAttenuation: false, fog: false })));
  const moon = new THREE.Mesh(new THREE.CircleGeometry(13, 32), new THREE.MeshBasicMaterial({ color: 0xffe9b8, fog: false }));
  moon.position.set(75, 80, 140); moon.lookAt(0, 0, 0); scene.add(moon);

  const glowTex = canvasTexture(64, 64, g => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,220,120,1)'); r.addColorStop(1, 'rgba(255,180,40,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
  starSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
  starSprite.position.y = CONFIG.MODELS.tree.height * 0.94; treeRoot.add(starSprite);

  // Snow lives entirely in the vertex shader: zero CPU cost per flake.
  const n = CONFIG.FX.snow, flakes = new Float32Array(n * 3);
  for (let i = 0; i < n * 3; i++) flakes[i] = Math.random();
  const snowGeo = new THREE.BufferGeometry(); snowGeo.setAttribute('position', new THREE.BufferAttribute(flakes, 3));
  snowMaterial = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, center: { value: new THREE.Vector3() }, px: { value: 1 } },
    vertexShader: `uniform float t, px; uniform vec3 center; void main() { vec3 b = vec3(60., 26., 60.);
      vec3 p = position * b; p.y -= t * (2. + position.x * 2.); p.x += sin(t * .7 + position.z * 40.) * 1.2; p.z += t * .8;
      p = mod(p - center + b * .5, b) - b * .5 + center; p.y = mod(p.y, 26.);
      vec4 mv = viewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv; gl_PointSize = px * (30. + position.y * 50.) / max(1., -mv.z); }`,
    fragmentShader: `void main() { float d = length(gl_PointCoord - .5); gl_FragColor = vec4(1., 1., 1., smoothstep(.5, .15, d) * .8); }`,
  });
  const snow = new THREE.Points(snowGeo, snowMaterial); snow.frustumCulled = false; scene.add(snow);
  buildGrove();
}

/* ============================================================ INPUT */
const input = { keys: new Set(), mx: 0, my: -0.1, hover: false, lastMouse: -99, locked: false, touch: false, sx: 0, sy: 0 };
const ease = key => input.touch ? CONFIG.TOUCH[key] : 1; // touch-only difficulty
const isTouch = matchMedia('(pointer: coarse)').matches && navigator.maxTouchPoints > 0;
const steer = { x: 0, y: 0 };
function readMove() {
  const k = input.keys;
  steer.x = (k.has('KeyD') || k.has('ArrowRight') ? 1 : 0) - (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0) + input.sx;
  steer.y = (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0) - (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0) + input.sy;
  const l = Math.hypot(steer.x, steer.y); if (l > 1) { steer.x /= l; steer.y /= l; }
}
function bindInput() {
  addEventListener('keydown', e => {
    if (!$('buy').hidden) { if (e.code === 'Escape') { e.preventDefault(); closeBuy(); } return; }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code) && game.state === 'play') e.preventDefault();
    if (e.repeat) return;
    if (e.code === 'KeyM') return toggleMute();
    if (game.state === 'title') { if (e.code === 'Enter' && document.activeElement !== $('start')) startGame(); return; }
    if (game.state === 'over') { if (e.code === 'KeyR') startGame(); return; }
    if (e.code === 'KeyP' || e.code === 'Escape') return setPaused(!game.paused);
    if (game.paused) return;
    input.keys.add(e.code);
    if (cut.on && e.code === 'Enter') endCutscene();
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'Space') dash();
    else if (e.code === 'KeyQ') gangsterEntry();
    else if (e.code === 'KeyG') goGiant();
    else if (e.code === 'KeyF') callSravanan();
    else if (e.code === 'KeyB') { e.preventDefault(); openBuy(); }
    else if (e.code === 'KeyL') { if (input.locked) document.exitPointerLock(); else renderer.domElement.requestPointerLock(); }
    else if (e.code.startsWith('Digit')) choosePower(+e.code.slice(5) - 1);
  });
  addEventListener('pointerdown', e => { if (cut.on && (cut.boss || cut.foe || cut.kind === 'ally' || cut.kind === 'finale') && !game.paused && cut.t > 0.8 && !e.target.closest('button')) endCutscene(); });
  addEventListener('keyup', e => input.keys.delete(e.code));
  addEventListener('blur', () => { input.keys.clear(); if (game.state === 'play' && $('buy').hidden) setPaused(true); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && game.state === 'play' && $('buy').hidden) setPaused(true); });
  document.addEventListener('mouseleave', () => { input.hover = false; });
  document.addEventListener('pointerlockchange', () => { input.locked = document.pointerLockElement === renderer.domElement; });
  addEventListener('mousemove', e => {
    if (input.locked) { if (!game.paused) cam.yaw -= e.movementX * CONFIG.CAMERA.mouseLook; return; }
    input.mx = e.clientX / innerWidth * 2 - 1; input.my = 1 - e.clientY / innerHeight * 2; input.hover = true; input.lastMouse = game.time;
  });
  // Buttons keep keyboard focus after a click, and Space would press them again mid-fight.
  $('hud').addEventListener('click', () => document.activeElement.blur());
  $('start').onclick = $('again').onclick = startGame;
  $('rule').onclick = keepRuling;
  $('resume').onclick = () => setPaused(false);
  $('mute').onclick = toggleMute;
  $('ultSlot').onclick = gangsterEntry; $('giantSlot').onclick = goGiant; $('allySlot').onclick = callSravanan; $('buySlot').onclick = openBuy;
  addEventListener('resize', resize);
  if (isTouch) {
    input.touch = true; document.body.classList.add('touch');
    // The stick appears wherever the left thumb lands and follows it, so there is nothing to look for.
    const area = $('stickArea'), stick = $('stick'), nub = $('nub'), R = 58; let cx = 0, cy = 0;
    const move = e => {
      let x = e.clientX - cx, y = e.clientY - cy; const l = Math.hypot(x, y);
      if (l > R) { cx += x * (1 - R / l); cy += y * (1 - R / l); x *= R / l; y *= R / l; }
      const push = Math.hypot(x, y) / R, k = push < 0.12 ? 0 : Math.min(1, push * 1.5) / push / R; // full speed at two thirds
      input.sx = x * k; input.sy = -y * k; stick.style.left = cx - 65 + 'px'; stick.style.top = cy - 65 + 'px'; nub.style.transform = `translate(${x * 0.7}px, ${y * 0.7}px)`;
    };
    const end = () => { input.sx = input.sy = 0; nub.style.transform = ''; stick.removeAttribute('style'); };
    area.addEventListener('pointerdown', e => { area.setPointerCapture(e.pointerId); cx = e.clientX; cy = e.clientY; stick.style.bottom = 'auto'; move(e); });
    area.addEventListener('pointermove', e => { if (area.hasPointerCapture(e.pointerId)) move(e); });
    area.addEventListener('pointerup', end); area.addEventListener('pointercancel', end);
    $('tPause').onclick = () => setPaused(true); $('skip').textContent = 'Tap to skip';
    $('tDash').addEventListener('pointerdown', dash); $('tUlt').addEventListener('pointerdown', gangsterEntry); $('tGiant').addEventListener('pointerdown', goGiant); $('tAlly').addEventListener('pointerdown', callSravanan); $('tBuy').onclick = openBuy;
  }
}

/* ============================================================ AUDIO */
const audio = { ctx: null, out: null, music: null, noise: null, clips: {}, muted: false, next: 0, step: 0, last: {} };
function initAudio() {
  if (audio.ctx) { audio.ctx.resume(); return; }
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return;
  const c = audio.ctx = new Ctx();
  const squash = c.createDynamicsCompressor(); squash.connect(c.destination);
  audio.out = c.createGain(); audio.out.gain.value = audio.muted ? 0 : 0.55; audio.out.connect(squash);
  audio.music = c.createGain(); audio.music.gain.value = 0.42; audio.music.connect(audio.out);
  audio.noise = c.createBuffer(1, c.sampleRate, c.sampleRate);
  const d = audio.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  for (const name in CONFIG.CLIPS) loadClip(name);
}
/* ---- Song clips: Gangster Entry, giant mode and the bosses ---- */
async function loadClip(name) {
  const c = audio.ctx, { file, volume, from, length, loopFrom, loopTo } = CONFIG.CLIPS[name];
  try {
    const res = await fetch('./sounds/' + file);
    if (!res.ok) throw new Error(String(res.status));
    let buffer = await c.decodeAudioData(await res.arrayBuffer());
    if (length) { // keep only the part that is used, so a long song does not sit in memory
      const rate = buffer.sampleRate, at = Math.min(buffer.length - 1, Math.round(from * rate)), size = Math.min(buffer.length - at, Math.round(length * rate)), part = c.createBuffer(buffer.numberOfChannels, size, rate);
      for (let ch = 0; ch < buffer.numberOfChannels; ch++) part.copyToChannel(buffer.getChannelData(ch).subarray(at, at + size), ch);
      buffer = part;
    }
    const d = buffer.getChannelData(0);
    let sum = 0, n = 0, first = -1;
    for (let i = 0; i < d.length; i += 8) { sum += d[i] * d[i]; n++; if (first < 0 && Math.abs(d[i]) > 0.015) first = i; }
    // Even out loudness between files, and skip silence at the start so the clip lands on the action.
    audio.clips[name] = { buffer, gain: null, source: null, level: volume * clamp(0.3 / Math.sqrt(sum / n || 1), 0.3, 2.5), start: length ? 0 : Math.max(0, first / buffer.sampleRate - 0.02), loopFrom, loopTo };
  } catch { console.info(`[sounds] ${file} not available, using the built-in sound`); }
}
function playClip(name, loop) {
  const clip = audio.clips[name], t = audio.ctx.currentTime;
  stopClip(name, 0.03);
  const source = clip.source = audio.ctx.createBufferSource();
  source.buffer = clip.buffer; source.loop = loop; source.loopStart = clip.loopFrom ?? clip.start; source.loopEnd = clip.loopTo ?? clip.buffer.duration;
  source.onended = () => { if (clip.source === source) clip.source = null; };
  clip.gain = audio.ctx.createGain(); clip.gain.gain.setValueAtTime(loop ? 0 : clip.level, t); clip.gain.connect(audio.out);
  source.connect(clip.gain); source.start(t, clip.start);
}
function stopClip(name, fade = 0.5) {
  const clip = audio.clips[name];
  if (!clip?.source) return;
  const t = audio.ctx.currentTime;
  clip.gain.gain.cancelScheduledValues(t); clip.gain.gain.setTargetAtTime(0, t, fade / 4); clip.source.stop(t + fade); clip.source = null;
}
// Decides every frame which song should be heard. A boss owns his entrance and his victory. Otherwise the latest power-up plays,
// then the song underneath comes back: Sravanan or Gangster Entry, then giant mode, then the boss theme, then the jingle.
function updateClips() {
  if (!audio.ctx) return;
  const { entry, giant: big, santa, naqli, marco, sahur: tung, hukum, sravanan } = audio.clips, live = game.state === 'play' && game.dying <= 0, hush = wave.rising > 0 || cut.on && cut.kind === 'sahur' && cut.t < BIRTH.tung; // dead silence around Santa's body
  const want = { giant: live && giant.on, santa: live && wave.boss?.type === 'santa', naqli: live && wave.boss?.type === 'naqli', marco: live && wave.boss?.type === 'marco', sahur: live && wave.boss?.type === 'sahur' && !hush, hukum: cut.on && cut.kind === 'finale' };
  for (const name in want) { const clip = audio.clips[name]; if (!clip) continue; if (want[name] && !clip.source) playClip(name, true); else if (!want[name]) stopClip(name); }
  if (!live) { stopClip('entry', 0.8); stopClip('sravanan', 0.8); }
  const t = audio.ctx.currentTime, fadeTo = (param, value) => param.setTargetAtTime(value, t, 0.09);
  const boss = [santa, naqli, marco, tung].find(clip => clip?.source), power = sravanan?.source ? sravanan : entry?.source ? entry : big?.source ? big : null;
  const top = hukum?.source ? hukum : cut.on && (cut.boss || cut.kind === 'outbid') ? boss || power : power || boss;
  for (const clip of [big, santa, naqli, marco, tung, hukum]) if (clip?.source) fadeTo(clip.gain.gain, clip === top ? clip.level : 0);
  fadeTo(audio.music.gain, top || hush || (cut.on && cut.kind === 'ally') ? 0 : 0.42);
}
// Freezes every sound in place while the game is paused, so songs carry on where they stopped.
function holdAudio(on) { if (audio.ctx) { if (on) audio.ctx.suspend(); else audio.ctx.resume(); } }
function tone(freq, at, dur, type, vol, to, bus = audio.out) {
  const o = audio.ctx.createOscillator(), g = audio.ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, at); if (to) o.frequency.exponentialRampToValueAtTime(to, at + dur);
  g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(0.0008, at + dur);
  o.connect(g).connect(bus); o.start(at); o.stop(at + dur + 0.02);
}
function hiss(at, dur, vol, freq, type = 'bandpass', bus = audio.out) {
  const s = audio.ctx.createBufferSource(), f = audio.ctx.createBiquadFilter(), g = audio.ctx.createGain();
  s.buffer = audio.noise; f.type = type; f.frequency.value = freq; g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(0.0008, at + dur);
  s.connect(f).connect(g).connect(bus); s.start(at, rand(0.5), dur + 0.02);
}
let coinStreak = 0, coinStreakAt = 0;
const SFX = {
  throw: t => { hiss(t, 0.09, 0.13, 1500 + rand(900)); },
  hit: t => { tone(170 + rand(50), t, 0.09, 'triangle', 0.24, 70); },
  sold: t => { tone(660, t, 0.07, 'square', 0.08); tone(990, t + 0.05, 0.12, 'square', 0.08); },
  coin: t => { coinStreak = t - coinStreakAt < 0.6 ? Math.min(coinStreak + 1, 14) : 0; coinStreakAt = t; const f = 880 * Math.pow(2, coinStreak / 12); tone(f, t, 0.06, 'sine', 0.16); tone(f * 1.5, t + 0.04, 0.16, 'sine', 0.14); },
  dash: t => { hiss(t, 0.22, 0.4, 700, 'highpass'); tone(200, t, 0.18, 'sawtooth', 0.08, 700); },
  thud: t => { tone(110, t, 0.24, 'sine', 0.55, 38); hiss(t, 0.09, 0.2, 380); },
  knock: t => { tone(420, t, 0.07, 'square', 0.3, 190); tone(205, t, 0.16, 'triangle', 0.7, 88); hiss(t, 0.035, 0.45, 1900); },
  boom: t => { tone(150, t, 0.6, 'sine', 0.8, 28); hiss(t, 0.5, 0.55, 480, 'lowpass'); },
  ult: t => { tone(55, t, 1.5, 'sawtooth', 0.4, 27); tone(110, t, 1.3, 'square', 0.15, 41); hiss(t, 1.2, 0.7, 300, 'lowpass'); [392, 494, 587, 784].forEach((f, i) => tone(f, t + 0.1 + i * 0.09, 0.8, 'sawtooth', 0.1)); },
  rise: t => { tone(48, t, 1.5, 'sawtooth', 0.22, 330); tone(96, t, 1.5, 'square', 0.07, 660); hiss(t, 1.5, 0.16, 900, 'highpass'); },
  grow: t => { tone(70, t, 0.5, 'sawtooth', 0.35, 210); tone(140, t, 0.4, 'sine', 0.7, 30); hiss(t, 0.35, 0.45, 420, 'lowpass'); },
  shrink: t => { tone(620, t, 0.55, 'triangle', 0.25, 70); hiss(t, 0.5, 0.2, 1400); },
  conch: t => { for (const [f, v] of [[233, 0.2], [349, 0.09], [466, 0.05]]) { tone(f * 0.94, t, 0.4, 'triangle', v, f); tone(f, t + 0.36, 1.1, 'triangle', v * 1.2, f * 1.015); } },
  chenda: t => { [0, 0.09, 0.18, 0.24, 0.3, 0.42, 0.48, 0.54, 0.6].forEach((d, i) => { tone(i % 3 ? 330 : 190, t + d, 0.07, 'triangle', i % 3 ? 0.22 : 0.4, i % 3 ? 210 : 90); hiss(t + d, 0.045, i % 3 ? 0.2 : 0.32, 2600); }); },
  boss: t => { [98, 92.5, 73.4].forEach((f, i) => { tone(f, t + i * 0.34, 0.7, 'sawtooth', 0.34); tone(f * 1.414, t + i * 0.34, 0.7, 'square', 0.1); }); },
  chaos: t => { [523, 415, 659, 494, 784].forEach((f, i) => tone(f, t + i * 0.07, 0.14, 'square', 0.12)); },
  freeze: t => { [1568, 2093, 2637].forEach((f, i) => tone(f, t + i * 0.04, 0.3, 'sine', 0.09)); },
  zap: t => { tone(1900, t, 0.16, 'sawtooth', 0.14, 160); hiss(t, 0.12, 0.2, 4200, 'highpass'); },
  buy: t => { hiss(t, 0.05, 0.4, 2600); [784, 988, 1175, 1568].forEach((f, i) => tone(f, t + 0.06 + i * 0.06, 0.25, 'triangle', 0.2)); },
  wave: t => { [523, 659, 784, 1047].forEach((f, i) => tone(f, t + i * 0.09, 0.3, 'triangle', 0.2)); },
  over: t => { [392, 370, 349, 262].forEach((f, i) => tone(f, t + i * 0.26, 0.5, 'sawtooth', 0.18, f * 0.94)); },
};
function sfx(name, gap = 0.045) {
  if (!audio.ctx || audio.muted) return;
  const t = audio.ctx.currentTime;
  if (t - (audio.last[name] ?? -9) < gap) return;
  audio.last[name] = t; SFX[name](t);
}
// Original festive riff in D: bells on top, a bouncing bass and a dhol-style kick underneath.
const BELLS = [74, 0, 78, 74, 81, 0, 78, 0, 79, 0, 76, 79, 78, 76, 74, 0, 71, 0, 74, 78, 76, 0, 73, 0, 74, 78, 81, 86, 85, 0, 81, 0];
const BASS = [38, 0, 50, 38, 0, 38, 50, 0, 43, 0, 55, 43, 0, 43, 55, 0, 35, 0, 47, 35, 0, 35, 47, 0, 45, 0, 57, 45, 0, 45, 57, 45];
const DHOL = [1, 0, 0, 2, 0, 2, 1, 0];
const midi = n => 440 * Math.pow(2, (n - 69) / 12);
function updateMusic() {
  if (!audio.ctx || audio.muted || audio.ctx.state !== 'running') return;
  const now = audio.ctx.currentTime, beat = 60 / (chaos.active.length ? 150 : wave.boss ? 142 : 126) / 4 * 1.25;
  if (audio.next < now) audio.next = now + 0.02;
  while (audio.next < now + 0.12) {
    const s = audio.step++ % 32, t = audio.next, shift = wave.boss ? -2 : 0;
    if (BELLS[s]) { const f = midi(BELLS[s] + shift); tone(f, t, 0.35, 'sine', 0.2, 0, audio.music); tone(f * 2.76, t, 0.12, 'sine', 0.06, 0, audio.music); }
    if (BASS[s] && game.state === 'play') tone(midi(BASS[s] + shift), t, 0.17, 'triangle', 0.36, 0, audio.music);
    if (game.state === 'play') { const d = DHOL[s % 8]; if (d === 1) tone(125, t, 0.17, 'sine', 0.6, 45, audio.music); else if (d === 2) tone(260, t, 0.07, 'triangle', 0.26, 190, audio.music); }
    if (s % 2 === 0) hiss(t, 0.05, s % 4 ? 0.09 : 0.16, 7500, 'highpass', audio.music); // sleigh bells
    audio.next += beat;
  }
}
function toggleMute() {
  audio.muted = !audio.muted;
  if (audio.out) audio.out.gain.value = audio.muted ? 0 : 0.55;
  $('mute').textContent = audio.muted ? '🔇' : '🔊';
}

/* ============================================================ ENTITIES */
const game = { state: 'title', paused: false, time: 0, real: 0, slow: 0, slowScale: 1, hitstop: 0, trauma: 0, score: 0, coins: 0, dying: 0 };
const cam = { yaw: 0, pos: new THREE.Vector3(0, 6, -20), look: new THREE.Vector3(), kick: 0, dist: 1 };
const hero = { x: 0, y: 0, z: -10, vx: 0, vy: 0, vz: 0, yaw: Math.PI, scale: 1, aimX: 0, aimZ: 1, fire: 0, punch: 0, dash: 0, dashCd: 0, dashX: 0, dashZ: 1, stun: 0, safe: 0, step: 0, spin: 0, stomp: 0, ult: 0, side: 1, pointing: false, thrown: 9, run: 0, hips: 0, hp: 100, lag: 0, lagV: 0, bow: 0, bowV: 0 };
const tree = { hp: 1, maxHp: 1, shake: 0, sqz: 0, opacity: 1, yaw: Math.PI };
const mods = { damage: 1, shots: 1, magnet: 1, fire: 1, speed: 1, guards: 0 };
const stats = { kills: 0, hurt: {}, orders: [], hung: 0, lostTo: null, won: false };

const enemies = Array.from({ length: CONFIG.MAX_ENEMIES + 30 }, () => ({ active: false, type: 'elf', def: CONFIG.ENEMIES.elf, uid: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, kx: 0, kz: 0, hp: 1, maxHp: 1, yaw: 0, phase: 0, flash: 0, freeze: 0, attack: 0, lunge: 0, state: 0, timer: 0, dx: 0, dz: 1, size: 1, stomped: 0, run: 0, lag: 0, lagV: 0, bow: 0, bowV: 0, hand: 1, combo: 0, stage: 0, again: false, stateAt: 0, fromX: 0, fromZ: 0, toX: 0, toZ: 0, thrown: 0, let: false, second: 0, ghost: false }));
let nextUid = 1, aliveCount = 0;
const shots = Array.from({ length: CONFIG.FX.projectiles }, () => ({ life: 0, kind: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, dmg: 0, target: null, uid: 0, size: 1, spin: 0 }));
const specials = Array.from({ length: 26 }, () => ({ life: 0, b: 'pierce', x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, dmg: 0, target: null, uid: 0, hits: new Map(), n: 0, t: 0, phase: 0, group: null }));
const coins = Array.from({ length: CONFIG.FX.coins }, () => ({ life: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 }));
const particles = Array.from({ length: CONFIG.FX.particles }, () => ({ life: 0, max: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, size: 0.2, g: 14, r: 1, gr: 1, b: 1 }));
const fakes = Array.from({ length: 40 }, () => ({ life: 0, x: 0, y: 0, z: 0, vx: 0, vz: 0, spin: 0 })); // Naqli Bhai's counterfeit notes
const zones = Array.from({ length: 16 }, () => ({ life: 0, max: 1, x: 0, z: 0, r: 1, dmg: 0, edge: null, fill: null })); // red circles: leave before they fill up
const puddles = Array.from({ length: 40 }, () => ({ life: 0, x: 0, z: 0, r: 1 }));
const rings = Array.from({ length: 12 }, () => ({ life: 0, max: 1, radius: 1, mesh: null }));
const bolts = Array.from({ length: 48 }, () => ({ life: 0, a: new THREE.Vector3(), b: new THREE.Vector3() }));
const popups = Array.from({ length: 50 }, () => ({ life: 0, x: 0, y: 0, z: 0, text: '', color: '#fff', size: 20 }));
const guards = Array.from({ length: 3 }, () => ({ active: false, x: 0, z: 0, yaw: 0, fire: 0, phase: 0, root: null }));
const NUMBERS = Array.from({ length: 1000 }, (_, i) => String(i));
let particleAt = 0, popupAt = 0, puddleAt = 0, ringAt = 0, boltAt = 0;

const cashGeo = mergeGeometries([prim(BOX, 0x3fbf62, 0, 0, 0, 0, 0, 0, 0.42, 0.05, 0.8), prim(BOX, 0xd8ffd0, 0, 0, 0, 0, 0, 0, 0.2, 0.07, 0.26)]);
const fakeGeo = mergeGeometries([prim(BOX, 0x1a0a0e, 0, 0, 0, 0, 0, 0, 0.6, 0.07, 1.1), prim(BOX, 0xff2438, 0, 0, 0, 0, 0, 0, 0.3, 0.1, 0.4)]);
const giftGeo = mergeGeometries([prim(BOX, 0xffffff, 0, 0, 0, 0, 0, 0, 0.5, 0.5, 0.5), prim(BOX, 0xffd23c, 0, 0, 0, 0, 0, 0, 0.13, 0.52, 0.52), prim(BOX, 0xffd23c, 0, 0, 0, 0, 0, 0, 0.52, 0.52, 0.13), prim(BALL, 0xffd23c, 0, 0.3, 0, 0, 0, 0, 0.12, 0.09, 0.12)]);
const glowPoly = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, emissive: 0x554433 });
let cashMesh, fakeMesh, giftMesh, coinMesh, particleMesh, puddleMesh, blobMesh, boltMesh;
const specialMaterial = new THREE.SpriteMaterial({ transparent: true });
const SPECIAL_LOOK = {
  pierce:          { color: 0xffd23c, geo: new THREE.ConeGeometry(0.28, 2.6, 6).rotateX(Math.PI / 2) },
  explode:         { color: 0xff5a2a, geo: new THREE.SphereGeometry(0.62, 10, 8) },
  homing:          { color: 0xff4fa3, geo: new THREE.CapsuleGeometry(0.26, 0.9, 3, 8).rotateX(Math.PI / 2) },
  boomerang:       { color: 0x54d67a, geo: new THREE.TorusGeometry(0.85, 0.2, 6, 14, Math.PI * 1.1).rotateX(Math.PI / 2) },
  orbit:           { color: 0xb07aff, geo: new THREE.TorusGeometry(0.75, 0.1, 6, 20) },
  chain_lightning: { color: 0x5ae6ff, geo: new THREE.OctahedronGeometry(0.55) },
  freeze:          { color: 0xaee8ff, geo: new THREE.IcosahedronGeometry(0.66) },
  bounce:          { color: 0xff9f1c, geo: new THREE.TorusGeometry(0.6, 0.24, 8, 16) },
};
function buildEntities() {
  const giftParts = [{ geometry: giftGeo.clone().scale(2.6, 2.6, 2.6).translate(0, 0.68, 0), material: glowPoly, matrix: new THREE.Matrix4() }];
  setEnemyModel('gift', giftParts);
  cashMesh = makePool(cashGeo, glowPoly, shots.length); fakeMesh = makePool(fakeGeo, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, emissive: 0x661018 }), fakes.length); giftMesh = makePool(giftGeo, glowPoly, shots.length);
  coinMesh = makePool(new THREE.CylinderGeometry(0.3, 0.3, 0.08, 10).rotateX(Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0xffc21a, emissive: 0x9a6500 }), coins.length);
  particleMesh = makePool(BOX, new THREE.MeshBasicMaterial(), particles.length);
  puddleMesh = makePool(new THREE.CircleGeometry(1, 18).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x7cc8ff, roughness: 0.08, metalness: 0.2, transparent: true, opacity: 0.62, depthWrite: false }), puddles.length);
  const soft = canvasTexture(128, 128, g => { const fade = g.createRadialGradient(64, 64, 0, 64, 64, 64); fade.addColorStop(0, '#fff'); fade.addColorStop(0.45, 'rgba(255,255,255,.85)'); fade.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = fade; g.fillRect(0, 0, 128, 128); });
  blobMesh = makePool(new THREE.PlaneGeometry(2.7, 2.7).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: soft, color: 0x1a1440, transparent: true, opacity: 0.5, depthWrite: false }), enemies.length + guards.length + 4);
  boltMesh = makePool(new THREE.BoxGeometry(0.13, 0.13, 1), new THREE.MeshBasicMaterial({ color: 0x9ff4ff }), bolts.length);
  scene.add(cashMesh, fakeMesh, giftMesh, coinMesh, particleMesh, puddleMesh, blobMesh, boltMesh);
  const ringGeo = new THREE.RingGeometry(0.82, 1, 48).rotateX(-Math.PI / 2);
  for (const r of rings) {
    r.mesh = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    r.mesh.visible = false; scene.add(r.mesh);
  }
  const zoneEdge = new THREE.RingGeometry(0.95, 1, 48).rotateX(-Math.PI / 2), zoneFill = new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2);
  for (const z of zones) for (const [key, geo, opacity] of [['edge', zoneEdge, 0.95], ['fill', zoneFill, 0.38]]) {
    z[key] = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xff2438, transparent: true, opacity, depthWrite: false, fog: false })); z[key].visible = false; scene.add(z[key]);
  }
  for (const s of specials) {
    s.group = new THREE.Group(); s.mesh = new THREE.Mesh(SPECIAL_LOOK.pierce.geo, new THREE.MeshLambertMaterial());
    const sprite = new THREE.Sprite(specialMaterial); sprite.scale.setScalar(1.25); sprite.position.y = 0.75;
    s.group.add(s.mesh, sprite); s.group.visible = false; scene.add(s.group);
  }
  const navy = 0x24408c, guardGeo = mergeGeometries([
    prim(BOX, navy, 0, 1.25, 0, 0, 0, 0, 0.85, 0.95, 0.5), prim(BOX, 0x18203c, -0.2, 0.4, 0, 0, 0, 0, 0.3, 0.8, 0.36), prim(BOX, 0x18203c, 0.2, 0.4, 0, 0, 0, 0, 0.3, 0.8, 0.36),
    prim(BALL, 0xc98a5a, 0, 2.02, 0, 0, 0, 0, 0.34, 0.36, 0.34), prim(BOX, 0x2a1512, 0, 1.94, 0.33, 0, 0, 0, 0.32, 0.09, 0.08), prim(CYL, navy, 0, 2.36, 0, 0, 0, 0, 0.4, 0.2, 0.4), prim(BOX, 0x101528, 0, 2.27, 0.38, 0.2, 0, 0, 0.5, 0.05, 0.3),
    prim(BALL, 0xffd23c, -0.22, 1.45, 0.27, 0, 0, 0, 0.1, 0.1, 0.05), prim(BOX, navy, -0.55, 1.35, 0.15, -0.7, 0, 0, 0.22, 0.75, 0.24), prim(BOX, navy, 0.55, 1.35, 0.15, -0.7, 0, 0, 0.22, 0.75, 0.24), prim(BALL, 0xffffff, 0, 1.18, 0.02, 0, 0, 0, 0.5, 0.4, 0.42)]);
  for (const g of guards) { g.pose = newPose(); g.root = new THREE.Mesh(guardGeo, hookFlex(lowPoly.clone(), 'guard', BUILTIN_RIGS.guard, 2.46, g.pose, bodyVertex)); g.root.frustumCulled = false; g.root.visible = false; scene.add(g.root); }
}

/* ---- Effects ---- */
function burst(x, y, z, n, color, speed, size, gravity = 14) {
  _c.set(color);
  for (let i = 0; i < n; i++) {
    const p = particles[particleAt = (particleAt + 1) % particles.length], a = rand(TAU), up = rand(0.2, 1);
    p.x = x; p.y = y; p.z = z; p.vx = Math.sin(a) * speed * rand(0.3, 1); p.vz = Math.cos(a) * speed * rand(0.3, 1); p.vy = up * speed;
    p.life = p.max = rand(0.35, 0.8); p.size = size * rand(0.6, 1.3); p.g = gravity; p.r = _c.r; p.gr = _c.g; p.b = _c.b;
  }
}
function popup(x, y, z, text, color, size) {
  const p = popups[popupAt = (popupAt + 1) % popups.length];
  p.x = x + rand(-0.4, 0.4); p.y = y; p.z = z; p.text = text; p.color = color; p.size = size; p.life = 0.85;
}
function ring(x, z, radius, color, time, y = 0.15) {
  const r = rings[ringAt = (ringAt + 1) % rings.length];
  r.radius = radius; r.life = r.max = time; r.mesh.position.set(x, y, z); r.mesh.material.color.set(color); r.mesh.visible = true;
}
function shake(amount) { game.trauma = Math.min(1, game.trauma + amount * CONFIG.FX.shake); }
function hitstop(t) { game.hitstop = Math.max(game.hitstop, t); }
function slowmo(scale, time) { game.slowScale = scale; game.slow = time; }
function lightning(ax, ay, az, bx, by, bz) {
  _v.set(ax, ay, az);
  for (let i = 1; i <= 4; i++) {
    const b = bolts[boltAt = (boltAt + 1) % bolts.length], t = i / 4, j = i < 4 ? 0.8 : 0;
    b.a.copy(_v); _v.set(ax + (bx - ax) * t + rand(-j, j), ay + (by - ay) * t + rand(-j, j), az + (bz - az) * t + rand(-j, j)); b.b.copy(_v); b.life = 0.22;
  }
}
function dropCoins(x, y, z, n) {
  for (const c of coins) {
    if (n <= 0) return;
    if (c.life > 0) continue;
    const a = rand(TAU), s = rand(2, 6);
    c.x = x; c.y = y; c.z = z; c.vx = Math.sin(a) * s; c.vz = Math.cos(a) * s; c.vy = rand(5, 9); c.life = 16; n--;
  }
  game.coins += n; // pool exhausted: pay the rest straight into the wallet
}

// Springy follow-through: the upper body chases its target and overshoots.
function flop(o, lag, bow, dt) {
  o.lagV += ((clamp(lag, -0.22, 0.22) - o.lag) * 150 - o.lagV * 8) * dt; o.lag += o.lagV * dt;
  o.bowV += ((clamp(bow, -0.7, 0.9) - o.bow) * 150 - o.bowV * 9) * dt; o.bow += o.bowV * dt;
}

/* ---- Enemies ---- */
function spawnEnemy(type, x, z) {
  const e = enemies.find(o => !o.active);
  if (!e) return null;
  const def = CONFIG.ENEMIES[type], W = CONFIG.WAVES, growth = (1 + (wave.n - 1) * W.hpGrowth) * Math.pow(W.hpCompound, wave.n - 1);
  e.active = true; e.type = type; e.def = def; e.uid = nextUid++; e.x = x; e.z = z; e.y = 0; e.vx = e.vy = e.vz = e.kx = e.kz = 0;
  e.hp = e.maxHp = def.hp * (type === 'gift' ? 1 : growth) * (def.boss ? 1 + Math.max(0, wave.n - 3) * CONFIG.DUEL.hpGrowth : 1) * ease(def.boss ? 'bossHp' : 'enemyHp'); e.phase = rand(TAU); e.flash = e.freeze = e.lunge = 0; e.attack = rand(0.2, 0.6);
  e.state = 0; e.combo = e.stage = e.second = 0; e.again = e.let = e.ghost = false; e.thrown = 0; e.hand = 1; if (def.boss) e.dx = e.dz = 0; e.timer = def.boss ? 2.5 : type === 'gift' ? def.fuse : rand(0.4, 1.4); e.size = type === 'elf' ? rand(0.88, 1.15) : 1; e.stomped = 0;
  e.run = e.lag = e.lagV = e.bow = e.bowV = 0; e.yaw = Math.atan2(-x, -z); aliveCount++;
  return e;
}
let crowd = false; // true while Gangster Entry hits everybody at once
const giant = { on: false, left: 0, charge: 0 };
function charge(points) {
  if (crowd) return; // Gangster Entry and Sravanan do not pay for the next one
  hero.ult = Math.min(100, hero.ult + points); if (!giant.on) giant.charge = Math.min(100, giant.charge + points * CONFIG.GIANT.charge);
}
const scoreMult = () => chaos.active.length > 1 ? CONFIG.CHAOS.stackMult : chaos.on.surge ? CONFIG.CHAOS.surgeMult : 1;
const heightOf = type => CONFIG[type.toUpperCase()]?.height ?? CONFIG.MODELS[type]?.height ?? 1.4;
const tallTarget = e => ['santa', 'marco', 'sahur'].includes(e.type);
const midY = e => e.y + (e.type === 'santa' ? 3.4 : e.type === 'naqli' ? 2.1 : e.type === 'marco' ? 2.9 : e.type === 'sahur' ? 4 : e.type === 'gift' ? 0.7 : 1.3);
function damageEnemy(e, dmg, dirX, dirZ, knock, color = '#fff') {
  if (!e.active || e.ghost || stats.lostTo || game.dying > 0) return; // glitched away, or the fight is already lost
  if (e.type === 'marco' && e.state === 5) dmg *= 2; // dizzy
  e.hp -= dmg; e.flash = 1; e.lagV += rand(-1.6, 1.6); e.bowV -= Math.min(7, 1.5 + dmg * 0.06);
  const resist = e.def.boss ? 0.07 : e.type === 'snowman' ? 0.4 : 1;
  const lift = chaos.on.gravity ? 1.8 : 1;
  e.kx += dirX * knock * resist * lift; e.kz += dirZ * knock * resist * lift;
  if (knock > 9 && resist > 0.1) e.vy = Math.max(e.vy, knock * 0.45 * resist);
  if (!crowd || e.def.boss) popup(e.x, midY(e) + 1.1, e.z, NUMBERS[clamp(Math.round(dmg), 1, 999)], color, dmg > 45 ? 34 : 21);
  burst(e.x, midY(e), e.z, dmg > 45 ? 7 : 3, e.type === 'snowman' ? 0xffffff : e.type === 'reindeer' ? 0xe8602a : 0xffd23c, 5, 0.16);
  charge(dmg * 0.012);
  sfx('hit');
  if (dmg > 45) { hitstop(0.035); shake(0.14); }
  if (e.def.boss) { // every fifth of his health shakes some coins loose, and coins heal Sheru
    const fifths = Math.ceil(clamp(e.hp / e.maxHp, 0, 1) * 5);
    if (fifths < wave.fifths) { if (e.hp > 0) dropCoins(e.x, midY(e), e.z, CONFIG.DUEL.coinsPerFifth * (wave.fifths - fifths)); wave.fifths = fifths; }
  }
  if (e.hp <= 0) killEnemy(e);
}
const SOLD = ['SOLD!', 'BOUGHT!', 'MINE NOW!', 'ACQUIRED!', 'NO REFUNDS!', 'PAID IN CASH!'];
function killEnemy(e) {
  if (!e.active) return;
  e.active = false; aliveCount--;
  const d = e.def, gain = d.score * scoreMult();
  game.score += gain; charge(d.ult);
  if (e.type === 'gift') { explodeGift(e, true); return; }
  stats.kills++;
  if (!crowd || d.boss || Math.random() < 0.45) popup(e.x, midY(e) + 1.9, e.z, Math.random() < 0.4 ? pick(SOLD) : '+' + gain, '#ffc93c', d.boss ? 56 : 25);
  burst(e.x, midY(e), e.z, 12, pick([0x54d67a, 0xffd23c, 0xff4f6a]), 8, 0.24);
  dropCoins(e.x, midY(e), e.z, d.coins);
  sfx('sold');
  if (e.type === 'snowman') addPuddle(e.x, e.z, 2.3);
  for (let i = 0; i < (d.boss ? 14 : 1); i++) hangOrnament(e);
  if (d.boss) {
    if (wave.boss === e) endDuel();
    slowmo(0.18, 1.5); shake(1); sfx('boom'); ring(e.x, e.z, 20, 0xffc93c, 1.2); ring(e.x, e.z, 13, 0xd42bd0, 0.8);
    burst(e.x, 4, e.z, 90, 0xffd23c, 17, 0.4); announce(...BOSS_BEATEN[e.type]);
    for (const f of fakes) f.life = 0;
    for (const g of enemies) if (g.active && g.type === 'gift') killEnemy(g);
    if (e.type === 'santa' && CONFIG.WAVES.finale) { dropHusk(e); wave.rising = 2; }
    if (e.type === 'sahur') { sahur.film = true; Object.assign(sahur, { y: 0, run: 0, flash: 0, frozen: false }); setFigure(sahur, 'kneel'); wave.ending = 1.1; }
  } else hitstop(0.018);
}
function explodeGift(e, byPlayer) {
  const R = e.def.blast;
  ring(e.x, e.z, R, byPlayer ? 0xffc93c : 0xff2ad0, 0.4); burst(e.x, 1, e.z, 22, byPlayer ? 0xffc93c : 0xff2ad0, 12, 0.3); shake(0.35); sfx('boom', 0.12);
  if (byPlayer) { blast(e.x, e.z, R + 1, 55, 13); return; }
  const d = Math.hypot(hero.x - e.x, hero.z - e.z);
  if (d < R) hurtHero(e.def.dmg, (hero.x - e.x) / (d || 1), (hero.z - e.z) / (d || 1), 20);
}
function blast(x, z, radius, dmg, knock, freeze = 0, color = '#ffd98a') {
  for (const e of enemies) {
    if (!e.active) continue;
    const dx = e.x - x, dz = e.z - z, d = Math.hypot(dx, dz);
    if (d > radius + e.def.radius) continue;
    if (freeze && !(e.def.boss && e.state > (e.type === 'sahur' ? 0 : 1))) e.freeze = Math.max(e.freeze, e.def.boss ? freeze * 0.35 : freeze);
    damageEnemy(e, dmg * (1 - 0.35 * d / radius), dx / (d || 1), dz / (d || 1), knock, color);
  }
}
function nearestEnemy(x, z, range, skip) {
  let best = null, bestD = range * range;
  for (const e of enemies) {
    if (!e.active || e.ghost || e === skip || skip?.hits?.has(e.uid)) continue;
    const d = (e.x - x) ** 2 + (e.z - z) ** 2; if (d < bestD) { bestD = d; best = e; }
  }
  return best;
}
function hangOrnament(e) {
  let o;
  if (ornaments.length < CONFIG.ORNAMENT.max) { o = { spot: freeSpots.pop(), sx: 0, sy: 0, sz: 0, t: 0, size: 1, dirty: true }; ornaments.push(o); } else o = pick(ornaments);
  const s = Math.sin(tree.yaw), c = Math.cos(tree.yaw); o.sx = c * e.x - s * e.z; o.sy = midY(e); o.sz = s * e.x + c * e.z; // world to tree space
  o.t = 0; o.size = e.def.boss ? 0.55 : rand(0.27, 0.4); o.dirty = true;
  const colors = { elf: [0x35d45a, 0xff3b4f], snowman: [0xffffff, 0x6cc6ff], reindeer: [0xffb21a, 0xff6a2a], santa: [0xff2ad0, 0x35e0ff], naqli: [0x2a2433, 0xffc21a], marco: [0x7ec13a, 0x7a3fa0], sahur: [0x8a4a2a, 0xffb052] }[e.type];
  ornamentMesh.setColorAt(ornaments.indexOf(o), _c.set(pick(colors))); ornamentMesh.instanceColor.needsUpdate = true;
  if (++stats.hung > CONFIG.ORNAMENT.max) return; // a full tree still swaps ornaments, but the buffs stop
  if (stats.hung % 2) { tree.maxHp += CONFIG.ORNAMENT.hp * 2; tree.hp += CONFIG.ORNAMENT.hp * 2; } else mods.fire += CONFIG.ORNAMENT.fire * 2;
}
function addPuddle(x, z, r) { const p = puddles[puddleAt = (puddleAt + 1) % puddles.length]; p.x = x; p.z = z; p.r = r; p.life = 9; }

/* ---- Tree and hero ---- */
function hurtTree(base, source) {
  if (game.state !== 'play' || game.dying > 0) return;
  const dmg = Math.max(1, Math.round(base * (1 + (wave.n - 1) * CONFIG.WAVES.dmgGrowth) * ease('treeDamage')));
  tree.hp -= dmg; tree.shake = Math.min(1, tree.shake + 0.35); tree.sqz = 1;
  for (const id of chaos.active.length ? chaos.active : ['none']) stats.hurt[id] = (stats.hurt[id] || 0) + dmg;
  popup(0, 6, 0, '-' + Math.round(dmg), '#ff5a6a', source === 'elf' ? 22 : 34);
  burst(rand(-2, 2), 4, rand(-2, 2), 5, 0x2f9a3f, 5, 0.22);
  ui.hurt = Math.min(0.75, ui.hurt + 0.12 + dmg * 0.015); shake(0.05 + dmg * 0.012); sfx('thud', 0.12);
  if (tree.hp <= 0) { tree.hp = 0; game.dying = 1.5; slowmo(0.2, 1.4); shake(1); sfx('boom'); sfx('over'); announce('Bankrupt!', 'The tree has filed for Chapter 11'); burst(0, 6, 0, 120, 0x2f9a3f, 18, 0.4); }
}
function bumpHero(dx, dz, force) {
  if (hero.safe > 0 || hero.dash > 0) return;
  hero.vx = dx * force; hero.vz = dz * force; hero.stun = 0.28; hero.safe = 1.1; hero.punch = 1; hero.vy = 5;
  const lost = Math.min(game.coins, 3); game.coins -= lost; dropCoins(hero.x, 2, hero.z, lost);
  popup(hero.x, 4, hero.z, lost ? '-' + lost + ' coins' : 'OI!', '#ff8a8a', 24); shake(0.3); sfx('thud');
}
// Only boss attacks take health, and only during a duel. A dash or a fresh hit makes him untouchable for a moment.
function hurtHero(base, dx, dz, force, grace = 0.85) {
  if (!wave.duel || stats.lostTo || hero.safe > 0 || hero.dash > 0 || game.dying > 0) return false;
  const dmg = Math.round(base * (1 + Math.max(0, wave.n - 3) * CONFIG.DUEL.dmgGrowth) * ease('heroDamage'));
  hero.hp -= dmg; hero.vx = dx * force; hero.vz = dz * force; hero.stun = force > 12 ? 0.24 : 0.1; hero.safe = grace; hero.punch = 1; if (force > 12) hero.vy = 5;
  popup(hero.x, 4.2, hero.z, '-' + dmg, '#ff5a6a', 36); burst(hero.x, 2, hero.z, 12, 0xff3b4f, 8, 0.24); ui.hurt = Math.min(0.85, ui.hurt + 0.4); shake(0.45); hitstop(0.05); sfx('thud');
  if (hero.hp <= 0) {
    hero.hp = 0; stats.lostTo = wave.boss.type; shake(1); sfx('boom'); sfx('over');
    for (const list of [shots, fakes, coins]) for (const o of list) o.life = 0;
    clearSpecials();
    for (const z of zones) { z.life = 0; z.edge.visible = z.fill.visible = false; }
    clearBossAttacks();
    burst(hero.x, 2, hero.z, 90, 0x54d67a, 15, 0.34);
    if (CONFIG.CINEMATICS) startDefeat(); else { game.dying = 1.6; slowmo(0.2, 1.5); announce('Outbid!', BOSS_CARDS[wave.boss.type].name + ' owns the North Pole now'); }
  }
  return true;
}
function healHero(n) { if (wave.duel && !stats.lostTo && hero.hp < CONFIG.DUEL.heroHp) { hero.hp = Math.min(CONFIG.DUEL.heroHp, hero.hp + n); popup(hero.x, 4, hero.z, '+' + n, '#54d67a', 22); } }
function dash() {
  if (game.state !== 'play' || game.paused || cut.on || hero.dashCd > 0 || hero.stun > 0) return;
  readMove();
  const s = Math.sin(cam.yaw), c = Math.cos(cam.yaw), still = !steer.x && !steer.y;
  const flee = input.touch ? -1 : 1; // no direction held: touch players dash away from danger
  hero.dashX = still ? hero.aimX * flee : s * steer.y - c * steer.x; hero.dashZ = still ? hero.aimZ * flee : c * steer.y + s * steer.x;
  const l = Math.hypot(hero.dashX, hero.dashZ) || 1; hero.dashX /= l; hero.dashZ /= l;
  hero.dash = CONFIG.HERO.dashTime; hero.dashCd = CONFIG.HERO.dashCooldown * ease('dashCooldown'); cam.kick = Math.max(cam.kick, 0.25);
  burst(hero.x, 0.4, hero.z, 12, 0xffffff, 6, 0.28, 5); sfx('dash');
}
function gangsterEntry() {
  if (game.state !== 'play' || game.paused || cut.on || hero.ult < 100 || game.dying > 0) return;
  const themed = Boolean(audio.clips.entry);
  if (themed) { stopClip('sravanan', 0.3); playClip('entry', false); }
  if (!CONFIG.CINEMATICS) { entryBlast(); return; }
  if (!themed) sfx('rise');
  startFilm('entry', 'Gangster Entry', pick(ENTRY_LINES));
}
function goGiant() {
  if (game.state !== 'play' || game.paused || cut.on || giant.on || giant.charge < 100 || game.dying > 0) return;
  giant.on = true; giant.charge = 0; giant.left = CONFIG.GIANT.duration; stopClip('entry', 0.4); stopClip('sravanan', 0.4); // the newest power-up gets the music
  if (CONFIG.CINEMATICS) startFilm('giant', 'Giant Bhai', 'Double size, double damage'); else { announce('Giant Bhai', 'Double size, double damage'); giantStomp(); }
}
function updateGiant(dt) { if (giant.on && wave.phase === 'fight' && aliveCount + wave.queue.length && (giant.left -= dt) <= 0) endGiant(); }
function endGiant() {
  if (!giant.on) return;
  giant.on = false; giant.left = 0; sfx('shrink'); burst(hero.x, 3, hero.z, 36, 0xfff0c4, 8, 0.4, 4); // pffft
}
const ENTRY_LINES = ['Make way. He is paying.', 'Everybody look expensive', 'Cash only. No survivors.', 'Bhai has entered the chat'];
// A power-up drags a glitched-away Santa back first, so it is never wasted on thin air.
function pinBoss() { const e = wave.boss; if (e?.ghost) { e.ghost = false; e.state = 3; e.stateAt = 0.75; e.flash = 1; } }
function entryBlast() {
  press(hero.x, hero.z, 0, 5); pinBoss(); const boss = wave.boss, reach = boss ? Math.max(CONFIG.ULT.radius, Math.hypot(boss.x - hero.x, boss.z - hero.z)) : CONFIG.ULT.radius; // a boss cannot simply stand too far away
  const before = stats.kills, hp = boss?.hp;
  hero.y = hero.vy = 0; hero.spin = 0; hero.safe = 2; hero.stun = 0; hero.punch = 1.6; cam.kick = 0.7; ui.flash = 0.9;
  slowmo(CONFIG.ULT.slowmo, CONFIG.ULT.slowTime); shake(1); sfx(audio.clips.entry?.source ? 'boom' : 'ult'); $('bars').classList.add('on');
  for (let i = 0; i < 4; i++) ring(hero.x, hero.z, CONFIG.ULT.radius * (1.1 - i * 0.2), i % 2 ? 0xffe9a8 : 0xffc21a, 0.55 + i * 0.14, 0.25 + i * 0.6);
  for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; lightning(hero.x, 1, hero.z, hero.x + Math.sin(a) * 11, 0.4, hero.z + Math.cos(a) * 11); }
  burst(hero.x, 0.5, hero.z, 50, 0xffffff, 17, 0.4); burst(hero.x, 1, hero.z, 50, 0xffd23c, 20, 0.34);
  if (storm.on) storm.out = 0;
  crowd = true; blast(hero.x, hero.z, reach, CONFIG.ULT.damage * (1 + (wave.n - 1) * 0.1), 26, 0, '#ffc93c'); crowd = false;
  hero.ult = 0; // spent last, so its own kills do not refill it
  const sold = stats.kills - before;
  if (boss) { if (boss.active) announce('Paid in full', `${BOSS_CARDS[boss.type].name} felt ${Math.round(hp - boss.hp)} of that`); } // a beaten boss already has his own banner
  else if (sold) announce('Paid in full', sold === 1 ? 'One deal closed' : sold + ' deals closed'); else announce('Paid in full', 'Everybody saw that');
}

/* ---- Mukhathala Sravanan: movement ----
   Every joint chases its target on a spring, softer towards the ends, so weight travels down the arm into the mace. Arms and legs are solved
   from hand and foot targets, and the shawl is simulated cloth. All positions are fractions of his height, facing +Z. */
const POSE_KEYS = ['hips', 'hipR', 'spine', 'chest', 'head', 'wr', 'wl', 'mace', 'pr', 'pl', 'fr', 'fl'];
const POSES = {
  stand:    { hips: [0, 0, 0], hipR: [0, 0, 0], spine: [0, 0, 0], chest: [-0.04, 0, 0], head: [0, 0, 0], wr: [-0.15, 0.735, 0.055], wl: [0.17, 0.5, 0.07], mace: [0.748, 0.438, -0.493], pr: [-0.7, -0.7, -0.6], pl: [0.8, 0, -0.7], fr: [-0.095, 0.06, -0.03], fl: [0.1, 0.06, 0.045] },
  dive:     { hips: [0, 0.02, 0], spine: [0.1, 0, 0], chest: [-0.25, 0, 0], head: [0.4, 0, 0], wr: [-0.1, 1.02, 0.02], wl: [0.26, 0.86, -0.06], mace: [0.1, 0.55, -0.83], fr: [-0.08, 0.2, -0.16], fl: [0.09, 0.27, 0.07] },
  kneel:    { hips: [0, -0.23, 0], hipR: [0.2, 0, 0], spine: [0.28, 0, 0], chest: [0.3, -0.2, 0], head: [0.25, 0.1, 0], wr: [-0.13, 0.42, 0.2], wl: [0.33, 0.52, -0.14], mace: [-0.1, -0.62, 0.78], fr: [-0.11, 0.07, -0.21], fl: [0.12, 0.06, 0.15] },
  low:      { chest: [-0.12, 0.12, 0], head: [-0.05, -0.05, 0], wr: [-0.24, 0.56, 0.1], wl: [0.2, 0.5, 0.05], mace: [-0.35, -0.72, 0.6] },
  twirl:    { chest: [-0.1, 0.22, 0], head: [0, -0.18, 0], wr: [-0.27, 0.68, 0.15], wl: [0.2, 0.53, 0.02], mace: [-0.25, 0, 0.97] },
  moustache:{ chest: [-0.12, -0.12, 0.03], head: [-0.02, 0.2, -0.08], wl: [0.075, 0.8, 0.165], pl: [0.35, -1, -0.1] },
  wind:     { hips: [0, -0.06, -0.02], hipR: [0, -0.35, 0], spine: [0.1, -0.35, 0], chest: [0.05, -0.55, 0], head: [0, 0.75, 0], wr: [-0.25, 0.74, -0.16], wl: [0.12, 0.68, 0.2], mace: [-0.5, 0.35, -0.8], fr: [-0.15, 0.06, -0.08], fl: [0.15, 0.06, 0.08] },
  whirl:    { hips: [0, -0.06, 0], spine: [0.06, 0, 0.06], chest: [0, 0.3, 0.1], head: [0.05, -0.3, 0], wr: [-0.36, 0.72, 0.06], wl: [0.32, 0.7, -0.1], mace: [-0.98, 0.08, 0.16], fr: [-0.13, 0.06, 0], fl: [0.13, 0.06, 0.02] },
  overhead: { hips: [0, 0.03, 0], spine: [-0.12, 0, 0], chest: [-0.35, 0, 0], head: [0.35, 0, 0], wr: [-0.07, 1.03, -0.03], wl: [0.05, 0.99, -0.02], mace: [0, 0.25, -0.97], pl: [0.9, 0.1, 0.2], fr: [-0.09, 0.17, -0.18], fl: [0.1, 0.22, 0.04] },
  smash:    { hips: [0, -0.2, 0.02], hipR: [0.25, 0, 0], spine: [0.35, 0, 0], chest: [0.4, 0, 0], head: [-0.15, 0, 0], wr: [-0.05, 0.42, 0.27], wl: [0.04, 0.45, 0.25], mace: [0, -0.52, 0.86], pl: [0.9, -0.2, 0.1], fr: [-0.14, 0.06, -0.12], fl: [0.14, 0.06, 0.14] },
};
const SPRING = { hips: [190, 0.85], hipR: [150, 0.9], spine: [130, 0.8], chest: [120, 0.75], head: [90, 0.8], wr: [170, 0.72], wl: [95, 0.7], mace: [120, 0.5], pr: [60, 1], pl: [60, 1], fr: [230, 0.95], fl: [230, 0.95] }; // stiffness, damping
const ally = { mode: 'off', t: 0, x: 0, z: 0, y: 0, yaw: 0, spin: 0, cd: 0, twirl: 0, cur: {}, vel: {}, cloth: Array.from({ length: 3 }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3() })), head: new THREE.Vector3(), trail: [], glow: 0 };
for (const k of POSE_KEYS) { ally.cur[k] = [...POSES.stand[k]]; ally.vel[k] = [0, 0, 0]; }
const jointQ = {}, jointP = {}; for (const k in ALLY_JOINTS) { jointQ[k] = new THREE.Quaternion(); jointP[k] = new THREE.Vector3(); }
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _d = new THREE.Vector3(), _n = new THREE.Vector3(), _q2 = new THREE.Quaternion(), CLOTH = [0.12, 0.141, 0.135], WHIRL = new THREE.Vector3();
const euler = (q, r) => q.setFromEuler(_e.set(r[0], r[1], r[2]));
let rig = { joints: ALLY_JOINTS, rest: allyRest, bones, q: jointQ, p: jointP }; // the skeleton being posed right now
const allyRig = rig;
function setJoint(k, q) { const parent = rig.joints[k][0]; rig.q[k].copy(q); rig.bones[k].quaternion.copy(q); if (parent) rig.bones[k].quaternion.premultiply(_q2.copy(rig.q[parent]).invert()); }
function placeJoint(k) { const parent = rig.joints[k][0]; rig.p[k].copy(rig.rest[k]).sub(rig.rest[parent]).applyQuaternion(rig.q[parent]).add(rig.p[parent]); }
function aim(k, from, to, direction) { // turn a joint so its child points along direction, without extra twist
  const parent = rig.q[rig.joints[k][0]]; _n.copy(rig.rest[to]).sub(rig.rest[from]).normalize().applyQuaternion(parent); _q.setFromUnitVectors(_n, direction).multiply(parent); setJoint(k, _q);
}
function solveLimb(upper, lower, end, target, pole) { // two-bone reach
  placeJoint(upper); const l1 = rig.rest[upper].distanceTo(rig.rest[lower]), l2 = rig.rest[lower].distanceTo(rig.rest[end]);
  _a.fromArray(target).sub(rig.p[upper]); const d = clamp(_a.length(), Math.abs(l1 - l2) + 0.004, l1 + l2 - 0.002); _a.normalize();
  const along = (l1 * l1 + d * d - l2 * l2) / (2 * d), out = Math.sqrt(Math.max(0, l1 * l1 - along * along));
  _b.fromArray(pole).addScaledVector(_a, -_b.dot(_a)).normalize(); rig.p[lower].copy(rig.p[upper]).addScaledVector(_a, along).addScaledVector(_b, out); rig.p[end].copy(rig.p[upper]).addScaledVector(_a, d);
  aim(upper, upper, lower, _d.copy(rig.p[lower]).sub(rig.p[upper]).normalize()); aim(lower, lower, end, _d.copy(rig.p[end]).sub(rig.p[lower]).normalize());
}
function snapAlly(pose) { for (const k of POSE_KEYS) { const to = pose[k] || POSES.stand[k]; for (let i = 0; i < 3; i++) { ally.cur[k][i] = to[i]; ally.vel[k][i] = 0; } } ally.trail.length = 0; poseAlly(); for (let i = 0; i < 3; i++) { ally.cloth[i].p.copy(jointP.shawl1).multiplyScalar(CONFIG.ALLY.height); ally.cloth[i].p.y -= (i + 1) * 0.5; allyRoot.localToWorld(ally.cloth[i].p); ally.cloth[i].v.set(0, 0, 0); } }
function springPose(body, pose, base, springs, dt, force) {
  const steps = Math.max(1, Math.ceil(dt / 0.008)), h = dt / steps, c = body.cur, v = body.vel;
  for (let n = 0; n < steps; n++) for (const k in base) {
    const to = pose[k] || base[k], stiff = springs[k][0] * force, drag = 2 * Math.sqrt(stiff) * springs[k][1];
    for (let i = 0; i < 3; i++) { v[k][i] += ((to[i] - c[k][i]) * stiff - v[k][i] * drag) * h; c[k][i] += v[k][i] * h; }
  }
}
function moveAlly(pose, dt, force = 1) {
  springPose(ally, pose, POSES.stand, SPRING, dt, force);
  poseAlly(); swingCloth(dt);
}
function poseAlly() {
  rig = allyRig;
  const c = ally.cur, breathe = Math.sin(game.real * 2.1) * 0.012;
  allyRoot.position.set(ally.x, ally.y, ally.z); allyRoot.rotation.set(0, ally.yaw + ally.spin, 0); allyRoot.updateMatrixWorld(true);
  jointP.hips.copy(allyRest.hips); jointP.hips.x += c.hips[0]; jointP.hips.y += c.hips[1]; jointP.hips.z += c.hips[2]; bones.hips.position.copy(jointP.hips); setJoint('hips', euler(_q, c.hipR));
  for (const [k, r] of [['spine', c.spine], ['chest', c.chest], ['neck', c.head], ['head', c.head]]) { placeJoint(k); euler(_q, k === 'chest' ? [r[0] - breathe, r[1], r[2]] : k === 'neck' || k === 'head' ? [r[0] * 0.5, r[1] * 0.5, r[2] * 0.5] : r).premultiply(jointQ[ALLY_JOINTS[k][0]]); setJoint(k, _q); }
  solveLimb('armR', 'foreR', 'handR', c.wr, c.pr); solveLimb('armL', 'foreL', 'handL', c.wl, c.pl);
  // The fist follows the mace, and the mace is a fixed part of the fist.
  _d.fromArray(c.mace).normalize(); _n.copy(MACE_REST).applyQuaternion(jointQ.foreR); _q.setFromUnitVectors(_n, _d).multiply(jointQ.foreR); setJoint('handR', _q); placeJoint('mace');
  ally.head.copy(jointP.mace).addScaledVector(_d, MACE_HEAD).multiplyScalar(CONFIG.ALLY.height); allyRoot.localToWorld(ally.head);
  setJoint('handL', _q.copy(jointQ.foreL));
  solveLimb('thighR', 'shinR', 'footR', c.fr, [-0.35, 0, 1]); solveLimb('thighL', 'shinL', 'footL', c.fl, [0.35, 0, 1]);
  setJoint('footR', euler(_q, [clamp((c.fr[1] - 0.06) * 4, 0, 0.9), 0, 0])); setJoint('footL', euler(_q, [clamp((c.fl[1] - 0.06) * 4, 0, 0.9), 0, 0]));
}
function swingCloth(dt) { // three weighted points hanging from the forearm, kept outside his body
  rig = allyRig; const H = CONFIG.ALLY.height, steps = Math.max(1, Math.ceil(dt / 0.01)), h = dt / steps; placeJoint('shawl1');
  const anchor = allyRoot.localToWorld(_a.copy(jointP.shawl1).multiplyScalar(H));
  for (let n = 0; n < steps; n++) { let up = anchor; for (let i = 0; i < 3; i++) {
    const q = ally.cloth[i], w = game.real * 3 + i; q.v.y -= 15 * h; q.v.x += Math.sin(w) * 1.6 * h; q.v.z += Math.cos(w * 0.8) * 1.6 * h; q.v.multiplyScalar(1 - 1.7 * h); _b.copy(q.p); q.p.addScaledVector(q.v, h);
    const bx = q.p.x - ally.x, bz = q.p.z - ally.z, r = Math.hypot(bx, bz), min = 0.15 * H; if (r < min && q.p.y < ally.y + 0.8 * H) { q.p.x = ally.x + bx / (r || 1) * min; q.p.z = ally.z + bz / (r || 1) * min; }
    if (q.p.y < 0.08) q.p.y = 0.08;
    q.p.sub(up).setLength(CLOTH[i] * H).add(up); q.v.copy(q.p).sub(_b).divideScalar(h).clampLength(0, 26); up = q.p;
  } }
  let from = anchor; _q2.setFromAxisAngle(_n.set(0, 1, 0), -(ally.yaw + ally.spin));
  const dirs = ally.cloth.map(q => { const d = q.p.clone().sub(from).normalize().applyQuaternion(_q2); from = q.p; return d; });
  aim('shawl1', 'shawl1', 'shawl2', dirs[0]); aim('shawl2', 'shawl2', 'shawl3', dirs[1]);
  _n.set(-0.015, -0.13, 0.015).normalize().applyQuaternion(jointQ.shawl2); setJoint('shawl3', _q.setFromUnitVectors(_n, dirs[2]).multiply(jointQ.shawl2));
}
/* Golden ribbon behind the mace head, and the beam he travels in */
const TRAIL = 26, trailGeo = new THREE.BufferGeometry(); trailGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(TRAIL * 6), 3)); trailGeo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(TRAIL * 6), 3));
trailGeo.setIndex(Array.from({ length: TRAIL - 1 }, (_, i) => [i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2]).flat());
const glowing = extra => new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false, ...extra });
const trailMesh = new THREE.Mesh(trailGeo, glowing({ vertexColors: true })), beamMesh = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 60, 28, 1, true).translate(0, 30, 0), new THREE.ShaderMaterial({ // soft at the edges, streaky inside
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.FrontSide, uniforms: { power: { value: 0 }, t: flexTime },
    vertexShader: 'varying vec3 vN, vV; varying vec2 vP; void main() { vP = vec2(atan(position.x, position.z), position.y); vec4 mv = modelViewMatrix * vec4(position, 1.); vN = normalMatrix * normal; vV = -mv.xyz; gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform float power, t; varying vec3 vN, vV; varying vec2 vP; void main() { float core = pow(abs(dot(normalize(vN.xz), normalize(vV.xz))), 3.); float streak = .72 + .28 * sin(vP.x * 9. + vP.y * .35 + t * 14.); gl_FragColor = vec4(vec3(1., .66, .22) * core * streak * power, 1.); }' }));
trailMesh.frustumCulled = beamMesh.frustumCulled = false; trailMesh.visible = beamMesh.visible = false; scene.add(trailMesh, beamMesh);
function drawTrail(on) {
  const t = ally.trail, H = CONFIG.ALLY.height, pos = trailGeo.attributes.position.array, col = trailGeo.attributes.color.array;
  if (on) { const grip = allyRoot.localToWorld(_a.copy(jointP.mace).multiplyScalar(H)), last = t[0]; if (!last || last.distanceToSquared(ally.head) > 0.01) { t.unshift(ally.head.clone().lerp(grip, -0.12)); t[0].inner = ally.head.clone().lerp(grip, 0.45); } } else if (t.length) t.pop();
  if (t.length > TRAIL) t.length = TRAIL;
  trailMesh.visible = t.length > 2; if (!trailMesh.visible) return;
  for (let i = 0; i < TRAIL; i++) { const p = t[Math.min(i, t.length - 1)], k = Math.max(0, 1 - i / (t.length - 1)) ** 1.6; p.toArray(pos, i * 6); p.inner.toArray(pos, i * 6 + 3); col.set([k, k * 0.62, k * 0.12, k * 0.35, k * 0.12, 0], i * 6); }
  trailGeo.attributes.position.needsUpdate = trailGeo.attributes.color.needsUpdate = true;
}
function setBeam(x, z, strength) { beamMesh.visible = strength > 0.01; if (beamMesh.visible) { beamMesh.position.set(x, 0, z); beamMesh.scale.set(0.5 + strength * 1.7, 1, 0.5 + strength * 1.7); beamMesh.material.uniforms.power.value = strength * 0.5; } }

/* ---- Mukhathala Sravanan: the ability ---- */
const ARRIVE = { call: 0, fall: 1.5, land: 2.05, rise: 3.0, brag: 4.3, wind: 5.5, whirl: 5.95, leap: 7.05, smash: 7.55, end: 9.1 };
const CALLS = ['Sravana. They are touching my tree.', 'One phone call. That is all.', 'Send Sravanan. And the mace.', 'You had your chance. Sravana!'];
const BRAGS = ['Who is troubling my friend?', 'Mukhathala sends its regards.', 'I brought the small one today.', 'Hold my shawl.'];
function callSravanan() {
  if (game.state !== 'play' || game.paused || cut.on || ally.cd > 0 || game.dying > 0 || wave.phase !== 'fight' || !(aliveCount + wave.queue.length)) return;
  ally.cd = CONFIG.ALLY.cooldown;
  // Land beside Sheru, clear of the tree and inside the arena.
  let best = 1e9; for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, x = hero.x + Math.sin(a) * 6.5, z = hero.z + Math.cos(a) * 6.5, r = Math.hypot(x, z), side = Math.abs(-Math.sin(a) * Math.sin(cam.yaw) - Math.cos(a) * Math.cos(cam.yaw)), cost = Math.max(0, 9 - r) * 10 + Math.max(0, r - 21) * 6 + side * 2 + i * 0.01; if (cost < best) { best = cost; ally.x = x; ally.z = z; } }
  if (!CONFIG.CINEMATICS) { ally.y = ally.spin = 0; ally.yaw = Math.atan2(-Math.sin(cam.yaw), -Math.cos(cam.yaw)); poseAlly(); snapAlly(POSES.smash); sravananStrike(); leaveAlly(); announce(...ally.done); return; }
  startFilm('ally', 'Mukhathala Sravanan', 'The mace has arrived');
  if (audio.clips.sravanan) { stopClip('entry', 0.3); playClip('sravanan', false); } else sfx('conch');
}
function updateAllyFilm(dt) {
  const t = cut.t, A = ARRIVE, shot = t < A.fall ? 'call' : t < A.land ? 'fall' : t < A.rise ? 'land' : t < A.brag ? 'rise' : t < A.wind ? 'brag' : t < A.whirl ? 'wind' : t < A.leap ? 'whirl' : t < A.smash ? 'leap' : 'smash';
  if (t >= A.end) { endCutscene(); return; }
  if (shot !== cut.shot) {
    cut.shot = shot;
    if (shot === 'call') $('caption').textContent = 'Sheru Bhai: "' + pick(CALLS) + '"';
    if (shot === 'fall') { $('caption').textContent = ''; allyRoot.visible = true; ally.mode = 'film'; ally.y = 34; ally.spin = 0; ally.yaw = Math.atan2(cut.dx, cut.dz); poseAlly(); snapAlly(POSES.dive); sfx('rise'); }
    if (shot === 'land') { ally.y = 0; shake(1); ui.flash = 0.7; sfx('boom', 0); sfx('chenda', 0); ring(ally.x, ally.z, 15, 0xffc21a, 0.9); ring(ally.x, ally.z, 9, 0xffffff, 0.6); burst(ally.x, 0.3, ally.z, 90, 0xffffff, 17, 0.42); burst(ally.x, 0.5, ally.z, 40, 0xffb52e, 14, 0.28); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; lightning(ally.x, 0.2, ally.z, ally.x + Math.sin(a) * 7, 0.15, ally.z + Math.cos(a) * 7); } }
    if (shot === 'rise') sfx('chenda', 0);
    if (shot === 'brag') { $('bossCard').hidden = false; $('caption').textContent = 'Mukhathala Sravanan: "' + pick(BRAGS) + '"'; }
    if (shot === 'wind') { $('bossCard').hidden = true; $('caption').textContent = ''; sfx('rise', 0); }
    if (shot === 'whirl') { sfx('chenda', 0); shake(0.4); }
    if (shot === 'smash') { ally.y = 0; cut.landed = true; sravananStrike(); }
  }
  // Sheru makes the call, then enjoys the show.
  const calling = shot === 'call' ? Math.sin(Math.min(1, t / 0.7) * Math.PI / 2) * 0.95 : 0; poseSheru(0, calling, shot === 'call' ? -0.22 : -0.04, shot === 'call' ? 0 : clamp(angleDelta(hero.yaw, Math.atan2(ally.x - hero.x, ally.z - hero.z)), -0.9, 0.9), 0);
  setBeam(ally.x, ally.z, shot === 'call' ? clamp((t - 0.7) / 0.8, 0, 1) * 0.7 : t < A.land + 0.5 ? 1 : Math.max(0, 1 - (t - A.land - 0.5) * 2.2));
  if (shot === 'call') { if (Math.random() < dt * 50) burst(ally.x + rand(-1.5, 1.5), 0.2, ally.z + rand(-1.5, 1.5), 1, 0xffb52e, 1, 0.14, -10); return; }
  let pose = POSES.dive, force = 1;
  if (shot === 'fall') { const k = (t - A.fall) / (A.land - A.fall); ally.y = 34 * (1 - k * k); }
  else if (shot === 'land') { pose = POSES.kneel; force = t < A.land + 0.12 ? 5 : 1.4; }
  else if (shot === 'rise') { // stands up slowly, then rolls the mace twice around his wrist
    const k = clamp((t - A.rise - 0.4) / 0.85, 0, 1), turn = -0.9 + (1 - (1 - k) ** 2) * TAU * 2;
    if (k > 0) { pose = POSES.twirl; WHIRL.set(-0.28, Math.sin(turn), Math.cos(turn)); pose.mace = [WHIRL.x, WHIRL.y, WHIRL.z]; force = 2.6; } else { pose = POSES.low; force = 0.42; }
  } else if (shot === 'brag') { pose = POSES.moustache; force = 0.8; }
  else if (shot === 'wind') pose = POSES.wind;
  else if (shot === 'whirl') { const k = (t - A.whirl) / (A.leap - A.whirl); pose = POSES.whirl; force = 1.5; ally.spin = -TAU * 3 * (k * k * (3 - 2 * k)); liftCrowd(k, dt); if (Math.random() < dt * 90) { const a = rand(TAU), r = rand(3, 10); burst(ally.x + Math.sin(a) * r, rand(0.2, 3), ally.z + Math.cos(a) * r, 1, pick([0xffb52e, 0xffffff]), 5, 0.22, -4); } }
  else if (shot === 'leap') { const k = (t - A.leap) / (A.smash - A.leap); ally.spin = 0; ally.y = Math.sin(k * Math.PI) * 5.2; pose = k < 0.6 ? POSES.overhead : POSES.smash; force = k < 0.6 ? 2.4 : 3.6; liftCrowd(1, dt); }
  else { pose = POSES.smash; force = 2.2; }
  moveAlly(pose, dt, force);
  drawTrail(shot === 'fall' || shot === 'whirl' || shot === 'leap' || (shot === 'rise' && t > A.rise + 0.5) || shot === 'wind');
}
function liftCrowd(k, dt) { for (const e of enemies) if (e.active && !e.def.boss) { e.y = damp(e.y, k * (1.4 + (e.uid % 5) * 0.55), 4, dt); e.yaw += dt * 9 * k; e.run = 1; } } // caught in the wind
// Buys the whole wave at once, including everyone still queueing at the gates. A boss loses a quarter of his health instead.
function sravananStrike() {
  press(ally.x, ally.z, 0, 7); pinBoss(); let sold = 0; const boss = wave.boss;
  shake(1); ui.flash = 1; sfx('boom', 0); sfx('chenda', 0);
  for (let i = 0; i < 5; i++) ring(ally.x, ally.z, 44 - i * 7, i % 2 ? 0xffffff : 0xffb52e, 1.15 - i * 0.12, 0.2 + i * 0.35);
  for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; lightning(ally.x, 0.6, ally.z, ally.x + Math.sin(a) * 15, 0.3, ally.z + Math.cos(a) * 15); }
  burst(ally.x, 0.4, ally.z, 110, 0xffffff, 22, 0.45); burst(ally.x, 0.8, ally.z, 70, 0xffb52e, 24, 0.34);
  crowd = true;
  if (boss) { const cut4 = boss.maxHp * CONFIG.ALLY.bossCut; for (const e of enemies) if (e.active && !e.def.boss) killEnemy(e); damageEnemy(boss, cut4, Math.sin(boss.yaw + Math.PI), Math.cos(boss.yaw + Math.PI), 30, '#ffb52e'); }
  else {
    for (const e of enemies) if (e.active) { const dx = e.x - ally.x, dz = e.z - ally.z, l = Math.hypot(dx, dz) || 1; burst(e.x, midY(e), e.z, 4, 0xffb52e, 9, 0.2); damageEnemy(e, e.hp + 1, dx / l, dz / l, 0); sold++; }
    for (const type of wave.queue) { const d = CONFIG.ENEMIES[type], a = pick(wave.gates) + rand(-0.2, 0.2); game.score += d.score * scoreMult(); game.coins += d.coins; stats.kills++; sold++; hangOrnament({ type, def: d, x: Math.sin(a) * 33, y: rand(0, 3), z: Math.cos(a) * 33 }); }
    wave.queue.length = 0;
  }
  crowd = false;
  ally.done = boss ? !boss.active ? BOSS_BEATEN[boss.type] : ['Mace delivered', BOSS_CARDS[boss.type].name + ' felt that one'] : ['Wave cleared', sold === 1 ? 'One guest shown out' : sold + ' guests shown out'];
}
function leaveAlly() { ally.mode = 'leave'; ally.t = 0; ally.y = 0; ally.spin = 0; allyRoot.visible = true; }
function hideAlly() { stopClip('sravanan', 1.4); ally.mode = 'off'; allyRoot.visible = false; ally.trail.length = 0; trailMesh.visible = false; setBeam(0, 0, 0); }
function updateAlly(dt) { // after the scene he shoulders the mace, nods, and goes home by beam
  if (ally.mode !== 'leave') return;
  ally.t += dt; const t = ally.t; drawTrail(false); setBeam(ally.x, ally.z, clamp((t - 1.1) * 2.5, 0, 1) * clamp((2.6 - t) * 3, 0, 1));
  if (t > 1.7) ally.y = ((t - 1.7) * 7) ** 2; moveAlly(t < 1.7 ? POSES.stand : POSES.overhead, dt, 0.8);
  if (t > 2.6) hideAlly();
}

/* ---- Pacha Marco: movement. Same springs as Sravanan, plus a belly with a mind of its own ---- */
const MARCO_POSES = {
  stand:  { hips: [0, -0.01, 0], hipR: [0, 0, 0], spine: [0.05, 0, 0], chest: [0.02, 0, 0], head: [0, 0, 0], wr: [-0.4, 0.42, 0.06], wl: [0.4, 0.42, 0.06], pr: [-1, 0.1, -0.7], pl: [1, 0.1, -0.7], fr: [-0.105, 0.05, -0.03], fl: [0.105, 0.05, -0.03], fist: [0.55, 0.55, 0], turn: [0, 0, 0] },
  raise:  { hips: [0, 0.015, -0.03], spine: [-0.15, 0, 0], chest: [-0.25, 0, 0], head: [0.25, 0, 0], wr: [-0.13, 1.13, 0.0], wl: [0.13, 1.13, 0.0], pr: [-1, 0, 0.3], pl: [1, 0, 0.3], fist: [1, 1, 0] },
  slam:   { hips: [0, -0.1, 0.03], hipR: [0.2, 0, 0], spine: [0.35, 0, 0], chest: [0.35, 0, 0], head: [-0.4, 0, 0], wr: [-0.13, 0.13, 0.4], wl: [0.13, 0.13, 0.4], pr: [-1, 0.2, 0], pl: [1, 0.2, 0], fr: [-0.15, 0.05, -0.08], fl: [0.15, 0.05, -0.02], fist: [1, 1, 0] },
  crouch: { hips: [0, -0.08, -0.05], hipR: [0.35, 0, 0], spine: [0.35, 0, 0], chest: [0.2, 0, 0], head: [-0.65, 0, 0], wr: [-0.36, 0.32, 0.22], wl: [0.36, 0.32, 0.22], fr: [-0.13, 0.05, -0.16], fl: [0.13, 0.05, 0.05], fist: [1, 1, 0] },
  bull:   { hips: [0, -0.05, 0.03], hipR: [0.35, 0, 0], spine: [0.35, 0, 0], chest: [0.25, 0, 0], head: [-0.75, 0, 0], wr: [-0.42, 0.5, -0.26], wl: [0.42, 0.5, -0.26], fist: [1, 1, 0] },
  dizzy:  { hips: [0, -0.07, -0.03], spine: [-0.05, 0, 0], chest: [-0.1, 0, 0], head: [0.25, 0, 0.2], wr: [-0.17, 0.93, 0.12], wl: [0.17, 0.93, 0.12], pr: [-1, -0.1, 0.2], pl: [1, -0.1, 0.2], fr: [-0.14, 0.05, 0.03], fl: [0.13, 0.05, -0.08], fist: [0.2, 0.2, 0] },
  lift:   { hips: [0, 0, -0.02], spine: [-0.1, -0.2, 0], chest: [-0.15, -0.35, 0], head: [0, 0.4, 0], wr: [-0.3, 1.06, -0.16], wl: [0.36, 0.72, 0.24], pr: [-1, 0, -0.3], fist: [0.3, 0.6, 0] },
  toss:   { hips: [0, -0.03, 0.04], spine: [0.2, 0.25, 0], chest: [0.15, 0.4, 0], head: [-0.1, -0.4, 0], wr: [-0.1, 0.72, 0.42], wl: [0.42, 0.5, -0.12], fist: [0.1, 0.8, 0] },
  flex:   { hips: [0, 0.01, 0.02], spine: [-0.08, 0, 0], chest: [-0.18, 0, 0], head: [0.28, 0, 0], wr: [-0.37, 1.02, 0.07], wl: [0.37, 1.02, 0.07], pr: [-1, -0.7, 0], pl: [1, -0.7, 0], fist: [1, 1, 0], turn: [-1.5, 1.5, 0] },
  knuckles:{ hips: [0, 0, 0], spine: [0.08, 0, 0], chest: [0.1, 0, 0], head: [0.1, 0.1, 0.12], wr: [-0.085, 0.6, 0.33], wl: [0.085, 0.6, 0.33], pr: [-1, -0.3, 0], pl: [1, -0.3, 0], fist: [1, 0.3, 0] },
  windup: { spine: [0, -0.3, 0], chest: [0, -0.5, 0], head: [0.25, 0.6, 0], wr: [-0.56, 0.7, -0.1], wl: [0.38, 0.5, 0.16], pr: [-1, 0, -0.6], fist: [0, 0.6, 0] },
  slap:   { spine: [0.05, 0.35, 0], chest: [0.05, 0.6, 0], head: [0.1, -0.7, 0], wr: [0.16, 0.6, 0.4], wl: [0.42, 0.45, -0.05], pr: [-1, 0.2, 0.2], fist: [0, 0.6, 0] },
};
const MARCO_SPRING = { hips: [150, 0.7], hipR: [120, 0.8], spine: [95, 0.75], chest: [90, 0.7], head: [80, 0.6], wr: [115, 0.62], wl: [115, 0.62], pr: [60, 1], pl: [60, 1], fr: [230, 0.95], fl: [230, 0.95], fist: [140, 0.9], turn: [90, 0.9] };
const marco = { cur: {}, vel: {}, belly: [0, 0, 0], bellyV: [0, 0, 0], lastX: 0, lastY: 0, lastZ: 0, vx: 0, vy: 0, vz: 0, pose: 'stand', force: 1, step: 0, stars: 0 };
for (const k in MARCO_POSES.stand) { marco.cur[k] = [...MARCO_POSES.stand[k]]; marco.vel[k] = [0, 0, 0]; }
const marcoLegs = { fr: [0, 0, 0], fl: [0, 0, 0], hips: [0, 0, 0], hipR: [0, 0, 0], wr: [0, 0, 0], wl: [0, 0, 0] };
function animateMarco(dt) {
  const e = enemies.find(o => o.active && o.type === 'marco'); marcoRoot.visible = Boolean(e); if (!e || dt <= 0) return;
  const m = marco, base = MARCO_POSES[m.pose], frozen = e.freeze > 0, h = frozen ? dt * 0.05 : dt, run = e.run, p = e.phase, s = Math.sin(p), c = Math.cos(p);
  let pose = base;
  if (run > 0.05 && (m.pose === 'stand' || m.pose === 'bull')) { // a heavy waddle, or a full sprint
    const L = marcoLegs, big = m.pose === 'bull' ? 1.35 : 1, B = MARCO_POSES.stand, hips = base.hips || B.hips, hipR = base.hipR || B.hipR, swing = m.pose === 'bull' ? 0.05 : 0.14 * run;
    L.fr[0] = -0.105; L.fr[1] = 0.05 + Math.max(0, c) * 0.085 * run * big; L.fr[2] = -0.03 + s * 0.13 * run * big; L.fl[0] = 0.105; L.fl[1] = 0.05 + Math.max(0, -c) * 0.085 * run * big; L.fl[2] = -0.03 - s * 0.13 * run * big;
    L.hips[0] = hips[0] + c * 0.035 * run; L.hips[1] = hips[1] - Math.abs(s) * 0.025 * run; L.hips[2] = hips[2]; L.hipR[0] = hipR[0]; L.hipR[1] = -s * 0.16 * run; L.hipR[2] = c * 0.09 * run;
    for (const [k, sign] of [['wr', -1], ['wl', 1]]) { const b = base[k] || B[k]; L[k][0] = b[0]; L[k][1] = b[1]; L[k][2] = b[2] + sign * s * swing; }
    pose = { ...base, ...L };
  }
  springPose(m, pose, MARCO_POSES.stand, MARCO_SPRING, h, m.force);
  // The belly is dragged along by his acceleration and always arrives late.
  const H = CONFIG.MARCO.height, vx = (e.x - m.lastX) / dt, vy = (e.y - m.lastY) / dt, vz = (e.z - m.lastZ) / dt, jump = Math.abs(vx) + Math.abs(vy) + Math.abs(vz) > 70;
  const ax = jump ? 0 : (vx - m.vx) / H, ay = jump ? 0 : (vy - m.vy) / H, az = jump ? 0 : (vz - m.vz) / H, cy = Math.cos(e.yaw), sy = Math.sin(e.yaw); m.lastX = e.x; m.lastY = e.y; m.lastZ = e.z; m.vx = jump ? 0 : vx; m.vy = jump ? 0 : vy; m.vz = jump ? 0 : vz;
  const push = [-(ax * cy - az * sy), -ay - m.vel.hips[1] * 5, -(ax * sy + az * cy) - m.vel.spine[0] * 0.25];
  for (let i = 0; i < 3; i++) { m.bellyV[i] += clamp(push[i], -4, 4) * 0.35; for (let n = 0; n < 2; n++) { m.bellyV[i] += (-m.belly[i] * 210 - m.bellyV[i] * 5.5) * h / 2; m.belly[i] = clamp(m.belly[i] + m.bellyV[i] * h / 2, -0.06, 0.06); } }
  poseMarco(e);
  if (marcoSkin) { marcoSkin.emissiveIntensity = 0.3 + e.flash * 0.9; marcoSkin.color.setRGB(frozen ? 0.4 : 1, frozen ? 0.9 : 1, frozen ? 1.8 : 1); }
}
function poseMarco(e) {
  rig = marcoRig; const c = marco.cur, P = rig.p, R = rig.rest, breathe = Math.sin(game.real * 1.7) * 0.02, wobble = marco.pose === 'dizzy' ? Math.sin(game.real * 7) * 0.13 : 0;
  marcoRoot.position.set(e.x, e.y, e.z); marcoRoot.rotation.set(0, e.yaw, 0);
  P.hips.copy(R.hips); P.hips.x += c.hips[0]; P.hips.y += c.hips[1]; P.hips.z += c.hips[2]; rig.bones.hips.position.copy(P.hips); setJoint('hips', euler(_q, c.hipR));
  for (const [k, r] of [['spine', c.spine], ['chest', c.chest], ['neck', c.head], ['head', c.head]]) { placeJoint(k); euler(_q, k === 'chest' ? [r[0] - breathe, r[1], r[2] + wobble] : k === 'spine' ? r : [r[0] * 0.5, r[1] * 0.5, r[2] * 0.5 + wobble]).premultiply(rig.q[MARCO_JOINTS[k][0]]); setJoint(k, _q); }
  setJoint('belly', _q.copy(rig.q.spine)); rig.bones.belly.position.set(marco.belly[0], -0.03 + marco.belly[1], 0.05 + marco.belly[2]);
  for (const [s, w, pole, dir, curl, turn] of [['R', c.wr, c.pr, 1, c.fist[0], c.turn[0]], ['L', c.wl, c.pl, -1, c.fist[1], c.turn[1]]]) {
    solveLimb('arm' + s, 'fore' + s, 'hand' + s, w, pole); setJoint('hand' + s, euler(_q, [turn, 0, 0]).premultiply(rig.q['fore' + s])); placeJoint('fingers' + s); setJoint('fingers' + s, euler(_q, [0, 0, dir * curl * 1.45]).premultiply(rig.q['hand' + s])); placeJoint('tips' + s); setJoint('tips' + s, euler(_q, [0, 0, dir * curl * 1.8]).premultiply(rig.q['fingers' + s]));
  }
  solveLimb('thighR', 'shinR', 'footR', c.fr, [-0.4, 0, 1]); solveLimb('thighL', 'shinL', 'footL', c.fl, [0.4, 0, 1]);
  for (const [k, f] of [['footR', c.fr], ['footL', c.fl]]) setJoint(k, euler(_q, [clamp((f[1] - 0.05) * 5, 0, 0.7), 0, 0]));
}

/* ---- Pacha Marco: the fight. A red lane for the charge, quakes that roll outwards, and flying crates ---- */
const quakes = Array.from({ length: 5 }, () => ({ life: 0, x: 0, z: 0, r: 0, dmg: 0, mesh: null })), crates = Array.from({ length: 16 }, () => ({ life: 0, high: false, fx: 0, fz: 0, tx: 0, tz: 0, spin: 0 }));
const CRATE_AIR = 1.05, laneMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0, 0.5), new THREE.MeshBasicMaterial({ color: 0xff2438, transparent: true, opacity: 0.4, depthWrite: false, fog: false }));
laneMesh.visible = false; laneMesh.position.y = 0.1; scene.add(laneMesh);
for (const q of quakes) { q.mesh = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 56).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xff8a1c, transparent: true, depthWrite: false, fog: false })); q.mesh.visible = false; scene.add(q.mesh); }
function clearBossAttacks() { laneMesh.visible = false; holdBat(true); for (const c of crates) c.life = 0; for (const q of quakes) { q.life = 0; q.mesh.visible = false; } }
function addQuake(x, z, dmg) { const q = quakes.find(o => o.life <= 0); if (!q) return; Object.assign(q, { life: 1.15, x, z, r: 2, dmg }); q.mesh.position.set(x, 0.18, z); q.mesh.visible = true; }
function updateMarcoAttacks(dt) {
  for (const q of quakes) {
    if (q.life <= 0) continue;
    q.life -= dt; q.r += 15 * dt; q.mesh.scale.set(q.r, 1, q.r); q.mesh.material.opacity = Math.min(1, q.life * 2.2) * 0.9; if (q.life <= 0) { q.mesh.visible = false; continue; }
    const dx = hero.x - q.x, dz = hero.z - q.z, l = Math.hypot(dx, dz) || 1; if (Math.abs(l - q.r) < 0.8 && hero.y < 1) hurtHero(q.dmg, dx / l, dz / l, 16); // dash through it, or be in the air
  }
  for (const c of crates) if (c.life > 0) { c.life -= dt; c.spin += dt * 7; if (c.life <= 0) burst(c.tx, 0.6, c.tz, 16, pick(c.high ? [0xd42bd0, 0x35e0ff] : [0x7a3fa0, 0x7ec13a, 0xffc93c]), 9, 0.3); }
}
function throwCrate(e) {
  const c = crates.find(o => o.life <= 0); if (!c) return;
  let x = hero.x + hero.vx * 0.7 + rand(-1.5, 1.5), z = hero.z + hero.vz * 0.7 + rand(-1.5, 1.5); const r = Math.hypot(x, z) || 1; if (r > CONFIG.ARENA.radius) { x *= CONFIG.ARENA.radius / r; z *= CONFIG.ARENA.radius / r; }
  Object.assign(c, { life: CRATE_AIR, high: false, fx: e.x + Math.sin(e.yaw) * 1.5, fz: e.z + Math.cos(e.yaw) * 1.5, tx: x, tz: z, spin: rand(TAU) }); addZone(x, z, 3.8, CRATE_AIR, e.def.crateDmg); sfx('throw', 0);
}
function setMarco(pose, force = 1) { marco.pose = pose; marco.force = force; }
// 0 stalk, 1 slam wind-up, 2 charging, 3 recover, 4 charge wind-up, 5 dizzy, 6 throwing crates
function steerMarco(e, dt, look, hurry, angry, face, steer) {
  const d = e.def; e.stateAt -= dt; const go = (state, time) => { e.state = state; e.stateAt = time; };
  if (e.state === 0) {
    face(4); setMarco('stand'); steer(look.x, look.z, look.d > 4.6 ? d.speed * hurry : 0);
    if (e.timer <= 0) {
      e.timer = d.special / hurry; if (++e.combo % 3 === 0) { go(6, 0.55); e.thrown = 0; } else { go(4, 0.95 / hurry); e.again = false; sfx('rise'); }
    } else if (look.d < 7 && e.attack <= 0) { go(1, 0.85 / hurry); addZone(e.x, e.z, d.slam, e.stateAt, d.dmg, e); }
  } else if (e.state === 1) { e.dx = e.dz = 0; setMarco(e.stateAt > 0.13 ? 'raise' : 'slam', e.stateAt > 0.13 ? 1.6 : 7); if (e.stateAt <= 0) { addQuake(e.x, e.z, d.quakeDmg); if (angry) e.second = 0.42; go(3, 0.9 / hurry); } }
  else if (e.state === 4) { // the lane follows Sheru until the last moment
    e.dx = e.dz = 0; setMarco('crouch', 1.2); if (e.stateAt > 0.28) { face(12); e.toX = Math.sin(e.yaw); e.toZ = Math.cos(e.yaw); }
    laneMesh.visible = true; laneMesh.position.set(e.x, 0.1, e.z); laneMesh.rotation.y = Math.atan2(e.toX, e.toZ); laneMesh.scale.set(4.6, 1, 34); laneMesh.material.opacity = 0.25 + 0.25 * Math.abs(Math.sin(e.stateAt * 14));
    if (Math.random() < dt * 25) burst(e.x - e.toX * 1.5, 0.2, e.z - e.toZ * 1.5, 2, 0xffffff, 5, 0.26);
    if (e.stateAt <= 0) { laneMesh.visible = false; go(2, 1.35); sfx('dash', 0); shake(0.4); }
  } else if (e.state === 2) {
    setMarco('bull', 1.6); e.dx = e.toX * d.charge; e.dz = e.toZ * d.charge; e.yaw = Math.atan2(e.toX, e.toZ); burst(e.x, 0.3, e.z, 1, 0xffffff, 5, 0.32); shake(0.03);
    const r = Math.hypot(e.x, e.z), out = (e.x * e.toX + e.z * e.toZ) / (r || 1), atTree = r < CONFIG.ARENA.treeRadius + d.radius + 0.5 && out < 0, atEdge = r > CONFIG.ARENA.radius + 1.5 && out > 0.2;
    if (atTree || atEdge) { // baited: this is the moment to hit him
      e.dx = e.dz = 0; go(5, d.dizzy); shake(0.9); sfx('boom', 0); hitstop(0.06); e.kx = -e.toX * 9; e.kz = -e.toZ * 9; burst(e.x + e.toX * 2, 3, e.z + e.toZ * 2, 40, atTree ? 0x2f9a3f : 0xffffff, 12, 0.32); if (atTree) { tree.shake = 1; tree.sqz = 1; }
      popup(e.x, 7.6, e.z, 'DIZZY! ×2', '#ffc93c', 38);
    } else if (e.stateAt <= 0) { if (angry && !e.again) { e.again = true; go(4, 0.55); } else go(3, 0.5); }
  } else if (e.state === 5) { e.dx = e.dz = 0; setMarco('dizzy', 0.7); if (e.stateAt <= 0) { go(0, 0); e.attack = 0.5; } }
  else if (e.state === 6) {
    e.dx = e.dz = 0; face(8); setMarco(e.stateAt > 0.2 ? 'lift' : 'toss', e.stateAt > 0.2 ? 1.5 : 4);
    if (e.stateAt <= 0.12 && !e.let) { e.let = true; throwCrate(e); } if (e.stateAt <= 0) { e.let = false; if (++e.thrown >= (angry ? 5 : 3)) go(3, 0.35); else go(6, 0.48 / hurry); }
  } else { e.dx = e.dz = 0; setMarco('slam', 0.9); if (e.second > 0 && (e.second -= dt) <= 0) { addQuake(e.x, e.z, d.quakeDmg); shake(0.5); sfx('boom', 0); } if (e.stateAt <= 0) { go(0, 0); e.attack = d.every; } }
}

/* ---- Cash tornado: real banknotes that circle Sheru, then blow outwards ---- */
const storm = { on: false, t: 0, out: -1, x: 0, z: 0 };

/* ---- Projectiles ---- */
function fireShot(x, y, z, target, dmg, spread, kind) {
  const s = shots.find(o => o.life <= 0);
  if (!s) return;
  const sp = CONFIG.GUN.speed * (chaos.on.gravity ? 0.7 : 1), t = Math.hypot(target.x - x, target.z - z) / sp;
  const dx = target.x + (target.vx + target.kx) * t - x, dz = target.z + (target.vz + target.kz) * t - z, a = Math.atan2(dx, dz) + spread, l = Math.hypot(dx, dz) || 1;
  s.life = 1.25; s.kind = kind; s.x = x; s.y = y; s.z = z; s.vx = Math.sin(a) * sp; s.vz = Math.cos(a) * sp; s.vy = (midY(target) - y) / (l / sp) + (kind ? 1 : 0);
  s.dmg = dmg; s.target = target; s.uid = target.uid; s.size = hero.scale * (0.85 + mods.damage * 0.2); s.spin = rand(TAU);
}
function aimTarget() {
  const cone = Math.cos(CONFIG.GUN.coneDeg * Math.PI / 180), range = CONFIG.GUN.range;
  let best = null, bestScore = 1e9;
  for (const e of enemies) {
    if (!e.active || e.ghost) continue;
    const dx = e.x - hero.x, dz = e.z - hero.z, d = Math.hypot(dx, dz), dot = (dx * hero.aimX + dz * hero.aimZ) / (d || 1);
    if (d > range || (!input.touch && dot < cone && d > CONFIG.GUN.closeRange)) continue;
    // Thumbs only steer: on touch Sheru picks the target himself, favouring whoever is close to him or to the tree.
    const score = input.touch ? d + Math.min(d, Math.hypot(e.x, e.z)) * 0.6 : hero.pointing ? d + (1 - dot) * 20 - (Math.hypot(e.x - aimPoint.x, e.z - aimPoint.z) < e.def.radius + 1.8 ? 12 : 0) // whoever is under the crosshair comes first
      : d * (1.6 - dot * 0.6); if (score < bestScore) { bestScore = score; best = e; }
  }
  return best;
}

/* ============================================================ SPAWNER / WAVES */
const wave = { duel: false, lull: 0, rising: 0, ending: 0, fifths: 5, // lull: a short breath before the shop opens. rising, ending: seconds until Sahur's entrance and the finale
  n: 0, phase: 'fight', queue: [], timer: 0, gates: [], boss: null, shop: 0, chosen: false };
const GATES = [0.5, 4.5, 8.5, 12.5].map(i => i / 16 * TAU);
// Before a duel or the finale: no chaos, no extras, no other songs. Unused giant time is refunded.
function quietStage() {
  endChaos(); chaos.timer = Math.max(chaos.timer, 6);
  if (giant.on) { giant.charge = 100 * Math.max(0, giant.left) / CONFIG.GIANT.duration; endGiant(); }
  for (const e of enemies) if (e.active) { e.active = false; aliveCount--; burst(e.x, 1, e.z, 10, 0xffffff, 6, 0.26); } // a duel means a duel
  for (const c of coins) if (c.life > 0) { c.life = 0; game.coins++; } // pocketed, so they do not block the view
  for (const list of [shots, popups]) for (const o of list) o.life = 0;
  clearSpecials(); // nothing may hang in the air while a scene plays
  stopClip('entry', 0.3); stopClip('sravanan', 0.3); hideAlly(); // his music, his moment
}
function startWave(n) {
  const W = CONFIG.WAVES, count = Math.min(W.max, W.base + n * W.perWave), boss = n % W.bossEvery === 0 ? 'santa' : n % W.bossEvery === W.naqliOn ? 'naqli' : n % W.bossEvery === W.marcoOn ? 'marco' : null;
  wave.n = n; wave.phase = 'fight'; wave.boss = null; wave.timer = 0.2; $('shop').hidden = true;
  wave.queue = []; wave.duel = false; wave.lull = 0.9; $('touch').classList.remove('shopping');
  for (let i = 0; i < (boss ? 0 : count); i++) {
    const r = Math.random(), deer = n >= 2 ? Math.min(0.28, 0.08 + n * 0.035) : 0, snow = n >= 2 ? Math.min(0.26, 0.1 + n * 0.025) : 0.1;
    wave.queue.push(r < deer ? 'reindeer' : r < deer + snow ? 'snowman' : 'elf');
  }
  wave.gates = n === 1 ? [0.75, -0.75] : shuffle([...GATES]).slice(0, Math.min(4, 1 + Math.ceil(n / 2)));
  if (boss) {
    quietStage(); const a = wave.gates[0], r = CONFIG.ARENA.spawnRadius;
    wave.boss = spawnEnemy(boss, Math.sin(a) * r, Math.cos(a) * r);
    if (!audio.clips[boss]) sfx('boss');
    if (CONFIG.BOSS_INTRO) startCutscene(wave.boss, a); else { shake(0.6); startDuel(); }
  }
  else { announce('Wave ' + n, pick(WAVE_LINES)); sfx('wave'); }
}
const WAVE_LINES = ['They brought their own fingers', 'Everything must go. Especially them.', 'The slop is restocking', 'Hostile takeover in progress', 'Terms and conditions are attacking', 'Now with 20% more antlers'];
// Every boss fight starts with full health and a surprise weapon that lasts until he is beaten.
const DUEL_WEAPONS = [['🎹', 'a falling grand piano', 58, 'explode', 2.4, 'B flat. Very flat.'], ['🗡️', 'a sword from a mall kiosk', 46, 'pierce', 1.5, 'Decorative. Mostly.'], ['🚀', 'a budget space program', 34, 'homing', 1.9, 'Launched under budget.'],
  ['🩴', "grandma's flying slipper", 38, 'boomerang', 1.5, 'It always comes back.'], ['🖥️', 'a golden RTX 5090', 48, 'chain_lightning', 1.7, 'Now with real thunder.'], ['🧊', 'the entire Arctic', 62, 'freeze', 2.6, 'Slightly used, still cold.'],
  ['🥟', 'one thousand momos', 30, 'bounce', 1.6, 'Steamed and fully weaponised.'], ['🪐', 'a second hand planet', 52, 'orbit', 5.2, 'Get close. Bring friends.'], ['🐐', 'a goat with a law degree', 60, 'pierce', 2, 'Objection! Sustained! Headbutt!'], ['🌶️', "the devil's chutney", 46, 'explode', 1.9, 'Milk will not help.']]
  .map(([emoji, label, damage, behavior, cooldown, quip]) => ({ emoji, label, damage, behavior, cooldown, quip }));
let lastDuelWeapon = null;
function startDuel() {
  wave.duel = true; wave.fifths = 5; hero.hp = CONFIG.DUEL.heroHp; hero.safe = 1;
  if (weapon.item) weapon.saved.push({ item: weapon.item, left: weapon.left }); // a paid order is put aside, not lost
  weapon.duel = lastDuelWeapon = pick(DUEL_WEAPONS.filter(w => w !== lastDuelWeapon)); equip(weapon.duel, 'Yours for this fight. ' + weapon.duel.quip);
}
function endDuel() {
  const paid = weapon.item !== weapon.duel; // an order bought during the fight carries on
  wave.boss = null; wave.duel = false; wave.lull = 1.2; weapon.duel = null; hero.safe = 2; clearSpecials(); if (!paid) resumeOrder();
  for (const z of zones) { z.life = 0; z.edge.visible = z.fill.visible = false; }
  clearBossAttacks();
}
function updateWaves(dt) {
  if (wave.phase === 'shop') {
    wave.shop -= dt;
    if (wave.shop <= 0) { if (!wave.chosen) choosePower(Math.random() * 3 | 0); startWave(wave.n + 1); }
    return;
  }
  if (wave.rising > 0) { if ((wave.rising -= dt) <= 0) raiseSahur(); return; }
  if (wave.ending > 0) { if ((wave.ending -= dt) <= 0) startFinale(); return; }
  wave.timer -= dt;
  if (wave.queue.length && wave.timer <= 0 && aliveCount < CONFIG.MAX_ENEMIES) {
    const W = CONFIG.WAVES, type = wave.queue.shift(), all = chaos.on.allsides;
    const a = all ? rand(TAU) : pick(wave.gates) + rand(-0.16, 0.16), r = wave.n === 1 ? CONFIG.ARENA.firstSpawnRadius : CONFIG.ARENA.spawnRadius - (all ? 9 : 0);
    const e = spawnEnemy(type, Math.sin(a) * r, Math.cos(a) * r);
    if (all || wave.n === 1) burst(e.x, 0.5, e.z, 10, 0xffffff, 6, 0.3);
    wave.timer = Math.max(W.minInterval, W.interval - wave.n * W.intervalStep) * (all ? 0.6 : 1) * (wave.n === 1 && wave.queue.length > 9 ? 0.4 : 1);
  }
  if (!wave.queue.length && aliveCount === 0 && !(game.dying > 0) && (wave.lull -= dt) <= 0) openShop();
}
const POWERS = [
  { ico: '🧲', name: 'Gold chain magnet', text: 'Coins fly to you from twice as far', apply: () => { mods.magnet *= 2; } },
  { ico: '👛', name: 'Bigger wallet', text: 'Every throw hits 30% harder', apply: () => { mods.damage *= 1.3; } },
  { ico: '🤲', name: 'Double throw', text: 'One more projectile per throw', apply: () => { mods.shots++; } },
  { ico: '👮', name: 'Mall security', text: 'A guard patrols the tree and throws donuts', can: () => mods.guards < guards.length, apply: hireGuard },
  { ico: '☕', name: 'Cutting chai', text: 'Throw 20% faster', apply: () => { mods.fire += 0.2; } },
  { ico: '👞', name: 'Italian shoes', text: 'Run 12% faster', apply: () => { mods.speed *= 1.12; } },
  { ico: '📜', name: 'Tree insurance', text: 'Heal the tree by 60 and raise max HP by 20', apply: () => { tree.maxHp += 20; tree.hp = Math.min(tree.maxHp, tree.hp + 60); } },
];
let offers = [];
function openShop() {
  wave.phase = 'shop'; wave.shop = CONFIG.WAVES.shopTime; wave.chosen = false; wave.boss = null;
  tree.hp = Math.min(tree.maxHp, tree.hp + CONFIG.TREE.regenPerShop);
  offers = shuffle(POWERS.filter(p => !p.can || p.can())).slice(0, 3);
  $('cards').replaceChildren(...offers.map((p, i) => {
    const b = document.createElement('button'); b.className = 'card';
    b.innerHTML = `<div class="ico">${p.ico}</div><b>${p.name}</b><span>${p.text}</span><kbd>${i + 1}</kbd>`; // static strings from POWERS only
    b.onclick = () => choosePower(i); return b;
  }));
  for (const p of popups) p.life = 0; $('banner').classList.remove('slam'); // clear the counter first
  $('cards').hidden = false; $('shop').hidden = false; $('touch').classList.add('shopping'); sfx('buy');
}
function choosePower(i) {
  if (game.state !== 'play' || game.paused || wave.phase !== 'shop' || wave.chosen || !offers[i]) return;
  wave.chosen = true; wave.shop = Math.min(wave.shop, 2.2); offers[i].apply(); $('cards').hidden = true; $('touch').classList.remove('shopping');
  announce(offers[i].name, 'Put it on the card'); sfx('buy'); burst(hero.x, 3, hero.z, 30, 0xffd23c, 9, 0.28);
}
function hireGuard() {
  const g = guards[mods.guards++];
  g.active = true; g.phase = mods.guards * TAU / 3; g.fire = 0.5; g.root.visible = true;
}

/* ---- Cutscenes ---- */
const BOSS_CARDS = {
  santa: { name: 'Uncanny Santa', text: "He sees you when you're shopping" },
  naqli: { name: 'Naqli Bhai', text: 'Certified pre-owned gangster' },
  marco: { name: 'Pacha Marco', text: 'Head of parking enforcement' },
  sahur: { name: 'Tung Tung Tung Sahur', text: 'He was in the box all along' },
};
const BOSS_BEATEN = { santa: ['Santa: acquired', 'He is your regional manager now'], naqli: ['Fake returned', 'There is only one Bhai'], marco: ['Marco: towed', 'He parked himself in the wrong league'], sahur: ['Timber!', 'But he is not lying down...'] };
const BOSS_ANGRY = { santa: 'NAUGHTY LIST!', naqli: 'FULL PRICE NOW!', marco: 'TOW HIM!', sahur: 'WAKE UP!!!' };
const CUTS = { boots: 0, face: 1.7, slam: 3.2, hero: 5.2, end: 6.7 }; // start of each shot, in seconds
const WALK_FROM = 43, WALK_TO = 35, LAND_AT = 29;
const SHERU_LINES = ['How much for the beard?', 'Wrap him. I will take two.', 'Nice sack. Is it for sale?', 'Bhai does not do refunds.', 'Ho ho... how much?'];
const cut = { on: false, t: 0, boss: null, angle: 0, landed: false, shot: '', kind: '', step: 0, name: '', text: '', foe: null, dx: 0, dz: 0, roll: 0 };
function startCutscene(boss, angle) {
  Object.assign(cut, { on: true, kind: boss.type, foe: null, t: 0, boss, angle, landed: false, shot: '' });
  document.body.classList.add('cut'); $('bossCard').className = boss.type; $('bossCard').children[0].textContent = BOSS_CARDS[boss.type].name; $('bossCard').children[1].textContent = BOSS_CARDS[boss.type].text; $('bars').classList.add('on'); $('hurt').style.opacity = ui.hurt = 0; $('banner').classList.remove('slam');
  // Sheru's close-up: look at him from Santa's side, unless that would put the camera inside the tree.
  let dx = Math.sin(angle) * LAND_AT - hero.x, dz = Math.cos(angle) * LAND_AT - hero.z, l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
  if (Math.hypot(hero.x + dx * 4, hero.z + dz * 4) < 7) { l = Math.hypot(hero.x, hero.z) || 1; dx = hero.x / l; dz = hero.z / l; }
  cut.dx = dx; cut.dz = dz; hero.vx = hero.vz = hero.y = 0; hero.scale = 1; // the shots are framed for his normal size
}
// Short scenes for Sheru himself. The world is frozen while they play.
const ENTRY = { face: 0, rise: 0.62, drop: 1.66, end: 1.82 };
const GROW = { wake: 0, grow: 0.8, stomp: 2.25, end: 3.35 }, GROW_AT = [0.8, 1.25, 1.7], GROW_TO = [1.35, 1.8, 2.3];
function startFilm(kind, name, text) {
  Object.assign(cut, { on: true, kind, t: 0, boss: null, landed: false, shot: '', step: 0, foe: null, dx: -Math.sin(cam.yaw), dz: -Math.cos(cam.yaw), name, text });
  document.body.classList.add('cut', 'film'); $('bars').classList.add('on'); $('banner').classList.remove('slam'); $('caption').textContent = ''; $('hurt').style.opacity = ui.hurt = 0;
  const card = $('bossCard'); card.className = kind; card.children[0].textContent = name; card.children[1].textContent = text;
  hero.dash = 0; hero.vx = hero.vz = 0; if (kind === 'entry') Object.assign(storm, { on: true, t: -ENTRY.rise, out: -1, x: hero.x, z: hero.z });
}
function poseSheru(lift, act, bow, twist, tremble) {
  hero.y = lift; hero.yaw = Math.atan2(cut.dx, cut.dz);
  heroRoot.position.set(hero.x + rand(-tremble, tremble), lift, hero.z + rand(-tremble, tremble)); heroRoot.rotation.set(0, hero.yaw + twist, rand(-tremble, tremble) * 0.6); heroRoot.scale.setScalar(hero.scale);
  heroPose.a.set(0, 0, act, 0); heroPose.b.set(0, bow, 1.4, 0);
}
function updateEntryFilm(dt) {
  const t = cut.t, E = ENTRY, shot = t < E.rise ? 'face' : t < E.drop ? 'rise' : 'drop';
  if (t >= E.end) { endCutscene(); return; }
  if (shot !== cut.shot) { cut.shot = shot; if (shot === 'rise') { $('bossCard').hidden = false; shake(0.5); sfx('grow'); ring(hero.x, hero.z, 9, 0xffc21a, 0.7); burst(hero.x, 0.3, hero.z, 26, 0xffffff, 9, 0.26); } if (shot === 'drop') sfx('dash', 0); }
  const k = clamp((t - E.rise) / (E.drop - E.rise), 0, 1), up = 3.4 * (1 - (1 - k) ** 3), fall = clamp((t - E.drop) / (E.end - E.drop), 0, 1);
  if (shot === 'face') poseSheru(0, 0, 0.34 - Math.min(1, t / 0.45) * 0.42, 0, 0); // head down, then a slow look up
  else poseSheru(up * (1 - fall * fall), shot === 'rise' ? 1.01 + Math.min(1, k * 2.4) : 1.8, shot === 'rise' ? -0.12 : 0.3, 0, 0);
  if (Math.random() < dt * 70) { const a = rand(TAU), r = rand(1, 4); burst(hero.x + Math.sin(a) * r, 0.2, hero.z + Math.cos(a) * r, 1, 0xffd23c, 1, 0.13, -9); } // gold dust floats up
}
// Sheru hits the snow, the boss celebrates, and only then does the game end.
const DEFEAT = { hit: 0, fall: 0.45, gloat: 1.15, end: 4.2 };
const GLOATS = { naqli: ['Like I said. The original.', 'I will keep the suit.', 'Send me the invoice.'], marco: ['No permit. No mercy.', 'Marco has validated your ticket.', 'The tree is parked here now.'], sahur: ['Tung. Tung. Tung. Goodnight.', 'You slept through your alarm.', 'I told you to wake up.'], santa: ['HO. HO. SOLD.', 'YOU ARE ON THE LIST NOW.', 'NO RETURNS. EVER.'] };
function startDefeat() {
  stopClip('entry', 0.4); stopClip('sravanan', 0.4); endGiant(); hero.scale = 1;
  const e = wave.boss; startFilm('outbid', 'Outbid', BOSS_CARDS[e.type].name + ' owns the North Pole now'); cut.foe = e;
  let dx = e.x - hero.x, dz = e.z - hero.z; const l = Math.hypot(dx, dz) || 1, gap = e.type === 'naqli' ? 5 : e.type === 'sahur' ? 9 : 7.5; dx /= l; dz /= l;
  if (Math.hypot(hero.x + dx * gap, hero.z + dz * gap) < CONFIG.ARENA.treeRadius + e.def.radius + 0.8) { const r = Math.hypot(hero.x, hero.z) || 1; dx = hero.x / r; dz = hero.z / r; }
  cut.dx = dx; cut.dz = dz; e.x = hero.x + dx * gap; e.z = hero.z + dz * gap; e.y = e.freeze = e.flash = e.bow = e.lag = e.run = 0; e.yaw = Math.atan2(-dx, -dz); e.state = 0;
}
function updateDefeatFilm(dt) {
  const t = cut.t, D = DEFEAT, e = cut.foe, shot = t < D.fall ? 'hit' : t < D.gloat ? 'fall' : 'gloat';
  if (t >= D.end) { endCutscene(); return; }
  if (shot !== cut.shot) { cut.shot = shot; if (shot === 'gloat') { $('bossCard').hidden = false; $('caption').textContent = BOSS_CARDS[e.type].name + ': "' + pick(GLOATS[e.type]) + '"'; } }
  const k = clamp((t - D.fall) / 0.45, 0, 1), down = k * k, bounce = k >= 1 ? Math.abs(Math.sin((t - D.fall - 0.45) * 9)) * Math.exp(-(t - D.fall - 0.45) * 5) * 0.22 : 0;
  poseSheru(down * 0.45 * hero.scale, k < 1 ? 1 + down * 0.7 : 1.5, shot === 'hit' ? 0.4 : -0.1, 0, shot === 'hit' ? 0.05 : 0);
  heroRoot.rotation.x = -(down - bounce) * 1.5; // flat on his back
  if (k >= 1 && !cut.landed) { cut.landed = true; shake(0.8); sfx('thud', 0); burst(hero.x - cut.dx * 1.5, 0.2, hero.z - cut.dz * 1.5, 40, 0xffffff, 9, 0.3); burst(hero.x, 0.6, hero.z, 30, 0xffd23c, 9, 0.2); }
  const beat = (t - D.gloat) * 5; e.phase += dt * 3; e.hand = 1;
  if (shot === 'gloat') { e.lunge = 0.7 + Math.sin(beat) * 0.3; if (e.type === 'marco') setMarco(Math.sin(beat * 0.5) > 0 ? 'flex' : 'raise'); if (e.type === 'sahur') setFigure(sahur, Math.sin(beat * 0.5) > 0 ? 'roar' : 'tilt'); e.y = Math.abs(Math.sin(beat * 0.6)) * 0.25; if (Math.random() < dt * 40) burst(e.x + rand(-4, 4), rand(5, 9), e.z + rand(-4, 4), 1, pick([0xff2438, 0xffc21a, 0x2a1a22]), 3, 0.22, 6); }
}
function updateGrowFilm(dt) {
  const t = cut.t, G = GROW, before = t - dt, shot = t < G.grow ? 'wake' : t < G.stomp ? 'grow' : 'stomp';
  if (t >= G.end) { endCutscene(); return; }
  if (shot !== cut.shot) { cut.shot = shot; $('caption').textContent = { wake: 'Somebody finished his milk...', grow: '', stomp: '' }[shot]; if (shot === 'wake') sfx('rise'); if (shot === 'stomp') sfx('dash', 0); }
  for (const beat of [0.12, 0.42, 0.62]) if (before < beat && t >= beat) { shake(0.35); sfx('thud', 0); ring(hero.x, hero.z, 4, 0xffe9a8, 0.35); }
  if (cut.step < 3 && t >= GROW_AT[cut.step]) { // each surge is bigger and louder
    cut.step++; shake(0.45 + cut.step * 0.17); sfx('grow', 0); ui.flash = 0.25 + cut.step * 0.1;
    ring(hero.x, hero.z, 5 + cut.step * 3, 0xffc21a, 0.6); burst(hero.x, 0.4, hero.z, 24 + cut.step * 10, 0xffffff, 9 + cut.step * 3, 0.34);
    for (let i = 0; i < 6; i++) { const a = rand(TAU), r = 4 + cut.step * 1.6; lightning(hero.x + Math.sin(a) * r, 0.2, hero.z + Math.cos(a) * r, hero.x, GROW_TO[cut.step - 1] * 1.8, hero.z); }
  }
  const since = cut.step ? t - GROW_AT[cut.step - 1] : 0, from = cut.step > 1 ? GROW_TO[cut.step - 2] : 1, to = cut.step ? GROW_TO[cut.step - 1] : 1, p = Math.min(1, since / 0.34);
  hero.scale = from + (to - from) * (1 + 2.2 * (p - 1) ** 3 + 1.2 * (p - 1) ** 2); // overshoots, then settles
  const hop = clamp((t - G.stomp) / 0.42, 0, 1), air = shot === 'stomp' ? Math.sin(hop * Math.PI) * 3.4 : 0;
  if (shot === 'stomp' && hop >= 1 && !cut.landed) { cut.landed = true; giantStomp(); $('bossCard').hidden = false; }
  if (shot === 'wake') poseSheru(0, 0, 0.3 - Math.sin(t * 9) * 0.05, 0, 0.02 + t * 0.05);
  else if (shot === 'grow') poseSheru(0, 1 + Math.min(1, (t - G.grow) * 2) * 0.75, -0.2 + (1 - p) * 0.35, 0, (1 - p) * 0.12);
  else poseSheru(air, cut.landed ? 1.002 + Math.max(0, 1 - (t - G.stomp - 0.42) * 2.4) : 2, cut.landed ? 0.22 * Math.exp(-(t - G.stomp - 0.42) * 4) : -0.15, 0, 0);
}
function giantStomp() {
  press(hero.x, hero.z, 0, 6); pinBoss();
  shake(1); sfx('boom', 0); ui.flash = 0.55;
  ring(hero.x, hero.z, 15, 0xffc21a, 0.8); ring(hero.x, hero.z, 10, 0xffffff, 0.55); burst(hero.x, 0.4, hero.z, 70, 0xffffff, 18, 0.46);
  blast(hero.x, hero.z, 13, 32 * CONFIG.GIANT.damage * mods.damage, 22);
}
function endCutscene(fight = true) {
  if (!cut.on) return;
  if (cut.kind === 'finale' && fight) { cut.t = Math.max(cut.t, END.stand); return; } // skipping goes to the last picture
  if (!cut.boss) {
    const { kind, landed } = cut; cut.on = false; document.body.classList.remove('cut', 'film'); $('bossCard').hidden = true; $('caption').textContent = ''; $('bars').classList.remove('on');
    hero.y = hero.vy = 0; hero.yaw = Math.atan2(-cut.dx, -cut.dz); hero.hips = 0; clock.last = performance.now();
    if (!fight) { storm.on = false; hideAlly(); return; }
    if (kind === 'ally') { hero.safe = Math.max(hero.safe, 1); if (!landed) sravananStrike(); if (ally.y > 0 || !allyRoot.visible) { ally.yaw = Math.atan2(cut.dx, cut.dz); ally.spin = ally.y = 0; poseAlly(); snapAlly(POSES.smash); } leaveAlly(); announce(...ally.done); return; }
    if (kind === 'outbid') { gameOver(); return; }
    if (kind === 'entry') { entryBlast(); return; }
    hero.scale = GROW_TO[2]; hero.safe = Math.max(hero.safe, 1); if (!landed) giantStomp();
    giant.left = CONFIG.GIANT.duration;
    return;
  }
  cut.on = false; const e = cut.boss;
  if (cut.foe?.active) { cut.foe.active = false; aliveCount--; }
  cut.foe = null; setMarco('stand');
  const at = e.type === 'sahur' ? BIRTH_AT : LAND_AT; husk.on = e.ghost = false; fireLight.intensity = 0;
  if (e.active) { e.x = Math.sin(cut.angle) * at; e.z = Math.cos(cut.angle) * at; e.y = e.vy = e.lunge = e.bow = e.lag = 0; e.timer = 2; }
  document.body.classList.remove('cut'); $('bars').classList.remove('on'); $('bossCard').hidden = true; $('caption').textContent = '';
  hero.yaw = Math.atan2(cut.dx, cut.dz); clock.last = performance.now();
  if (fight) startDuel();
}
// Naqli Bhai: a slow walk out of the dark, a face-off, and two lines of dialogue.
const FACEOFF = { walk: 0, chin: 2.3, card: 3.9, stand: 5.7, reply: 7.6, end: 9.4 };
const FACEOFF_LINES = [['I am the original.', 'Bhai, your price tag is showing.'], ['This city needs one Bhai.', 'Correct. Mind the door.'], ['I have better resolution.', 'And worse manners.'], ['Nobody can tell us apart.', 'My tailor can.']];
function updateFaceoff(dt) {
  const e = cut.boss, F = FACEOFF, t = cut.t, before = Math.floor(e.phase / Math.PI);
  if (t >= F.end) { endCutscene(); return; }
  const shot = t < F.chin ? 'walk' : t < F.card ? 'chin' : t < F.stand ? 'card' : t < F.reply ? 'stand' : 'reply', lines = FACEOFF_LINES[Math.floor(wave.n / CONFIG.WAVES.bossEvery) % FACEOFF_LINES.length];
  if (shot !== cut.shot) {
    cut.shot = shot;
    $('caption').textContent = { walk: 'There was only one Bhai. Then somebody copied him.', chin: 'Same face. Cheaper suit.', card: '', stand: 'Naqli Bhai: "' + lines[0] + '"', reply: 'Sheru Bhai: "' + lines[1] + '"' }[shot];
    $('bossCard').hidden = shot !== 'card';
    if (shot === 'card') { e.hand = -1; shake(0.8); sfx('boom'); ring(e.x, e.z, 14, 0xff2438, 1); ring(e.x, e.z, 9, 0xffc21a, 0.7); }
  }
  const near = shot === 'stand' || shot === 'reply', walk = Math.min(1, t / F.card), r = WALK_FROM - 12 * walk, inX = -Math.sin(cut.angle), inZ = -Math.cos(cut.angle);
  if (near) { e.x = hero.x + cut.dx * 4.4; e.z = hero.z + cut.dz * 4.4; e.yaw = Math.atan2(-cut.dx, -cut.dz); } // movie magic: he is suddenly right there
  else { e.x = -inX * r; e.z = -inZ * r; e.yaw = cut.angle + Math.PI; }
  e.run = damp(e.run, t < F.card ? 0.62 : 0, 9, dt); e.phase += dt * (t < F.card ? 5 : 1); e.bow = shot === 'chin' ? 0.12 : 0; e.lag = Math.sin(t * 1.6) * 0.012;
  if (shot === 'walk' && Math.floor(e.phase / Math.PI) !== before) { shake(0.2); sfx('thud'); }
  const flourish = shot === 'card' ? Math.max(0, Math.sin((t - F.card) * 3.4)) : 0; e.lunge = flourish;
  if (flourish > 0.4) for (let i = 0; i < 2; i++) burst(e.x + rand(-5, 5), rand(4, 8), e.z + rand(-5, 5), 1, i ? 0xff2438 : 0x2a1a22, 3, 0.24, 6);
  const flick = shot === 'reply' ? Math.max(0, Math.sin((t - F.reply - 0.7) * 4)) * (t < F.reply + 1.48 ? 1 : 0) : 0;
  hero.yaw = Math.atan2(cut.dx, cut.dz); heroRoot.position.set(hero.x, 0, hero.z); heroRoot.rotation.set(0, hero.yaw, 0); heroRoot.scale.setScalar(hero.scale);
  heroPose.a.set(0, 0, flick, Math.sin(t * 2) * 0.012); heroPose.b.set(-flick * 0.3 + Math.sin(t * 1.3) * 0.06, 0, 1.3, 0);
  if (flick > 0.5 && Math.random() < dt * 40) burst(hero.x + cut.dz * 1.1, 3, hero.z - cut.dx * 1.1, 1, 0x54d67a, 2.5, 0.13, 6);
}
// Pacha Marco: footsteps, one very brave elf, and a title that lands on the drop in his theme (5.65s).
const TICKET = { feet: 0, elf: 2.3, rise: 4.15, roar: 5.65, reply: 8.1, end: 10.1 };
const MARCO_LINES = ['I do not pay for parking. I buy the car park.', 'Bhai, that hat is two sizes too small.', 'Keep the ticket. I will frame it.', 'You towed my sleigh? Big mistake.'];
function updateTicket(dt) {
  const e = cut.boss, T = TICKET, t = cut.t, before = Math.floor(e.phase / Math.PI);
  if (t >= T.end) { endCutscene(); return; }
  const shot = t < T.elf ? 'feet' : t < T.rise ? 'elf' : t < T.roar ? 'climb' : t < T.reply ? 'roar' : 'reply', sinA = Math.sin(cut.angle), cosA = Math.cos(cut.angle);
  if (shot !== cut.shot) {
    cut.shot = shot;
    $('caption').textContent = { feet: 'Somebody parked a sleigh on the wrong lawn...', elf: '', climb: 'Pacha Marco: "Ticket. Please."', roar: '', reply: 'Sheru Bhai: "' + MARCO_LINES[Math.floor(wave.n / CONFIG.WAVES.bossEvery) % MARCO_LINES.length] + '"' }[shot];
    $('bossCard').hidden = shot !== 'roar';
    if (shot === 'elf') { cut.foe = spawnEnemy('elf', sinA * 33.2, cosA * 33.2); if (cut.foe) { cut.foe.yaw = cut.angle; cut.foe.run = 0; cut.foe.size = 1.15; } }
    if (shot === 'roar') { shake(1); ui.flash = 0.6; sfx('boom', 0); ring(e.x, e.z, 18, 0x8fd14f, 1); ring(e.x, e.z, 11, 0xffffff, 0.7); burst(e.x + sinA * -2, 0.4, e.z + cosA * -2, 90, 0xffffff, 17, 0.42); burst(e.x, 1, e.z, 40, 0x8fd14f, 14, 0.3); }
  }
  const r = t < T.elf ? 45 - 8 * (t / T.elf) : 37 - 1.2 * Math.min(1, (t - T.elf) / 0.6), walking = t < T.elf + 0.5;
  e.x = sinA * r; e.z = cosA * r; e.y = 0; e.yaw = cut.angle + Math.PI; e.run = damp(e.run, walking ? 1 : 0, 8, dt); e.phase += dt * (walking ? 5.4 : 0);
  if (walking && Math.floor(e.phase / Math.PI) !== before) { shake(0.5); sfx('thud', 0); burst(e.x, 0.15, e.z, 14, 0xffffff, 6, 0.2); }
  const f = cut.foe, hit = T.elf + 1.12;
  if (shot === 'elf') { // the elf holds up six fingers. Marco counts them, then posts him to the moon
    setMarco(t < hit - 0.3 ? 'stand' : t < hit - 0.05 ? 'windup' : 'slap', t < hit - 0.05 ? 1.6 : 6);
    if (f?.active) {
      if (t < hit) { f.phase += dt * 5; f.lunge = 0.75 + Math.sin(t * 16) * 0.15; }
      else { if (!cut.landed) { cut.landed = true; shake(0.7); hitstop(0.05); sfx('hit', 0); sfx('dash', 0); burst(f.x, 1.5, f.z, 24, 0xffd23c, 11, 0.26); } const k = t - hit; f.y = 1 + k * 34; f.x += cosA * 26 * dt; f.z += -sinA * 26 * dt; f.phase += dt * 40; f.yaw += dt * 20; if (k > 0.62) { ring(f.x, f.z, 3, 0xffffff, 0.35, f.y); f.active = false; aliveCount--; } }
    }
  } else if (shot === 'climb') setMarco(t < T.roar - 0.42 ? 'knuckles' : t < T.roar - 0.1 ? 'raise' : 'slam', t < T.roar - 0.42 ? 1 : t < T.roar - 0.1 ? 2.6 : 7);
  else if (shot === 'roar') setMarco(t < T.roar + 0.45 ? 'slam' : 'flex', t < T.roar + 0.45 ? 5 : 1.2); else setMarco('stand');
  const flick = shot === 'reply' ? Math.max(0, Math.sin((t - T.reply - 0.7) * 4)) * (t < T.reply + 1.48 ? 1 : 0) : 0;
  poseSheru(0, flick, 0, -flick * 0.3, 0); if (flick > 0.5 && Math.random() < dt * 40) burst(hero.x + cut.dz * 1.1, 3, hero.z - cut.dx * 1.1, 1, 0x54d67a, 2.5, 0.13, 6);
}
function updateCutscene(dt) {
  if (cut.boss?.type === 'marco') { cut.t += dt; game.time += dt; updateTicket(dt); return; }
  if (cut.boss?.type === 'sahur') { cut.t += dt; game.time += dt; updateBirth(dt); return; }
  if (!cut.boss) { cut.t += dt; if (cut.kind === 'entry') updateEntryFilm(dt); else if (cut.kind === 'ally') updateAllyFilm(dt); else if (cut.kind === 'outbid') updateDefeatFilm(dt); else if (cut.kind === 'finale') updateFinale(dt); else updateGrowFilm(dt); return; }
  if (cut.boss.type === 'naqli') { cut.t += dt; game.time += dt; updateFaceoff(dt); return; }
  const e = cut.boss, before = Math.floor(e.phase / Math.PI); cut.t += dt; game.time += dt;
  const t = cut.t, shot = t < CUTS.face ? 'boots' : t < CUTS.slam ? 'face' : t < CUTS.hero ? 'slam' : 'hero';
  if (t >= CUTS.end) { endCutscene(); return; }
  if (shot !== cut.shot) {
    cut.shot = shot;
    if (shot === 'boots') $('caption').textContent = 'Meanwhile, past the food court...';
    if (shot === 'face') { $('caption').textContent = 'He knows you were sleeping. He never sleeps.'; sfx('zap'); }
    if (shot === 'slam') { $('caption').textContent = ''; sfx('dash'); }
    if (shot === 'hero') { $('bossCard').hidden = true; $('caption').textContent = 'Sheru Bhai: "' + SHERU_LINES[(wave.n / CONFIG.WAVES.bossEvery - 1) % SHERU_LINES.length] + '"'; }
  }
  const walk = Math.min(1, t / CUTS.slam), jump = clamp((t - CUTS.slam - 0.15) / 0.6, 0, 1);
  const r = WALK_FROM + (WALK_TO - WALK_FROM) * walk + (LAND_AT - WALK_TO) * jump;
  e.x = Math.sin(cut.angle) * r; e.z = Math.cos(cut.angle) * r; e.yaw = cut.angle + Math.PI; e.y = Math.sin(jump * Math.PI) * 5;
  e.run = damp(e.run, t < CUTS.slam ? 1 : 0, 10, dt); e.phase += dt * (t < CUTS.slam ? 5.2 : 1.5);
  if (t < CUTS.slam && Math.floor(e.phase / Math.PI) !== before) { shake(0.42); sfx('thud'); burst(e.x, 0.2, e.z, 22, 0xffffff, 7, 0.16); }
  e.bow = shot === 'face' ? 0.16 + Math.sin(t * 2) * 0.05 : shot === 'slam' && !cut.landed ? -0.25 : damp(e.bow, 0, 5, dt);
  e.lunge = cut.landed ? Math.max(0, 1 - (t - CUTS.slam - 0.75) * 0.7) : jump;
  if (jump >= 1 && !cut.landed) {
    cut.landed = true; shake(1); sfx('boom'); $('bossCard').hidden = false;
    ring(e.x, e.z, 17, 0xff3b4f, 0.9); ring(e.x, e.z, 11, 0xd42bd0, 0.65);
    burst(e.x, 0.4, e.z, 60, 0xffffff, 16, 0.45); burst(e.x, 5, e.z, 26, 0xd42bd0, 12, 0.36); burst(e.x, 5, e.z, 26, 0x35e0ff, 12, 0.36);
  }
  // Sheru stands his ground, then flicks some cash at the camera.
  const flick = shot === 'hero' ? Math.max(0, Math.sin((t - CUTS.hero - 0.5) * 4.2)) * (t < CUTS.hero + 1.25 ? 1 : 0) : 0;
  hero.yaw = Math.atan2(cut.dx, cut.dz); heroRoot.position.set(hero.x, 0, hero.z); heroRoot.rotation.set(0, hero.yaw, 0); heroRoot.scale.setScalar(hero.scale);
  heroPose.a.set(0, 0, flick, Math.sin(t * 2) * 0.012); heroPose.b.set(-flick * 0.3 + Math.sin(t * 1.3) * 0.08, 0, 1.3, 0);
  if (flick > 0.5 && Math.random() < dt * 40) burst(hero.x + cut.dz * 1.1, 3, hero.z - cut.dx * 1.1, 1, 0x54d67a, 2.5, 0.13, 6);
}
function cutsceneCamera(rdt) {
  const e = cut.boss || hero, t = cut.t, inX = -Math.sin(cut.angle), inZ = -Math.cos(cut.angle), sideX = inZ, sideZ = -inX;
  const set = (ahead, side, y, lookY, fov, roll) => { cam.pos.set(e.x + inX * ahead + sideX * side, y, e.z + inZ * ahead + sideZ * side); cam.look.set(e.x, lookY, e.z); view(fov, roll); };
  const view = (fov, roll) => { camera.fov = camera.aspect < 1 ? Math.min(85, fov * 1.45) : fov; camera.updateProjectionMatrix(); cut.roll = roll; };
  const F = FACEOFF, H = CONFIG.MODELS.naqli.height, closeUp = k => { const d = (4.1 - k * 0.8) * hero.scale, h = hero.scale; cam.pos.set(hero.x + cut.dx * d - cut.dz * 1.3, 2 * h, hero.z + cut.dz * d + cut.dx * 1.3); cam.look.set(hero.x, 2.3 * h, hero.z); view(42, 0.03); };
  // Sheru's own scenes stay on the side the player was already watching from, so nobody loses their bearings.
  const orbit = (turn, dist, y, lookY, fov, roll, snap) => { const c = Math.cos(turn), n = Math.sin(turn), ox = cut.dx * c + cut.dz * n, oz = cut.dz * c - cut.dx * n; _v.set(hero.x + ox * dist, y, hero.z + oz * dist); cam.pos.lerp(_v, 1 - Math.exp(-snap * rdt)); _v.set(hero.x, lookY, hero.z); cam.look.lerp(_v, 1 - Math.exp(-snap * rdt)); view(fov, roll); };
  const around = (turn, dist, y, lookY, fov, roll, snap) => { // same idea, centred on Sravanan
    const c = Math.cos(turn), n = Math.sin(turn); _v.set(ally.x + (cut.dx * c + cut.dz * n) * dist, y, ally.z + (cut.dz * c - cut.dx * n) * dist); const r = Math.hypot(_v.x, _v.z); if (r > 37) { _v.x *= 37 / r; _v.z *= 37 / r; }
    cam.pos.lerp(_v, 1 - Math.exp(-snap * rdt)); _v.set(ally.x, lookY, ally.z); cam.look.lerp(_v, 1 - Math.exp(-snap * rdt)); view(fov, roll);
  };
  const size = hero.scale;
  if (cut.kind === 'sahur') birthCamera(view); else if (cut.kind === 'finale') finaleCamera(view);
  else if (cut.kind === 'marco') {
    const T = TICKET, M = CONFIG.MARCO.height;
    if (cut.shot === 'feet') { const k = t / T.elf; set(8.5 - k * 3, 1.9 - k * 0.8, 0.4 + k * 0.15, 0.8 + k * k * 1.6, 44, 0.05); }
    else if (cut.shot === 'elf') { const k = t - T.elf; cam.pos.set(e.x + inX * 1.6 + sideX * -9.5, 1.9, e.z + inZ * 1.6 + sideZ * -9.5); cam.look.set(e.x + inX * 1.7, 2.5 + Math.max(0, k - 1.15) * 5, e.z + inZ * 1.7); view(48, 0); }
    else if (cut.shot === 'climb') { const k = (t - T.rise) / (T.roar - T.rise), q = k * k * (3 - 2 * k); set(6.4 - q * 0.6, -1.1 + q * 0.7, 0.8 + q * 3.6, 1.4 + q * (M * 0.87 - 1.4), 42, -0.05 + q * 0.05); }
    else if (cut.shot === 'roar') { const k = (t - T.roar) / (T.reply - T.roar); set(9.5 + k * 2.5, 1.6 - k * 2, 0.9, M * 0.58, 54, 0); }
    else closeUp((t - T.reply) / (T.end - T.reply));
  } else if (cut.kind === 'ally') {
    const A = ARRIVE, p = (from, to) => clamp((t - from) / (to - from), 0, 1), soft = k => k * k * (3 - 2 * k);
    if (cut.shot === 'call') orbit(-0.35 + t * 0.12, (4.2 - t * 0.5) * size, 1.5 * size, 2.55 * size, 42, 0.04, 12);
    else if (cut.shot === 'fall') around(0.5, 9.5, 0.7, Math.min(ally.y + 2, 15), 60, -0.06, 26);
    else if (cut.shot === 'land') around(0.5 - p(A.land, A.rise) * 0.35, 7.2, 0.75, 1.7, 50, -0.04, 14);
    else if (cut.shot === 'rise') { const k = soft(p(A.rise, A.brag)); around(0.15 - k * 0.4, 7.2 - k * 1.4, 0.8 + k * 1.7, 1.8 + k * 1.3, 48, 0.02, 9); }
    else if (cut.shot === 'brag') { const k = p(A.brag, A.wind); around(-0.25 + k * 0.16, 4.7 - k * 0.6, 3.4, 3.5, 44, 0.03, 9); }
    else if (cut.shot === 'wind') around(-0.3, 10, 2.4, 2.4, 54, 0, 8);
    else if (cut.shot === 'whirl') { const k = p(A.whirl, A.leap); around(-0.3 + k * 0.7, 9 + k * 1.5, 2.2 + k * 1.6, 2.5, 58, 0.05, 9); }
    else if (cut.shot === 'leap') around(0.4, 9, 0.9, 2.2 + ally.y * 0.9, 50, -0.05, 14);
    else { const k = soft(p(A.smash, A.end)); around(0.4 - k * 0.4, 8.5 + k * 13, 1.5 + k * 7.5, 1.9 + k * 1.8, 60, 0, 9); }
  } else if (cut.kind === 'entry') {
    const k = clamp((t - ENTRY.rise) / (ENTRY.drop - ENTRY.rise), 0, 1);
    if (cut.shot === 'face') orbit(0.35 - t * 0.25, (3.9 - t * 0.9) * size, 1.9 * size, 2.5 * size, 38, -0.06, 17);
    else if (cut.shot === 'rise') orbit(0.35 + k * k * (3 - 2 * k) * (TAU - 0.2), (5.6 + k * 1.6) * size, 0.8 + k * 1.6, hero.y + 1.7 * size, 56, 0.08 * Math.sin(k * Math.PI), 34);
    else orbit(0, 11 * size, 3.2, 1.6, 66, 0, 26);
  } else if (cut.kind === 'outbid') { // from the snow beside Sheru, looking up at the winner
    const f = cut.foe, tall = heightOf(f.type), k = clamp((t - DEFEAT.gloat) / 1.2, 0, 1), side = cut.shot === 'hit' ? 3.4 : 2.6 - k * 0.8, back = 4.6 - k * 1.6;
    _v.set(hero.x - cut.dx * back - cut.dz * side, 1.5 - k * 0.6, hero.z - cut.dz * back + cut.dx * side); cam.pos.lerp(_v, 1 - Math.exp(-9 * rdt));
    _v.set(hero.x + (f.x - hero.x) * (0.45 + k * 0.45), 1.3 + k * (tall * 0.55 - 1.3), hero.z + (f.z - hero.z) * (0.45 + k * 0.45)); cam.look.lerp(_v, 1 - Math.exp(-9 * rdt)); view(54, -0.05 * k);
  } else if (cut.kind === 'giant') {
    if (cut.shot === 'wake') orbit(-0.3 + t * 0.2, 3.9 - t * 1.2, 2.1, 2.5, 38, 0.05, 15);
    else if (cut.shot === 'grow') orbit(-0.15 + (t - GROW.grow) * 0.28, 4 + size * 1.7, 0.35, size * 1.75, 60, -0.06, 13); // from the floor, looking up
    else orbit(0.25 - (t - GROW.stomp) * 0.18, 15 - (t - GROW.stomp) * 1.5, 1.5, 3.6 + hero.y * 0.4, 52, 0, 16);
  } else if (cut.shot === 'walk') { const k = t / F.chin; set(10 - k * 3, 1.6 - k, 0.5 + k * 0.4, 1.3 + k * 1.1, 36, 0.03); }
  else if (cut.shot === 'chin') { const k = (t - F.chin) / (F.card - F.chin); set(3.5 - k * 0.7, -1.2 + k * 1.9, H * 0.68, H * 0.87, 38, -0.08 + k * 0.1); }
  else if (cut.shot === 'card') { const k = (t - F.card) / (F.stand - F.card); set(9 + k * 1.5, 1.5 - k * 1.5, 1, H * 0.62, 46, 0); }
  else if (cut.shot === 'stand') { // side-on two-shot, from whichever side is further from the tree
    const k = (t - F.stand) / (F.reply - F.stand), mx = hero.x + cut.dx * 2.2, mz = hero.z + cut.dz * 2.2, away = -cut.dz * mx + cut.dx * mz > 0 ? 1 : -1, d = (7.4 - k * 1.1) * Math.max(1, hero.scale * 0.8);
    cam.pos.set(mx - cut.dz * away * d + cut.dx * (k - 0.5), 1.7, mz + cut.dx * away * d + cut.dz * (k - 0.5)); cam.look.set(mx, 2.2, mz); view(42, 0);
  }
  else if (cut.shot === 'reply') closeUp((t - F.reply) / (F.end - F.reply));
  else if (cut.shot === 'boots') { const k = t / CUTS.face; set(9 - k * 2.5, 2.6 - k * 0.6, 0.45 + k * 0.3, 1.1 + k * k * 2.6, 46, -0.05); }
  else if (cut.shot === 'face') { const k = (t - CUTS.face) / (CUTS.slam - CUTS.face); set(7.4 - k * 2.6, 2.4 - k * 3.2, 4.6 + k * 0.5, 5.4, 44 - k * 8, 0.1 - k * 0.16); }
  else if (cut.shot === 'slam') { const k = (t - CUTS.slam) / (CUTS.hero - CUTS.slam), x = Math.sin(cut.angle) * LAND_AT, z = Math.cos(cut.angle) * LAND_AT; cam.pos.set(x + inX * (13 + k * 2) + sideX * (3 - k * 2), 1.3, z + inZ * (13 + k * 2) + sideZ * (3 - k * 2)); cam.look.set(x, 4.6 + e.y * 0.35, z); view(52, 0); }
  else { const k = (t - CUTS.hero) / (CUTS.end - CUTS.hero), d = (4.4 - k * 0.9) * hero.scale, h = hero.scale; cam.pos.set(hero.x + cut.dx * d - cut.dz * 0.9, 1.9 * h, hero.z + cut.dz * d + cut.dx * 0.9); cam.look.set(hero.x, 2.25 * h, hero.z); view(44, 0.04); }
  game.trauma = Math.max(0, game.trauma - rdt * 1.9);
  const k = game.trauma * game.trauma * 0.55, w = game.real * 38;
  camera.position.set(cam.pos.x + Math.sin(w) * k, Math.max(0.3, cam.pos.y + Math.sin(w * 1.31 + 2) * k), cam.pos.z + Math.sin(w * 0.87 + 4) * k);
  camera.lookAt(cam.look); camera.rotateZ(cut.roll);
}

/* ============================================================ THE FINALE CAST
   Sahur and Tiger share one small skeleton system: named poses, springs between them, and two-bone arms and legs.
   Positions are fractions of the figure's height, facing +Z. */
const SAHUR_JOINTS = { // matches the bones in sahur.glb
  hips: [null, 0, 0.446, 0], spine: ['hips', 0, 0.51, 0], chest: ['spine', 0, 0.585, 0], head: ['chest', 0, 0.655, 0],
  armR: ['chest', -0.1088, 0.5636, -0.0005], foreR: ['armR', -0.1262, 0.447, -0.0154], handR: ['foreR', -0.1294, 0.3854, -0.0141], bat: ['handR', -0.1256, 0.3492, 0.0119], armL: ['chest', 0.1073, 0.5781, 0.0091], foreL: ['armL', 0.136, 0.4629, 0.0078], handL: ['foreL', 0.146, 0.4024, 0.0149],
  thighR: ['hips', -0.0507, 0.4324, -0.0055], shinR: ['thighR', -0.0384, 0.262, 0.0002], footR: ['shinR', -0.0193, 0.0719, -0.022], thighL: ['hips', 0.0516, 0.4279, 0.0029], shinL: ['thighL', 0.0653, 0.2648, 0.0521], footL: ['shinL', 0.0819, 0.0734, 0.0426],
};
const TIGER_JOINTS = { // matches the bones in tiger.glb; the launcher (gun) is always built in code
  hips: [null, 0, 0.53, -0.015], spine: ['hips', 0, 0.6, -0.01], chest: ['spine', 0, 0.69, -0.01], neck: ['chest', 0, 0.825, -0.012], head: ['neck', 0, 0.865, 0],
  armR: ['chest', -0.104, 0.787, -0.03], foreR: ['armR', -0.142, 0.63, -0.032], handR: ['foreR', -0.157, 0.49, 0.02], armL: ['chest', 0.104, 0.787, -0.026], foreL: ['armL', 0.143, 0.63, -0.018], handL: ['foreL', 0.15, 0.49, 0.038],
  thighR: ['hips', -0.057, 0.5, -0.012], shinR: ['thighR', -0.08, 0.285, -0.022], footR: ['shinR', -0.108, 0.05, -0.035], thighL: ['hips', 0.057, 0.5, -0.012], shinL: ['thighL', 0.072, 0.285, -0.02], footL: ['shinL', 0.088, 0.05, -0.033],
  gun: [null, 0, 0, 0],
};
const SAHUR_POSES = { // bat: which way it points
  stand:  { hips: [0, -0.012, 0], hipR: [0, 0, 0], spine: [0.03, 0, 0], chest: [0.02, 0, 0], head: [0, 0, 0], wr: [-0.2, 0.43, 0.07], wl: [0.2, 0.42, 0.05], pr: [-1, 0, -0.6], pl: [1, 0, -0.6], fr: [-0.05, 0.072, -0.02], fl: [0.06, 0.072, 0.02], bat: [-0.1, 0.25, 0.96] },
  raise:  { hips: [0, 0.01, -0.02], spine: [-0.12, 0, 0], chest: [-0.22, 0.12, 0], head: [0.2, 0, 0], wr: [-0.13, 0.74, 0.01], wl: [0.19, 0.68, 0.08], pr: [-1, 0, 0.2], bat: [0.1, 0.55, -0.83] },
  slam:   { hips: [0, -0.08, 0.03], hipR: [0.15, 0, 0], spine: [0.32, 0, 0], chest: [0.35, -0.1, 0], head: [-0.35, 0, 0], wr: [-0.06, 0.41, 0.2], wl: [0.12, 0.42, 0.19], fr: [-0.09, 0.072, -0.1], fl: [0.1, 0.072, 0.07], bat: [0.05, -0.5, 0.86] },
  stuck:  { hips: [0, -0.09, -0.02], hipR: [0.2, 0, 0], spine: [0.25, 0, 0], chest: [0.2, 0, 0], head: [0.15, 0, 0.25], wr: [-0.05, 0.36, 0.21], wl: [0.03, 0.37, 0.21], fr: [-0.1, 0.072, 0.02], fl: [0.11, 0.072, -0.03], bat: [0, -0.62, 0.78] },
  crouch: { hips: [0, -0.1, -0.03], hipR: [0.3, 0, 0], spine: [0.3, -0.2, 0], chest: [0.2, -0.45, 0], head: [-0.4, 0.55, 0], wr: [-0.25, 0.5, -0.08], wl: [0.12, 0.42, 0.18], fr: [-0.07, 0.072, -0.15], fl: [0.08, 0.072, 0.07], bat: [-0.4, 0.45, -0.8] },
  sprint: { hips: [0, -0.04, 0.02], hipR: [0.2, 0, 0], spine: [0.22, 0, 0], chest: [0.15, -0.2, 0], head: [-0.4, 0.15, 0], wr: [-0.26, 0.53, -0.06], wl: [0.24, 0.52, -0.04], bat: [-0.35, 0.2, -0.92] },
  windup: { spine: [0, -0.35, 0], chest: [-0.05, -0.65, 0], head: [0, 0.85, 0], wr: [-0.24, 0.62, -0.07], wl: [0.1, 0.52, 0.18], bat: [-0.6, 0.45, -0.66] },
  throw:  { hips: [0, -0.03, 0.03], spine: [0.15, 0.3, 0], chest: [0.12, 0.5, 0], head: [-0.1, -0.6, 0], wr: [0.0, 0.58, 0.2], wl: [0.24, 0.46, -0.05], fr: [-0.08, 0.072, -0.08], fl: [0.08, 0.072, 0.08], bat: [0.5, 0, 0.86] },
  await:  { chest: [-0.05, 0.2, 0], head: [0, -0.1, 0.1], wr: [-0.13, 0.62, 0.17], wl: [0.2, 0.45, 0.06], bat: [0, 0.3, 0.95] },
  poke:   { hips: [0, -0.08, 0], spine: [0.1, 0, 0], head: [0.3, 0, 0], wr: [-0.07, 0.72, 0.09], wl: [0.12, 0.5, 0.12], pr: [-1, 0, 0.3], bat: [0, 1, 0.08] },
  burst:  { hips: [0, 0.02, 0], spine: [-0.12, 0, 0], chest: [-0.28, 0, 0], head: [-0.2, 0, 0], wr: [-0.25, 0.7, 0], wl: [0.26, 0.69, 0], pr: [-1, -0.4, 0], pl: [1, -0.4, 0], fr: [-0.11, 0.13, -0.08], fl: [0.12, 0.15, 0.03], bat: [-0.45, 0.88, 0.1] },
  roar:   { hips: [0, -0.02, 0], spine: [-0.12, 0, 0], chest: [-0.28, 0, 0], head: [-0.2, 0, 0], wr: [-0.25, 0.7, 0], wl: [0.26, 0.69, 0], pr: [-1, -0.4, 0], pl: [1, -0.4, 0], fr: [-0.11, 0.072, -0.05], fl: [0.12, 0.072, 0.03], bat: [-0.45, 0.88, 0.1] },
  tilt:   { hips: [0, -0.015, 0], chest: [0.05, 0, 0.05], head: [0.12, 0, 0.55], wr: [-0.17, 0.42, 0.08], wl: [0.17, 0.41, 0.03], bat: [0, -0.7, 0.7] },
  kneel:  { hips: [0, -0.2, -0.02], hipR: [0.15, 0, 0], spine: [0.25, 0, 0], chest: [0.25, 0, 0.08], head: [0.35, 0, 0.12], wr: [-0.12, 0.38, 0.17], wl: [0.16, 0.24, 0.16], fr: [-0.07, 0.072, -0.19], fl: [0.08, 0.072, 0.11], bat: [0, -0.86, 0.5] },
  flail:  { spine: [-0.25, 0, 0], chest: [-0.3, 0, 0], head: [-0.4, 0, 0.3], wr: [-0.24, 0.66, 0.1], wl: [0.25, 0.66, 0.1], fr: [-0.13, 0.2, 0.15], fl: [0.14, 0.16, 0.18], bat: [-0.8, 0.5, 0.3] },
};
const TIGER_POSES = { // gun: where the launcher is, dir: where it points, hold: 1 puts the left hand on it too. The right hand never lets go
  stand:   { hips: [0, 0, 0], hipR: [0, 0, 0], spine: [0, 0, 0], chest: [-0.03, 0, 0], head: [0, 0, 0], wr: [-0.11, 0.77, 0.075], wl: [0.165, 0.485, 0.04], pr: [-0.45, -1, -0.1], pl: [1, 0, -0.7], fr: [-0.07, 0.05, -0.02], fl: [0.07, 0.05, 0.02], gun: [-0.1, 0.875, -0.03], dir: [0.05, 0.3, 0.95], hold: [0, 0, 0] },
  glasses: { chest: [-0.05, 0, 0], head: [0.12, 0, 0], wl: [0.115, 0.875, 0.115], pl: [1, -1, -0.2] },
  aim:     { hips: [0, -0.03, 0.01], hipR: [0, -0.25, 0], spine: [0.04, -0.1, 0], chest: [0.04, -0.15, 0], head: [0.03, 0.4, -0.08], wr: [-0.105, 0.745, 0.145], pr: [-0.5, -1, 0], wl: [-0.035, 0.785, 0.215], pl: [0.5, -1, 0], fr: [-0.1, 0.05, -0.13], fl: [0.07, 0.05, 0.12], gun: [-0.1, 0.875, 0.05], dir: [0, 0.06, 1], hold: [1, 0, 0] },
  recoil:  { hips: [0, -0.04, -0.04], hipR: [0, -0.25, 0], spine: [-0.12, -0.1, 0], chest: [-0.15, -0.15, 0], head: [0.05, 0.4, 0], wr: [-0.105, 0.77, 0.06], pr: [-0.5, -1, 0], wl: [-0.035, 0.86, 0.13], pl: [0.5, -1, 0], fr: [-0.1, 0.05, -0.16], fl: [0.07, 0.05, 0.12], gun: [-0.1, 0.9, -0.04], dir: [0, 0.35, 0.94], hold: [1, 0, 0] },
  proud:   { chest: [-0.07, 0, 0], head: [-0.04, 0.12, 0], wl: [0.125, 0.52, 0.05], pl: [1, 0, -0.5], fr: [-0.075, 0.05, 0.01], fl: [0.085, 0.05, 0.02], gun: [-0.1, 0.88, -0.03], dir: [0.02, 0.5, 0.87] },
};
const FIGURE_SPRING = { hips: [170, 0.75], hipR: [140, 0.85], spine: [120, 0.75], chest: [110, 0.7], head: [90, 0.55], wr: [160, 0.65], wl: [130, 0.65], pr: [60, 1], pl: [60, 1], fr: [240, 0.95], fl: [240, 0.95], bat: [150, 0.55], gun: [150, 0.8], dir: [130, 0.7], hold: [90, 1] };
function makeFigure(joints, height, poses, held) {
  const f = { root: new THREE.Group(), body: new THREE.Group(), height, poses, held: held && new THREE.Vector3(...held).normalize(), rig: { joints, rest: {}, bones: {}, q: {}, p: {} }, cur: {}, vel: {}, gait: {}, skin: null, pose: 'stand', force: 1, on: false, film: false, x: 0, y: 0, z: 0, yaw: 0, tilt: 0, run: 0, phase: 0, flash: 0, frozen: false };
  for (const k in joints) { f.rig.rest[k] = new THREE.Vector3(...joints[k].slice(1)); f.rig.q[k] = new THREE.Quaternion(); f.rig.p[k] = new THREE.Vector3(); }
  for (const k in poses.stand) { f.cur[k] = [...poses.stand[k]]; f.vel[k] = [0, 0, 0]; f.gait[k] = [0, 0, 0]; }
  f.body.scale.setScalar(height); f.root.add(f.body); f.root.visible = false; f.root.rotation.order = 'YXZ'; scene.add(f.root);
  return f;
}
function installFigure(f, object, find) { f.body.clear(); f.body.add(object); for (const k in f.rig.joints) f.rig.bones[k] = find(k); }
const setFigure = (f, pose, force = 1) => { f.pose = pose; f.force = force; };
function snapFigure(f, pose) { setFigure(f, pose); for (const k in f.poses.stand) { const to = f.poses[pose][k] || f.poses.stand[k]; for (let i = 0; i < 3; i++) { f.cur[k][i] = to[i]; f.vel[k][i] = 0; } } }
function animateFigure(f, dt) {
  f.root.visible = f.on; if (!f.on || dt <= 0) return;
  const base = f.poses[f.pose], B = f.poses.stand, h = f.frozen ? dt * 0.05 : dt; let pose = base;
  if (f.run > 0.05) { // legs swing under whatever the arms are doing
    const L = f.gait, run = f.run, s = Math.sin(f.phase), c = Math.cos(f.phase), get = k => base[k] || B[k], sway = f.pose === 'sprint' || f === tiger ? 0 : 0.05;
    for (const [k, sign] of [['fr', 1], ['fl', -1]]) { L[k][0] = B[k][0]; L[k][1] = B[k][1] + Math.max(0, c * sign) * 0.09 * run; L[k][2] = s * sign * 0.14 * run; }
    L.hips[0] = c * 0.015 * run; L.hips[1] = get('hips')[1] - Math.abs(s) * 0.022 * run; L.hips[2] = get('hips')[2]; L.hipR[0] = get('hipR')[0]; L.hipR[1] = get('hipR')[1] - s * 0.14 * run; L.hipR[2] = c * 0.05 * run;
    const wl = get('wl'), wr = get('wr'); L.wl[0] = wl[0]; L.wl[1] = wl[1]; L.wl[2] = wl[2] + s * 0.07 * run; L.wr[0] = wr[0]; L.wr[1] = wr[1]; L.wr[2] = wr[2] - s * sway * run;
    pose = { ...base, fr: L.fr, fl: L.fl, hips: L.hips, hipR: L.hipR, wl: L.wl, wr: L.wr };
  }
  springPose(f, pose, B, FIGURE_SPRING, h, f.force); poseFigure(f);
  if (f.skin) { f.skin.emissiveIntensity = 0.34 + f.flash * 0.9; f.skin.color.setRGB(f.frozen ? 0.4 : 1, f.frozen ? 0.9 : 1, f.frozen ? 1.8 : 1); }
}
// Puts a palm on one of the launcher's grips. The wrist bends to suit the grip, and the arm follows the wrist.
const GRIPS = { R: { at: new THREE.Vector3(0, -0.072, 0.115), palm: new THREE.Vector3(0.02, -0.055, 0.01) }, L: { at: new THREE.Vector3(0, -0.067, 0.195), palm: new THREE.Vector3(-0.022, -0.052, 0.01) } };
const gripAt = new THREE.Vector3(), gripUp = new THREE.Vector3(), handQ = new THREE.Quaternion(), wristAt = [0, 0, 0];
function gripHand(side, wrist, pole, amount) {
  const gun = rig.q.gun, G = GRIPS[side], fore = rig.q['fore' + side];
  for (let i = 0; i < 3; i++) wristAt[i] = wrist[i];
  for (let n = 0; ; n++) {
    solveLimb('arm' + side, 'fore' + side, 'hand' + side, wristAt, pole); if (amount < 0.01) { handQ.copy(fore); break; }
    gripUp.set(0, 1, 0).applyQuaternion(gun); _n.set(0, 0, 1).applyQuaternion(fore); handQ.setFromUnitVectors(_n, gripUp).multiply(fore); if (amount < 1) handQ.copy(_q2.copy(fore).slerp(handQ, amount));
    if (n === 4) break;
    gripAt.copy(G.at).applyQuaternion(gun).add(rig.bones.gun.position).sub(_n.copy(G.palm).applyQuaternion(handQ));
    for (let i = 0; i < 3; i++) wristAt[i] = wrist[i] + (gripAt.getComponent(i) - wrist[i]) * amount;
  }
  setJoint('hand' + side, handQ);
}
function poseFigure(f) {
  rig = f.rig; const c = f.cur, P = rig.p, R = rig.rest, breathe = Math.sin(game.real * 1.9) * 0.012, mid = f.height * 0.45;
  f.root.rotation.set(f.tilt, f.yaw, 0); _v.set(0, mid, 0).applyEuler(f.root.rotation); f.root.position.set(f.x - _v.x, f.y + mid - _v.y, f.z - _v.z); // tumbles around his middle
  P.hips.copy(R.hips); P.hips.x += c.hips[0]; P.hips.y += c.hips[1]; P.hips.z += c.hips[2]; rig.bones.hips.position.copy(P.hips); setJoint('hips', euler(_q, c.hipR));
  const half = rig.joints.neck ? 0.5 : 1;
  for (const k of ['spine', 'chest', 'neck', 'head']) { if (!rig.joints[k]) continue; const r = k === 'neck' ? c.head : c[k], n = k === 'neck' || k === 'head' ? half : 1; placeJoint(k); euler(_q, [r[0] * n - (k === 'chest' ? breathe : 0), r[1] * n, r[2] * n]).premultiply(rig.q[rig.joints[k][0]]); setJoint(k, _q); }
  if (rig.bones.gun) {
    rig.bones.gun.position.fromArray(c.gun); _d.fromArray(c.dir).normalize(); setJoint('gun', _q.setFromUnitVectors(_n.set(0, 0, 1), _d));
    gripHand('R', c.wr, c.pr, 1); gripHand('L', c.wl, c.pl, clamp(c.hold[0], 0, 1));
  } else {
    solveLimb('armR', 'foreR', 'handR', c.wr, c.pr); solveLimb('armL', 'foreL', 'handL', c.wl, c.pl); setJoint('handL', _q.copy(rig.q.foreL));
    _d.fromArray(c.bat).normalize(); _n.copy(f.held).applyQuaternion(rig.q.foreR); setJoint('handR', _q.setFromUnitVectors(_n, _d).multiply(rig.q.foreR));
  }
  solveLimb('thighR', 'shinR', 'footR', c.fr, [-0.25, 0, 1]); solveLimb('thighL', 'shinL', 'footL', c.fl, [0.25, 0, 1]);
  for (const [k, y] of [['footR', c.fr[1]], ['footL', c.fl[1]]]) setJoint(k, euler(_q, [clamp((y - R[k].y) * 4, 0, 0.7), 0, 0]));
}
const sahur = makeFigure(SAHUR_JOINTS, CONFIG.SAHUR.height, SAHUR_POSES, [-0.017, 0.189, 0.982]), tiger = makeFigure(TIGER_JOINTS, CONFIG.TIGER.height, TIGER_POSES);
function buildSahurStandIn() {
  const R = sahur.rig.rest, { nodes, root, put } = jointTree(SAHUR_JOINTS, R), wood = 0x8a4a2a, pale = 0xc98a5a, eye = (x, c, r, z) => prim(BALL, c, x, 0.84, z, 0, 0, 0, r, r, 0.012);
  put('hips', [prim(CYL, wood, 0, 0.45, 0, 0, 0, 0, 0.09, 0.1, 0.09)]); put('spine', [prim(CYL, wood, 0, 0.54, 0, 0, 0, 0, 0.092, 0.1, 0.092)]);
  put('chest', [prim(CYL, wood, 0, 0.62, 0, 0, 0, 0, 0.096, 0.1, 0.096)]);
  put('head', [prim(CYL, wood, 0, 0.82, 0, 0, 0, 0, 0.105, 0.35, 0.105), prim(CYL, pale, 0, 0.997, 0, 0, 0, 0, 0.098, 0.008, 0.098), eye(-0.045, 0xffffff, 0.034, 0.098), eye(0.045, 0xffffff, 0.034, 0.098), eye(-0.045, 0x111111, 0.014, 0.112), eye(0.045, 0x111111, 0.014, 0.112), prim(BALL, pale, 0, 0.78, 0.115, 0, 0, 0, 0.02, 0.04, 0.03), prim(BOX, 0x3a1510, 0, 0.71, 0.105, 0, 0, 0, 0.09, 0.012, 0.012)]);
  for (const s of ['R', 'L']) { put('arm' + s, [limb(R['arm' + s], R['fore' + s], 0.018, wood)]); put('fore' + s, [limb(R['fore' + s], R['hand' + s], 0.016, wood)]); put('hand' + s, [prim(BALL, pale, R['hand' + s].x, R['hand' + s].y - 0.02, R['hand' + s].z, 0, 0, 0, 0.022, 0.032, 0.022)]); put('thigh' + s, [limb(R['thigh' + s], R['shin' + s], 0.024, wood)]); put('shin' + s, [limb(R['shin' + s], R['foot' + s], 0.021, wood)]); put('foot' + s, [prim(BALL, pale, R['foot' + s].x, 0.03, R['foot' + s].z + 0.05, 0, 0, 0, 0.045, 0.03, 0.09)]); }
  const tip = R.bat.clone().addScaledVector(sahur.held, 0.38); put('bat', [limb(R.bat.clone().addScaledVector(sahur.held, -0.05), tip, 0.014, pale), limb(R.bat.clone().addScaledVector(sahur.held, 0.16), tip, 0.024, pale)]);
  installFigure(sahur, root, k => nodes[k]);
}
// Tiger's launcher, plus a simple Tiger made of smooth shapes in case tiger.glb is missing.
let warhead = null;
function buildTiger() {
  const R = tiger.rig.rest, { nodes, root, put } = jointTree(TIGER_JOINTS, R), smooth = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, emissive: 0x332a24 }), metal = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.35, emissive: 0x15171a });
  const ORB = new THREE.SphereGeometry(1, 26, 18), PIPE = new THREE.CylinderGeometry(1, 1, 1, 22), HORN = new THREE.CylinderGeometry(0.72, 1, 1, 22, 1, true);
  const orb = (color, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0) => prim(ORB, color, x, y, z, rx, ry, rz, sx, sy, sz);
  const rod = (a, b, ra, rb, color) => { const d = b.clone().sub(a), e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()), 'YXZ'); return [prim(new THREE.CylinderGeometry(rb, ra, 1, 20), color, (a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2, e.x, e.y, e.z, 1, d.length(), 1), orb(color, a.x, a.y, a.z, ra, ra, ra), orb(color, b.x, b.y, b.z, rb, rb, rb)]; };
  // One continuous shirt, cut into three pieces that overlap where the spine bends.
  const SHIRT = [[0.505, 0.086], [0.53, 0.093], [0.57, 0.092], [0.62, 0.09], [0.67, 0.095], [0.72, 0.104], [0.76, 0.108], [0.79, 0.103], [0.812, 0.084], [0.826, 0.056], [0.832, 0.03]];
  const shirt = (from, to) => { const pts = SHIRT.filter(([y]) => y >= from && y <= to).map(([y, r]) => new THREE.Vector2(r, y)); return prim(new THREE.LatheGeometry(new THREE.SplineCurve(pts).getPoints(18), 32), white, 0, 0, 0, 0, 0, 0, 1, 1, 0.7); };
  const white = 0xf4f1e8, fold = 0xd9d4c6, pants = 0x8a6238, skin = 0x9c6a48, silver = 0x2c2624, beard = 0x57504c, black = 0x0b0b0f, olive = 0x4c5a35, brass = 0xc9a24a;
  const button = y => orb(0x8c877c, 0, y, y > 0.7 ? 0.0755 : 0.066, 0.0035, 0.0035, 0.002);
  put('hips', [orb(pants, 0, 0.51, 0, 0.082, 0.05, 0.058), shirt(0.5, 0.63)], smooth); put('spine', [shirt(0.565, 0.73), button(0.62), button(0.665)], smooth);
  put('chest', [shirt(0.66, 0.84), button(0.72), button(0.755), orb(white, -0.088, 0.783, -0.003, 0.043, 0.034, 0.043), orb(white, 0.088, 0.783, -0.003, 0.043, 0.034, 0.043), orb(skin, 0, 0.808, 0.036, 0.021, 0.03, 0.02),
    orb(white, -0.028, 0.826, 0.032, 0.03, 0.009, 0.015, 0.5, 0.5, -0.5), orb(white, 0.028, 0.826, 0.032, 0.03, 0.009, 0.015, 0.5, -0.5, 0.5), orb(white, 0, 0.832, -0.018, 0.042, 0.014, 0.026), prim(BOX, fold, 0.05, 0.745, 0.066, 0, 0.42, 0, 0.034, 0.003, 0.004)], smooth);
  put('neck', rod(R.neck, R.head, 0.03, 0.03, skin), smooth);
  put('head', [orb(skin, 0, 0.928, 0.006, 0.05, 0.062, 0.057), orb(skin, 0, 0.945, 0.038, 0.042, 0.03, 0.026), orb(beard, 0, 0.892, 0.022, 0.046, 0.041, 0.045), orb(beard, 0, 0.872, 0.038, 0.028, 0.022, 0.028), orb(beard, -0.046, 0.912, 0.012, 0.009, 0.028, 0.02), orb(beard, 0.046, 0.912, 0.012, 0.009, 0.028, 0.02),
    orb(0x7c4a3a, 0, 0.8965, 0.0645, 0.013, 0.004, 0.006), orb(silver, -0.015, 0.9065, 0.0655, 0.019, 0.0075, 0.009, 0, -0.35, 0.28), orb(silver, 0.015, 0.9065, 0.0655, 0.019, 0.0075, 0.009, 0, 0.35, -0.28),
    orb(skin, 0, 0.926, 0.067, 0.0095, 0.018, 0.013, -0.25), orb(skin, 0, 0.918, 0.071, 0.0125, 0.0085, 0.009), orb(skin, -0.051, 0.926, 0, 0.008, 0.016, 0.011), orb(skin, 0.051, 0.926, 0, 0.008, 0.016, 0.011),
    orb(silver, 0, 0.958, -0.014, 0.0545, 0.047, 0.058), orb(silver, 0, 0.93, -0.03, 0.05, 0.05, 0.04), ...[-0.032, -0.016, 0, 0.016, 0.032].map((x, i) => orb(i % 2 ? 0x3a3230 : silver, x, 0.984 - Math.abs(x) * 0.35, 0.016, 0.0125, 0.013, 0.046, -0.38, x * 6, 0)),
    orb(black, -0.021, 0.94, 0.059, 0.0195, 0.0145, 0.008, 0, -0.22), orb(black, 0.021, 0.94, 0.059, 0.0195, 0.0145, 0.008, 0, 0.22), prim(BOX, black, 0, 0.944, 0.066, 0, 0, 0, 0.012, 0.004, 0.004), prim(BOX, black, -0.047, 0.944, 0.028, 0, 0.12, 0, 0.004, 0.005, 0.062), prim(BOX, black, 0.047, 0.944, 0.028, 0, -0.12, 0, 0.004, 0.005, 0.062),
    prim(BOX, silver, -0.021, 0.959, 0.057, 0, -0.2, 0.1, 0.026, 0.005, 0.006), prim(BOX, silver, 0.021, 0.959, 0.057, 0, 0.2, -0.1, 0.026, 0.005, 0.006)], smooth);
  for (const s of ['R', 'L']) {
    const a = R['arm' + s], b = R['fore' + s], h = R['hand' + s], side = s === 'R' ? -1 : 1, cuff = b.clone().lerp(h, 0.12), wrist = b.clone().lerp(h, 0.9);
    put('arm' + s, rod(a, b, 0.037, 0.03, white), smooth); put('fore' + s, [...rod(b, cuff, 0.0305, 0.0305, white), ...rod(cuff, h, 0.024, 0.018, skin), ...(s === 'L' ? rod(wrist.clone().lerp(b, 0.03), wrist, 0.0215, 0.0215, brass) : [])], smooth);
    put('hand' + s, [orb(skin, h.x, h.y - 0.022, h.z + 0.003, 0.014, 0.028, 0.022), orb(skin, h.x - side * 0.006, h.y - 0.045, h.z + 0.008, 0.013, 0.02, 0.02), orb(skin, h.x - side * 0.008, h.y - 0.02, h.z + 0.022, 0.008, 0.018, 0.008, 0.4)], smooth);
    put('thigh' + s, rod(R['thigh' + s], R['shin' + s], 0.05, 0.038, pants), smooth); put('shin' + s, rod(R['shin' + s], R['foot' + s], 0.038, 0.032, pants), smooth);
    put('foot' + s, [orb(0x17120f, R['foot' + s].x, 0.022, 0.022, 0.029, 0.022, 0.066), prim(BOX, 0x0c0908, R['foot' + s].x, 0.005, 0.02, 0, 0, 0, 0.05, 0.01, 0.125)], smooth);
  }
  put('gun', [prim(PIPE, olive, 0, 0, 0.02, Math.PI / 2, 0, 0, 0.027, 0.4, 0.027), prim(HORN, olive, 0, 0, -0.205, Math.PI / 2, 0, 0, 0.045, 0.08, 0.045), prim(PIPE, 0x2b3322, 0, 0, 0.2, Math.PI / 2, 0, 0, 0.032, 0.03, 0.032), prim(PIPE, 0x2b3322, 0, 0, -0.06, Math.PI / 2, 0, 0, 0.031, 0.05, 0.031), prim(PIPE, 0x1c1c20, 0, -0.063, 0.115, 0, 0, 0, 0.0095, 0.09, 0.0115), prim(PIPE, 0x1c1c20, 0, -0.06, 0.195, 0, 0, 0, 0.0095, 0.085, 0.0115), prim(BOX, 0x1c1c20, 0.026, 0.04, 0.1, 0, 0, 0, 0.012, 0.03, 0.07), prim(PIPE, 0xd9263a, 0, 0, 0.17, Math.PI / 2, 0, 0, 0.0285, 0.012, 0.0285)], metal);
  warhead = put('gun', [prim(new THREE.ConeGeometry(1, 1, 20), 0xd9263a, 0, 0, 0.262, Math.PI / 2, 0, 0, 0.03, 0.09, 0.03)], metal);
  installFigure(tiger, root, k => nodes[k]);
}
const rocket = new THREE.Mesh(mergeGeometries([prim(CYL, 0x4c5a35, 0, 0, 0, Math.PI / 2, 0, 0, 0.16, 0.9, 0.16), prim(CONE, 0xd9263a, 0, 0, 0.65, Math.PI / 2, 0, 0, 0.2, 0.5, 0.2), prim(BOX, 0xffc93c, 0, 0, -0.42, 0, 0, 0, 0.8, 0.05, 0.3), prim(BOX, 0xffc93c, 0, 0, -0.42, 0, 0, 0, 0.05, 0.8, 0.3)]), lowPoly);
const batMesh = new THREE.Mesh(mergeGeometries([prim(new THREE.CylinderGeometry(0.2, 0.09, 3.1, 10), 0x9a5a34, 0, 0, 0), prim(BALL, 0x9a5a34, 0, 1.55, 0, 0, 0, 0, 0.2, 0.14, 0.2), prim(BALL, 0x6b3a20, 0, -1.55, 0, 0, 0, 0, 0.14, 0.1, 0.14)]), lowPoly);
const deed = new THREE.Group(), fireLight = new THREE.PointLight(0xff7a2a, 0, 40, 1.6); // deed: the SOLD sign
for (const o of [rocket, batMesh, deed]) { o.visible = false; o.frustumCulled = false; o.castShadow = true; scene.add(o); }
scene.add(fireLight);
function buildDeed() {
  const board = canvasTexture(1024, 640, (g, w, h) => {
    g.fillStyle = '#fff8ec'; g.fillRect(0, 0, w, h); g.strokeStyle = '#d9263a'; g.lineWidth = 34; g.strokeRect(17, 17, w - 34, h - 34); g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = '#140f2e'; g.font = '92px Bungee, "Arial Black", Impact, sans-serif'; g.fillText('NORTH POLE', w / 2, 130, 900); g.fillStyle = '#d9263a'; g.font = '250px Bungee, "Arial Black", Impact, sans-serif'; g.fillText('SOLD', w / 2, 325, 900); g.fillStyle = '#140f2e'; g.font = '62px Bungee, "Arial Black", Impact, sans-serif'; g.fillText('OWNER: SHERU BHAI', w / 2, 520, 900);
  });
  const face = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 2), new THREE.MeshBasicMaterial({ map: board })); face.position.set(0, 2.5, 0.09);
  deed.add(face, new THREE.Mesh(mergeGeometries([prim(BOX, 0x6b4226, 0, 1.3, -0.02, 0, 0, 0, 0.22, 2.8, 0.16), prim(BOX, 0x8a5a36, 0, 2.5, 0, 0, 0, 0, 3.4, 2.2, 0.14)]), lowPoly));
}

/* ---- Sahur: the fight. Hopping slams, a bat that comes back, a drum solo and a sprint ---- */
const batFly = { on: false, t: 0, x: 0, z: 0, fx: 0, fz: 0, dx: 0, dz: 1, spin: 0 }, BAT_OUT = 0.72;
function holdBat(yes) { sahur.rig.bones.bat.scale.setScalar(yes ? 1 : 0.001); if (yes) { batFly.on = false; batMesh.visible = false; } }
function throwBat(e) {
  const dx = hero.x + hero.vx * 0.4 - e.x, dz = hero.z + hero.vz * 0.4 - e.z, l = Math.hypot(dx, dz) || 1; holdBat(false);
  Object.assign(batFly, { on: true, t: 0, x: e.x, z: e.z, dx: dx / l, dz: dz / l, spin: 0, reach: clamp(l + 7, 13, 24) }); sfx('dash', 0); popup(e.x, 9, e.z, 'TUNG!', '#ffb052', 40);
}
function updateBat(e, dt) { // out and back again. True once he has caught it
  const b = batFly; b.t += dt; b.spin += dt * 24;
  if (b.t < BAT_OUT) { const k = 1 - (1 - b.t / BAT_OUT) ** 2; b.x = e.x + b.dx * b.reach * k; b.z = e.z + b.dz * b.reach * k; }
  else { const dx = e.x - b.x, dz = e.z - b.z, l = Math.hypot(dx, dz) || 1; if (l < 1.6) { holdBat(true); sfx('knock', 0); return true; } const v = Math.min(l, 30 * dt); b.x += dx / l * v; b.z += dz / l * v; }
  batMesh.visible = true; batMesh.position.set(b.x, 1.5, b.z); batMesh.rotation.set(Math.PI / 2, 0, b.spin); if (Math.random() < dt * 40) burst(b.x, 1.5, b.z, 1, 0xffb052, 2, 0.22, 3);
  const dx = hero.x - b.x, dz = hero.z - b.z, l = Math.hypot(dx, dz) || 1; if (l < 2.1 && hero.y < 3) hurtHero(e.def.batDmg, dx / l, dz / l, 20);
  return false;
}
function startHop(e, hurry) { // every hop lands where Sheru is heading
  let x = hero.x + hero.vx * 0.35, z = hero.z + hero.vz * 0.35; const l = Math.hypot(x - e.x, z - e.z) || 1, far = Math.min(1, 13 / l); x = e.x + (x - e.x) * far; z = e.z + (z - e.z) * far;
  const r = Math.hypot(x, z) || 1, k = clamp(r, CONFIG.ARENA.treeRadius + 2.6, CONFIG.ARENA.radius - 1) / r; x *= k; z *= k;
  e.state = 1; e.stateAt = e.second = 0.68 / hurry; e.fromX = e.x; e.fromZ = e.z; e.toX = x; e.toZ = z; e.yaw = Math.atan2(x - e.x, z - e.z); addZone(x, z, e.def.slam, e.stateAt, e.def.dmg); sfx('throw', 0);
}
// 0 stalk, 1 hopping slams, 2 sprinting, 3 recover, 4 sprint wind-up, 5 drum solo, 6 bat throw
function steerSahur(e, dt, look, hurry, angry, face, steer) {
  const d = e.def, go = (state, time) => { e.state = state; e.stateAt = time; }; e.stateAt -= dt;
  if (e.state === 0) {
    face(6); setFigure(sahur, 'stand'); steer(look.x, look.z, look.d > 5 ? d.speed * hurry : 0); e.thrown = 0;
    if (e.timer <= 0) {
      e.timer = d.special / hurry; const move = ['hop', 'bat', 'drum', 'sprint'][e.combo++ % 4];
      if (move === 'hop') { e.hand = angry ? 5 : 3; startHop(e, hurry); } else if (move === 'bat') go(6, 0.55 / hurry); else if (move === 'drum') { go(5, 0.7 / hurry); popup(e.x, 9.4, e.z, 'DRUM SOLO', '#ffb052', 38); } else { go(4, 0.75 / hurry); sfx('rise', 0); }
    } else if (look.d < 7.5 && e.attack <= 0) { e.hand = 1; startHop(e, hurry); }
  } else if (e.state === 1) {
    const t = clamp(1 - e.stateAt / e.second, 0, 1); e.dx = e.dz = 0; e.x = e.fromX + (e.toX - e.fromX) * t; e.z = e.fromZ + (e.toZ - e.fromZ) * t; e.y = Math.sin(t * Math.PI) * 3; e.vy = 0; setFigure(sahur, t < 0.72 ? 'raise' : 'slam', t < 0.72 ? 1.8 : 6);
    if (t >= 1) { e.y = 0; const last = ++e.thrown >= e.hand; popup(e.x, 9, e.z, last ? 'SAHUR!' : 'TUNG!', last ? '#ff2438' : '#ffb052', last ? 52 : 40); sfx('knock', 0); if (last) { addQuake(e.x, e.z, d.quakeDmg); go(3, 0.95 / hurry); } else startHop(e, hurry); }
  } else if (e.state === 4) {
    e.dx = e.dz = 0; setFigure(sahur, 'crouch', 1.4); if (e.stateAt > 0.22) { face(14); e.toX = Math.sin(e.yaw); e.toZ = Math.cos(e.yaw); }
    laneMesh.visible = true; laneMesh.position.set(e.x, 0.1, e.z); laneMesh.rotation.y = Math.atan2(e.toX, e.toZ); laneMesh.scale.set(3.8, 1, 24); laneMesh.material.opacity = 0.25 + 0.25 * Math.abs(Math.sin(e.stateAt * 16));
    if (e.stateAt <= 0) { laneMesh.visible = false; go(2, 0.72); sfx('dash', 0); }
  } else if (e.state === 2) {
    setFigure(sahur, 'sprint', 1.6); e.dx = e.toX * d.charge; e.dz = e.toZ * d.charge; e.yaw = Math.atan2(e.toX, e.toZ); burst(e.x, 0.3, e.z, 1, 0xffffff, 4, 0.28); const r = Math.hypot(e.x, e.z), out = e.x * e.toX + e.z * e.toZ;
    if (e.stateAt <= 0 || (r > CONFIG.ARENA.radius && out > 0)) { if (++e.thrown < (angry ? 4 : 2)) go(4, 0.5 / hurry); else go(3, 0.9 / hurry); }
  } else if (e.state === 5) { // one ring per beat: dash through each of them
    e.dx = e.dz = 0; face(3); setFigure(sahur, e.stateAt > 0.12 ? 'raise' : 'slam', e.stateAt > 0.12 ? 1.8 : 7);
    if (e.stateAt <= 0) { addQuake(e.x, e.z, d.quakeDmg); shake(0.45); sfx('boom', 0); sfx('knock', 0); popup(e.x, 9, e.z, 'TUNG!', '#ffb052', 40); burst(e.x, 0.3, e.z, 26, 0xffffff, 10, 0.28); if (++e.thrown >= (angry ? 5 : 3)) go(3, 1.5); else go(5, 1.05 / hurry); } // the bat gets stuck: hit him now
  } else if (e.state === 6) {
    e.dx = e.dz = 0;
    if (!batFly.on) { face(12); setFigure(sahur, 'windup', 1.6); if (e.stateAt <= 0) throwBat(e); } else { setFigure(sahur, batFly.t < 0.25 ? 'throw' : 'await', 2.4); if (updateBat(e, dt)) { if (++e.thrown < (angry ? 3 : 2)) go(6, 0.4 / hurry); else go(3, 0.5 / hurry); } }
  } else { e.dx = e.dz = 0; setFigure(sahur, 'stuck', 0.9); if (e.stateAt <= 0) { go(0, 0); e.attack = d.every; e.timer = Math.max(e.timer, 0.5); } }
}

/* ---- Santa's empty body, and what was inside it ---- */
const husk = { on: false, x: 0, y: 0, z: 0, yaw: 0, fall: 0, speed: 0, kick: 0, flat: 0, sink: 0 };
function dropHusk(e) { Object.assign(husk, { on: true, x: e.x, y: e.y, z: e.z, yaw: e.yaw, fall: 0, speed: 0.4, kick: 0, flat: 0, sink: 0 }); }
function updateHusk(dt) {
  husk.kick = Math.max(0, husk.kick - dt * 4.5); husk.y = Math.max(0, husk.y - dt * 14);
  if (husk.on && husk.fall < 1) { husk.speed += dt * 4.5; husk.fall += husk.speed * dt; if (husk.fall >= 1) { husk.fall = 1; shake(0.7); sfx('thud', 0); burst(husk.x - Math.sin(husk.yaw) * 3, 0.3, husk.z - Math.cos(husk.yaw) * 3, 50, 0xffffff, 11, 0.34); } }
}
function drawHusk() { // one more Santa instance, lying on his back with no life in him
  if (!husk.on) return;
  const i = counts.santa++, k = husk.kick, thick = (1 - husk.flat * 0.93) * (1 + k * 0.42), ease3 = husk.fall * husk.fall;
  place(husk.x, husk.y + ease3 * 1.75 * thick - husk.sink, husk.z, -Math.PI / 2 * ease3, husk.yaw, k * Math.sin(game.real * 70) * 0.05, 1 + k * 0.16 + husk.flat * 0.18, 1 + husk.flat * 0.05, thick);
  _c.setRGB(0.62 + k * 1.3, 0.62 + k * 0.5, 0.66 + k * 0.2);
  for (const part of enemyMeshes.santa) { part.mesh.setMatrixAt(i, _m2.multiplyMatrices(_m, part.matrix)); part.mesh.setColorAt(i, _c); part.poses[0].setXYZW(i, 0, 0, k * 0.5, k * Math.sin(game.real * 55) * 0.12); part.poses[1].setXYZW(i, k * Math.sin(game.real * 47) * 0.25, k * 0.35, 0, 0); }
}
// Scenes at one spot are laid out in a simple frame: r metres out from the tree along cut.angle, s metres to the side.
const outX = (r, s = 0) => Math.sin(cut.angle) * r + Math.cos(cut.angle) * s, outZ = (r, s = 0) => Math.cos(cut.angle) * r - Math.sin(cut.angle) * s;
const heroAt = (r, s) => { hero.x = outX(r, s); hero.z = outZ(r, s); };
// The song says "tung" nine times and then "Sahur". Knocks and the burst are timed to it.
const BIRTH = { still: 0, deal: 2.2, knock: 4.1, tung: 6.3, burst: 8.76, title: 9.9, stare: 12.2, reply: 14, end: 16.2 }, TUNGS = [0.02, 0.3, 0.58, 0.85, 1.1, 1.4, 1.66, 1.94, 2.2];
const BIRTH_AT = 17, BIRTH_LINES = ['Bhai, your return policy is terrible.', 'I ordered a Santa. Not a tree.', 'Wrong box. Send it back.'];
function raiseSahur() {
  const a = Math.atan2(husk.x, husk.z), x = Math.sin(a) * BIRTH_AT, z = Math.cos(a) * BIRTH_AT; quietStage();
  const e = wave.boss = spawnEnemy('sahur', x, z); e.yaw = a + Math.PI; holdBat(true); if (!audio.clips.sahur) sfx('boss');
  if (!CONFIG.BOSS_INTRO) { husk.on = false; shake(0.8); startDuel(); return; }
  e.ghost = true; startCutscene(e, a); heroAt(8.6); cut.dx = Math.sin(a); cut.dz = Math.cos(a);
  Object.assign(husk, { x: outX(BIRTH_AT - 3.5), y: 0, z: outZ(BIRTH_AT - 3.5), yaw: a + Math.PI, fall: 1 }); snapFigure(sahur, 'poke');
}
function knock(power) {
  husk.kick = power; shake(0.25 + power * 0.4); sfx('knock', 0); sfx('thud', 0); fireLight.intensity = 120 * power;
  burst(outX(BIRTH_AT), 2.6, outZ(BIRTH_AT), 6 + power * 16, 0xff7a2a, 5 + power * 6, 0.2); burst(outX(BIRTH_AT), 0.3, outZ(BIRTH_AT), 10 + power * 18, 0xffffff, 6 + power * 5, 0.24);
}
function updateBirth(dt) {
  const e = cut.boss, B = BIRTH, t = cut.t;
  if (t >= B.end) { endCutscene(); return; }
  const shot = t < B.deal ? 'still' : t < B.knock ? 'deal' : t < B.tung ? 'knock' : t < B.burst ? 'tung' : t < B.title ? 'burst' : t < B.stare ? 'title' : t < B.reply ? 'stare' : 'reply', since = t - B[shot];
  if (shot !== cut.shot) {
    cut.shot = shot; $('bossCard').hidden = shot !== 'title';
    $('caption').textContent = { still: 'Uncanny Santa is not moving.', deal: 'Sheru Bhai: "Sold. Somebody wrap him up."', knock: '', tung: '', burst: '', title: '', stare: 'Tung Tung Tung Sahur: "...Wake. Up."', reply: 'Sheru Bhai: "' + pick(BIRTH_LINES) + '"' }[shot];
    if (shot === 'burst') {
      e.ghost = false; husk.flat = 0.01; husk.kick = 0; cut.landed = false; setFigure(sahur, 'burst', 3); shake(1); ui.flash = 1; sfx('boom', 0); sfx('ult', 0); fireLight.intensity = 500; const x = outX(BIRTH_AT), z = outZ(BIRTH_AT);
      burst(x, 2.5, z, 90, 0xc2162c, 17, 0.42); burst(x, 2.5, z, 50, 0xffffff, 15, 0.36); burst(x, 2.5, z, 40, 0x8a4a2a, 19, 0.3); ring(x, z, 22, 0xff2438, 1.1); ring(x, z, 14, 0xffb052, 0.8); // red cloth, white fur and splinters
      for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; lightning(x, 2, z, x + Math.sin(a) * 9, 0.2, z + Math.cos(a) * 9); }
    }
    if (shot === 'stare') sfx('zap', 0);
  }
  const beats = shot === 'knock' ? [[0.35, 0.3], [1.15, 0.45]] : shot === 'tung' ? TUNGS.map((at, i) => [at, 0.5 + i * 0.06]) : [];
  beats.forEach(([at, power], i) => { if (since >= at && since - dt < at) { knock(power); $('caption').textContent = shot === 'knock' ? '...knock.' : Array(i % 3 + 1).fill('TUNG').join(' '); } });
  // Until the last beats only the bat comes through. Then he jumps clear, and the suit falls flat like a wrapper.
  const rise = clamp(since / 0.62, 0, 1);
  e.x = outX(BIRTH_AT); e.z = outZ(BIRTH_AT); e.yaw = cut.angle + Math.PI; e.run = 0;
  if (shot === 'tung') { e.ghost = since < TUNGS[3]; e.y = -6.3 + husk.kick * 1.5; setFigure(sahur, 'poke', 2); }
  else if (shot === 'burst') { e.y = rise < 1 ? -4 + 9.5 * Math.sin(rise * Math.PI * 0.5) : Math.max(0, 5.5 - (since - 0.62) ** 2 * 90); if (e.y <= 0 && rise >= 1 && !cut.landed) { cut.landed = true; shake(1); sfx('boom', 0); sfx('knock', 0); setFigure(sahur, 'slam', 6); ring(e.x, e.z, 15, 0xffffff, 0.7); burst(e.x, 0.3, e.z, 70, 0xffffff, 15, 0.4); } }
  else if (t >= B.title) { e.y = 0; setFigure(sahur, shot === 'title' ? (since < 0.35 ? 'slam' : 'roar') : shot === 'stare' ? 'tilt' : 'stand', shot === 'title' ? 0.7 : shot === 'stare' ? 1.5 : 1); }
  if (husk.flat) { husk.flat = Math.min(1, husk.flat + dt * 4); if (t > B.title) husk.sink = Math.min(1.2, husk.sink + dt * 0.35); if (husk.sink >= 1.2) husk.on = false; }
  fireLight.position.set(e.x, 3, e.z); fireLight.intensity = Math.max(t > B.burst ? 60 : 0, fireLight.intensity - fireLight.intensity * dt * 5);
  const flick = shot === 'reply' ? Math.max(0, Math.sin((since - 0.7) * 4)) * (since < 1.48 ? 1 : 0) : shot === 'deal' ? Math.max(0, Math.sin(since * 2.4)) * 0.5 : 0; poseSheru(0, flick, shot === 'burst' ? -0.25 : 0, -flick * 0.3, shot === 'burst' ? 0.04 : 0);
}

function birthCamera(view) {
  const t = cut.t, B = BIRTH, e = cut.boss, k = (a, b) => clamp((t - B[a]) / (B[b] - B[a]), 0, 1);
  const from = (r, s, y, ly, fov, roll = 0) => { cam.pos.set(outX(r, s), y, outZ(r, s)); cam.look.set(outX(BIRTH_AT), ly, outZ(BIRTH_AT)); view(fov, roll); };
  const sheru = p => { cam.pos.set(outX(12.6 - p * 0.7, 1.2), 2, outZ(12.6 - p * 0.7, 1.2)); cam.look.set(hero.x, 2.3, hero.z); view(42, 0.03); };
  if (cut.shot === 'still') { const p = k('still', 'deal'); from(10.4 + p, 5.4 - p, 1 + p * 0.5, 1.5, 48, 0.04); }
  else if (cut.shot === 'deal') sheru(k('deal', 'knock'));
  else if (cut.shot === 'knock') { const p = k('knock', 'tung'); from(13, -7.4 + p, 3.8 - p * 0.6, 1.6, 44, -0.05); }
  else if (cut.shot === 'tung') { const p = k('tung', 'burst'); from(10.8 + p * 0.9, 6.4 - p * 2.2, 0.9, 1.8 + p * 1.1, 46 - p * 5, 0.03 + p * 0.07); }
  else if (cut.shot === 'burst') from(8.4, 5.6, 0.7, 3 + Math.max(0, e.y) * 0.75, 60, -0.05);
  else if (cut.shot === 'title') { const p = k('title', 'stare'); from(6.8 - p, 3.4 - p * 1.6, 0.8, CONFIG.SAHUR.height * 0.56, 56); }
  else if (cut.shot === 'stare') { const p = k('stare', 'reply'); from(12.2 + p * 0.7, -1.4 + p * 0.6, 6.2, CONFIG.SAHUR.height * 0.78, 42, 0.07 - p * 0.12); }
  else sheru(k('reply', 'end'));
}

/* ---- The rescue and the victory ----
   Times follow the song: the drop is at 9.25s, and the loud part loops from there every 16 seconds, so the last shot starts on a downbeat too. */
const END = { menace: 0, grin: 3.2, boots: 5, walk: 6.9, face: 8, title: 9.25, turn: 11.6, sky: 12.6, land: 13.2, brag: 14.2, aim: 16, fire: 17.2, hit: 18, leap: 18.35, smash: 19, rain: 19.9, sign: 22, ask: 25.25, buy: 28, sealed: 30.6, stand: 33.25 }, END_SHOTS = Object.keys(END), CREDITS_AT = 3.4;
const END_TEXT = {
  menace: 'Tung Tung Tung Sahur: "You cannot... buy... morning."', grin: 'Sheru Bhai: "You brought a stick. I brought contacts."', boots: 'Somewhere, a retired man put down his tea.', walk: '', face: 'Tiger Muthuvel Pandian: "Hukum."', title: '', turn: 'Tung Tung Tung Sahur: "...Tung?"',
  sky: '', land: '', brag: 'Mukhathala Sravanan: "Start without me? Never."', aim: 'Tiger Muthuvel Pandian: "Good morning."', fire: '', hit: '', leap: '', smash: '', rain: 'Sahur has been cancelled.', sign: 'Sheru Bhai: "One North Pole. Paid in full."', ask: 'Elf: "But Bhai... we have no Santa now."',
  buy: 'Sheru Bhai: "Then buy a new one. The OG Santa."', sealed: 'Sheru Bhai: "Sealed box. And check inside it this time."', stand: '',
};
const FOE_AT = 15, TIGER_AT = 32;
function startFinale() {
  quietStage(); const a = GATES.reduce((best, g) => Math.abs(angleDelta(g, Math.atan2(sahur.x, sahur.z))) < Math.abs(angleDelta(best, Math.atan2(sahur.x, sahur.z))) ? g : best);
  startFilm('finale', 'Tiger Muthuvel Pandian', 'Retired. Supposedly.'); document.body.classList.remove('film'); // this one can be skipped
  if (!deed.children.length) buildDeed(); // drawn this late so the sign font is ready
  Object.assign(cut, { angle: a, dx: Math.sin(a), dz: Math.cos(a) }); husk.on = false; holdBat(true); hero.scale = 1; tiger.on = false; snapFigure(tiger, 'stand'); warhead.visible = true;
  if (!CONFIG.CINEMATICS) cut.t = END.stand;
}
function clearFinale() {
  if (cut.foe?.active) { cut.foe.active = false; aliveCount--; }
  cut.foe = null; cut.on = husk.on = false; cut.kind = ''; wave.rising = wave.ending = 0; sahur.on = sahur.film = tiger.on = false; sahur.tilt = 0; rocket.visible = batMesh.visible = deed.visible = false; fireLight.intensity = 0; hideAlly(); stopClip('hukum', 0.8);
  document.body.classList.remove('cut', 'film'); $('bars').classList.remove('on'); $('bossCard').hidden = true; $('caption').textContent = ''; clock.last = performance.now();
}
function explode(x, y, z, size) { shake(1); ui.flash = 0.8; sfx('boom', 0); fireLight.position.set(x, y + 1, z); fireLight.intensity = 700; burst(x, y, z, 60 * size, 0xff7a2a, 17 * size, 0.5, 6); burst(x, y, z, 40 * size, 0xffd23c, 13 * size, 0.4, 6); burst(x, y, z, 26 * size, 0x3a3038, 9 * size, 0.6, 2); ring(x, z, 13 * size, 0xffb052, 0.7); }
function enterShot(shot) {
  const at = (r, s) => [outX(r, s), outZ(r, s)]; $('caption').textContent = END_TEXT[shot]; $('bossCard').hidden = shot !== 'title' && shot !== 'stand';
  if (shot === 'menace') { sahur.film = sahur.on = true; sahur.y = sahur.tilt = sahur.run = sahur.flash = 0; [sahur.x, sahur.z] = at(FOE_AT); sahur.yaw = cut.angle + Math.PI; heroAt(9); }
  if (shot === 'boots') { tiger.on = true; tiger.phase = 0; }
  if (shot === 'title') { explode(outX(39, 5), 1, outZ(39, 5), 1); explode(outX(39, -5), 1, outZ(39, -5), 1); }
  if (shot === 'turn') sfx('zap', 0);
  if (shot === 'sky') { [ally.x, ally.z] = at(18, 8); ally.y = 34; ally.spin = 0; ally.yaw = Math.atan2(sahur.x - ally.x, sahur.z - ally.z); ally.mode = 'film'; allyRoot.visible = true; poseAlly(); snapAlly(POSES.dive); sfx('rise', 0); }
  if (shot === 'land') { ally.y = 0; shake(1); ui.flash = 0.5; sfx('boom', 0); sfx('chenda', 0); ring(ally.x, ally.z, 15, 0xffc21a, 0.9); ring(ally.x, ally.z, 9, 0xffffff, 0.6); burst(ally.x, 0.3, ally.z, 80, 0xffffff, 16, 0.4); burst(ally.x, 0.5, ally.z, 40, 0xffb52e, 14, 0.28); }
  if (shot === 'fire') { warhead.visible = false; rocket.visible = true; sfx('dash', 0); sfx('boom', 0); shake(0.7); burst(outX(TIGER_AT + 2.4), 3, outZ(TIGER_AT + 2.4), 50, 0xd8d4d0, 12, 0.6, 1); burst(outX(TIGER_AT - 2), 3.1, outZ(TIGER_AT - 2), 24, 0xffb052, 10, 0.4, 2); }
  if (shot === 'hit') { rocket.visible = false; explode(sahur.x, 3, sahur.z, 1.3); }
  if (shot === 'smash') {
    sahur.on = false; explode(sahur.x, 1, sahur.z, 1.2); ui.flash = 1; sfx('ult', 0); sfx('chenda', 0); sfx('knock', 0); burst(sahur.x, 1.5, sahur.z, 130, 0x8a4a2a, 21, 0.55); burst(sahur.x, 1, sahur.z, 70, 0xc98a5a, 16, 0.4);
    for (let i = 0; i < 5; i++) ring(sahur.x, sahur.z, 40 - i * 7, i % 2 ? 0xffffff : 0xffb52e, 1.1 - i * 0.12, 0.2 + i * 0.35); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; lightning(sahur.x, 0.6, sahur.z, sahur.x + Math.sin(a) * 14, 0.3, sahur.z + Math.cos(a) * 14); }
  }
  if (shot === 'sign' || shot === 'stand') { deed.visible = true; deed.rotation.set(0, cut.angle, 0); }
  if (shot === 'sign') { heroAt(9); cut.landed = false; hideAlly(); tiger.on = batMesh.visible = false; fireLight.intensity = 0; }
  if (shot === 'ask') { [cut.dx, cut.dz] = [Math.sin(cut.angle), Math.cos(cut.angle)]; cut.foe = spawnEnemy('elf', ...at(11, -1.7)); if (cut.foe) { cut.foe.size = 1.1; cut.foe.run = 0; cut.foe.yaw = Math.atan2(hero.x - cut.foe.x, hero.z - cut.foe.z); } }
  if (shot === 'stand') { // everything is placed from scratch, so skipping lands on exactly the same picture
    if (cut.foe?.active) { cut.foe.active = false; aliveCount--; }
    cut.foe = null; sahur.on = rocket.visible = batMesh.visible = false; const out = cut.angle; heroAt(10.6, 0); hero.y = 0;
    tiger.on = true; [tiger.x, tiger.z] = at(10, -3); tiger.y = tiger.run = 0; tiger.yaw = out + 0.12; warhead.visible = true; snapFigure(tiger, 'proud');
    [ally.x, ally.z] = at(10, 3.2); ally.y = ally.spin = 0; ally.yaw = out - 0.12; ally.mode = 'film'; allyRoot.visible = true; ally.trail.length = 0; poseAlly(); snapAlly(POSES.stand); setBeam(0, 0, 0);
    deed.position.set(outX(8.2, -6.2), 0, outZ(8.2, -6.2)); deed.rotation.y = out + 0.3; ui.flash = 0.8; shake(0.5); sfx('boom', 0); fireLight.intensity = 0;
    const card = $('bossCard'); card.className = 'finale win'; document.body.classList.add('film'); card.children[0].textContent = 'North Pole: Sold'; card.children[1].textContent = 'Proud owner: Sheru Bhai';
  }
}
function updateFinale(dt) {
  const t = cut.t, T = END; let shot = 'menace'; for (const s of END_SHOTS) if (t >= T[s]) shot = s;
  if (shot !== cut.shot) { cut.shot = shot; enterShot(shot); }
  const since = t - T[shot], p = clamp(since / ((T[END_SHOTS[END_SHOTS.indexOf(shot) + 1]] ?? T.stand + 6) - T[shot]), 0, 1);
  fireLight.intensity -= fireLight.intensity * dt * 3.5;
  // Sahur gets up once more, hears the song, and learns about rockets.
  sahur.flash = Math.max(0, sahur.flash - dt * 5); sahur.phase += dt;
  if (shot === 'menace') setFigure(sahur, since < 1.1 ? 'kneel' : 'raise', since < 1.1 ? 1 : 0.22);
  else if (t < T.turn) setFigure(sahur, 'raise', 0.5);
  else if (t < T.hit) { sahur.yaw += angleDelta(sahur.yaw, cut.angle) * Math.min(1, dt * 7); setFigure(sahur, 'tilt', 1.4); }
  else if (t < T.smash) { const k = (t - T.hit) / (T.smash - T.hit); setFigure(sahur, 'flail', 1.6); sahur.y = Math.sin(Math.min(1, k * 1.08) * Math.PI) * 7.5; sahur.tilt = -k * TAU * 1.25; if (Math.random() < dt * 60) burst(sahur.x, sahur.y + 3, sahur.z, 1, pick([0xff7a2a, 0x3a3038]), 3, 0.4, 2); }
  // Tiger walks in without hurrying.
  if (tiger.on && t < T.sign) {
    const walk = clamp((t - T.boots) / (T.face + 0.5 - T.boots), 0, 1), r = 46 - (46 - TIGER_AT) * walk, walking = walk < 1 && walk > 0, before = Math.floor(tiger.phase / Math.PI); tiger.x = outX(r); tiger.z = outZ(r); tiger.yaw = cut.angle + Math.PI; tiger.run = damp(tiger.run, walking ? 1 : 0, 9, dt); if (walking) tiger.phase += dt * 6.6;
    if (walking && Math.floor(tiger.phase / Math.PI) !== before) { sfx('thud', 0); shake(0.12); burst(tiger.x, 0.1, tiger.z, 8, 0xffffff, 3, 0.2); }
    if (t < T.title + 1 && Math.random() < dt * 34) { const r = rand(41, 47), side = pick([-1, 1]) * rand(2.6, 6); burst(outX(r, side), 0.3, outZ(r, side), 1, 0x9a8aa8, 1.5, 0.6, -1.4); } // smoke at the gate
    setFigure(tiger, shot === 'face' && since > 0.15 && since < 1.05 ? 'glasses' : t >= T.aim && t < T.fire ? 'aim' : t >= T.fire && since < 0.5 && shot === 'fire' ? 'recoil' : t >= T.fire ? 'aim' : 'stand', shot === 'fire' ? 3 : 1);
  }
  if (shot === 'fire') { const r = TIGER_AT - 3 - (TIGER_AT - 3 - FOE_AT) * p * (0.55 + 0.45 * p); rocket.position.set(outX(r), 3.1 + p * 0.6, outZ(r)); rocket.rotation.set(0, cut.angle + Math.PI, 0); rocket.rotateZ(t * 14); burst(outX(r + 0.8), 3.1 + p * 0.6, outZ(r + 0.8), 2, 0xff9a3c, 1.4, 0.24, -1); burst(outX(r + 1.6), 3.1 + p * 0.6, outZ(r + 1.6), 1, 0xb8b0b4, 1.4, 0.3, -1); fireLight.position.set(outX(r), 3, outZ(r)); fireLight.intensity = 90; }
  // Sravanan drops in, waits his turn, and finishes the job.
  if (t >= T.sky && t < T.sign) {
    let pose = POSES.stand, force = 1;
    if (shot === 'sky') { ally.y = 34 * (1 - p * p); pose = POSES.dive; } else if (shot === 'land') { pose = since < 0.6 ? POSES.kneel : POSES.low; force = since < 0.12 ? 5 : 1.1; } else if (shot === 'brag') { pose = POSES.moustache; force = 0.9; } else if (shot === 'aim' || shot === 'fire') pose = POSES.wind;
    else if (shot === 'hit' || shot === 'leap') { const k = clamp((t - T.hit) / (T.smash - T.hit), 0, 1), from = [outX(18, 8), outZ(18, 8)], to = [outX(FOE_AT + 1.6, 1.6), outZ(FOE_AT + 1.6, 1.6)]; ally.x = from[0] + (to[0] - from[0]) * k; ally.z = from[1] + (to[1] - from[1]) * k; ally.y = Math.sin(k * Math.PI) * 9; ally.yaw = Math.atan2(sahur.x - ally.x, sahur.z - ally.z); pose = k < 0.72 ? POSES.overhead : POSES.smash; force = k < 0.72 ? 2.4 : 4; }
    else if (shot === 'smash' || shot === 'rain') { ally.y = 0; pose = shot === 'rain' && since > 0.7 ? POSES.stand : POSES.smash; force = shot === 'rain' ? 0.6 : 2; }
    setBeam(ally.x, ally.z, shot === 'sky' ? 1 : shot === 'land' ? Math.max(0, 1 - since * 1.4) : 0); moveAlly(pose, dt, force); drawTrail(shot === 'sky' || shot === 'hit' || shot === 'leap');
  }
  if (shot === 'smash' || shot === 'rain') { // the bat is all that is left of him
    const k = t - T.smash; batMesh.visible = true; const y = Math.max(1.35, 3 + k * 15 - k * k * 9.5); batMesh.position.set(outX(FOE_AT - 2.5, -2.6), y, outZ(FOE_AT - 2.5, -2.6)); batMesh.rotation.set(y > 1.35 ? k * 13 : 0.16, 0, Math.PI + 0.14); if (y <= 1.35 && !cut.landed) { cut.landed = true; sfx('knock', 0); shake(0.3); burst(batMesh.position.x, 0.2, batMesh.position.z, 16, 0xffffff, 5, 0.22); }
    if (Math.random() < dt * 40) burst(outX(FOE_AT + rand(-6, 6), rand(-7, 7)), rand(7, 11), outZ(FOE_AT + rand(-6, 6), rand(-7, 7)), 1, pick([0x8a4a2a, 0xc98a5a, 0x5a2e1a]), 1, 0.42, 9);
  }
  if (shot === 'sign') { const k = clamp(since / 0.45, 0, 1), y = 9 * (1 - k * k); deed.position.set(outX(9.6, 2.9), y, outZ(9.6, 2.9)); if (k >= 1 && !cut.landed) { cut.landed = true; shake(0.7); sfx('thud', 0); sfx('buy', 0); burst(deed.position.x, 0.2, deed.position.z, 40, 0xffffff, 9, 0.3); burst(hero.x, 4, hero.z, 40, 0xffd23c, 10, 0.24); } }
  if (cut.foe?.active) { const f = cut.foe; f.phase += dt * 4; f.lunge = shot === 'ask' ? 0.45 + Math.sin(t * 9) * 0.2 : 0.1; }
  if (shot === 'stand') {
    tiger.phase += dt; moveAlly(since > 1 && since % 9 < 3.2 ? POSES.moustache : POSES.stand, dt, 0.7); drawTrail(false); setFigure(tiger, since % 11 > 5 && since % 11 < 6.4 ? 'glasses' : 'proud', 0.8);
    if (Math.random() < dt * 26) burst(outX(rand(7, 15), rand(-8, 8)), rand(7, 9), outZ(rand(7, 15), rand(-8, 8)), 1, pick([0x54d67a, 0xffd23c, 0x54d67a]), 1.5, 0.26, 2.5); // it rains money
    if (Math.floor(t / 1.15) !== Math.floor((t - dt) / 1.15)) { const x = outX(rand(-14, 0), rand(-20, 20)), z = outZ(rand(-14, 0), rand(-20, 20)), y = rand(13, 19), c = pick([0xff4f6a, 0xffc93c, 0x54d67a, 0x35e0ff, 0xd42bd0]); burst(x, y, z, 46, c, 13, 0.5, 5); burst(x, y, z, 20, 0xffffff, 8, 0.3, 4); sfx('thud', 0); } // fireworks
    if (since >= CREDITS_AT && game.state === 'play') { $('bossCard').hidden = true; stats.won = true; gameOver(); }
  }
  // Sheru: worn out, then smug, then in charge.
  const flick = shot === 'grin' ? Math.max(0, Math.sin((since - 0.5) * 3.6)) * (since < 1.37 ? 1 : 0) : shot === 'sign' ? (since < 0.5 ? 0 : Math.exp(-(since - 0.5) * 1.2)) : shot === 'buy' ? Math.max(0, Math.sin(since * 2.2)) * 0.9 : shot === 'stand' ? Math.max(0, Math.sin(since * 0.9)) ** 6 : 0;
  poseSheru(0, flick, shot === 'menace' ? 0.28 - p * 0.1 : -0.05, -flick * 0.3, shot === 'menace' ? 0.012 : 0);
  if (flick > 0.55 && Math.random() < dt * 40) burst(hero.x + cut.dz * 1.1, 3, hero.z - cut.dx * 1.1, 1, 0x54d67a, 2.5, 0.14, 6);
}
function finaleCamera(view) {
  const t = cut.t, T = END, shot = cut.shot, next = T[END_SHOTS[END_SHOTS.indexOf(shot) + 1]], k = next ? clamp((t - T[shot]) / (next - T[shot]), 0, 1) : 0, slow = k * k * (3 - 2 * k), tall = clamp((1.3 - camera.aspect) / 0.8, 0, 1);
  const from = (r, s, y, lr, ls, ly, fov, roll = 0) => { cam.pos.set(outX(r, s), y, outZ(r, s)); cam.look.set(outX(lr, ls), ly, outZ(lr, ls)); view(fov, roll); };
  const near = (r, s, y, d) => from(r + d, s + 1.1, y - 0.2, r, s, y, 42, 0.03);
  if (shot === 'menace') from(4.6 + k * 0.5, 2.1, 1.3, FOE_AT, -0.3, 3.4 + slow * 0.7, 52, -0.04);
  else if (shot === 'grin') near(9, 0, 2.35, 4 - k * 0.8);
  else if (shot === 'boots') from(40.5 - k * 2, 1.2, 0.45, 46 - k * 6, 0, 0.8 + k * 0.4, 42, 0.05);
  else if (shot === 'walk') from(31.5, -2.2 + k * 1.2, 0.9, 39, 0, 2.1, 38, -0.04);
  else if (shot === 'face') { const r = Math.hypot(tiger.x, tiger.z); from(r - 2.7 + k * 0.4, -0.95, 3.1, r, -0.05, 3.2, 36, 0.03); }
  else if (shot === 'title') from(TIGER_AT - 5.6 - k * 1.6, 0, 0.75, TIGER_AT, 0, 2.35, 50);
  else if (shot === 'turn') from(FOE_AT + 6.2 - k * 1.2, -0.8, 5.2, FOE_AT, 0, 5.7, 40, 0.06 + k * 0.08);
  else if (shot === 'sky') from(12.5, 14.5, 0.8, 18, 8, Math.min(ally.y + 2, 14), 58, -0.05);
  else if (shot === 'land') from(12.6 + k * 0.8, 13.6 - k * 0.8, 1, 18, 8, 1.9 + k, 48, -0.03);
  else if (shot === 'brag') from(14.6, 11.2 - k * 0.7, 3.2, 18, 8, 3.55, 44, 0.03);
  else if (shot === 'aim') from(TIGER_AT + 5.4 - k * 0.6, 2.5, 3.6, FOE_AT, -1, 2.8, 44);
  else if (shot === 'fire') { const r = Math.hypot(rocket.position.x, rocket.position.z); from(r + 2.4, -2.6, rocket.position.y + 0.7, r - 5, 0.3, rocket.position.y, 62, 0.06); }
  else if (shot === 'hit') from(18, -13.5, 1.6, FOE_AT + 1, 1, 4.6, 58, 0.05);
  else if (shot === 'leap') from(18, -13.5, 1.6, FOE_AT + 1, 0.8, 6.4, 58, 0.03);
  else if (shot === 'smash') from(18 + k, -14 - k * 3, 1.7 + k * 1.2, FOE_AT, 0, 2.8, 58);
  else if (shot === 'rain') from(6.2 + k * 0.8, -5, 1.1, 14, -1, 2.4, 50, 0.02);
  else if (shot === 'sign') from(17.4 - k * 2 + tall * 2, 0.6, 1.7, 8, 1.2, 2.9, 50);
  else if (shot === 'ask') from(15.4 - k * 0.8, 2.9, 2.1, 10, -0.9, 2, 42, 0.02);
  else if (shot === 'buy') near(9, 0, 2.35, 4.2 - k * 0.6);
  else if (shot === 'sealed') from(12.7 - k * 0.4, 0.5, 1.5, 9, 0, 2.5, 42, -0.04);
  else { // the last picture: from the SOLD sign to Sravanan's elbow, 13.8 metres wide, has to fit any screen, beside or above the text
    const s = t - T.stand, push = 1 - Math.exp(-s * 0.55), sway = Math.sin(s * 0.21) * 1.4 * push, q = clamp((s - CREDITS_AT) / 1.6, 0, 1), aside = q * q * (3 - 2 * q), upright = camera.aspect < 1;
    const half = Math.tan((upright ? 46 * 1.45 : 46) * Math.PI / 360) * camera.aspect, wide = Math.max(8.2, 6.9 / half), dist = wide + (upright ? 0 : Math.max(13.8, 6.9 / 0.58 / half) - wide) * aside;
    from(9 + dist + (1 - push) * 7.8, sway - 1.5, 0.9 + push * 0.7, 9, -1.5 - (upright ? 0 : 0.3 * half * dist * aside), 3.6 - (upright ? 5 : 0.6) * aside, 46);
  }
}
function keepRuling() { // the shop doors stay open: play on after winning
  if (!stats.won) return;
  clearFinale(); stats.won = false; game.state = 'play'; hero.yaw = Math.atan2(cut.dx, cut.dz); hero.vx = hero.vz = 0; $('over').hidden = true; $('hud').hidden = false; $('touch').hidden = !input.touch; document.activeElement.blur(); openShop();
}
// Copies the boss's state onto the figure. In the finale the script moves him instead.
function animateCast(dt) {
  if (!sahur.film) {
    const e = enemies.find(o => o.active && o.type === 'sahur'); sahur.on = Boolean(e) && !e.ghost;
    if (e) Object.assign(sahur, { x: e.x, y: e.y, z: e.z, yaw: e.yaw, run: e.run, phase: e.phase, flash: e.flash, frozen: e.freeze > 0, tilt: 0 });
  }
  animateFigure(sahur, dt); animateFigure(tiger, dt); updateHusk(dt);
}

/* ============================================================ CHAOS */
const CHAOS_EVENTS = {
  gravity:  { name: 'Low gravity sale', text: 'Prices and people are floating' },
  blackout: { name: 'Blackout', text: 'Somebody did not pay the bill' },
  surge:    { name: 'Surge pricing', text: 'Double score, double panic' },
  allsides: { name: 'Everyone is invited', text: 'They come from all sides' },
  slippery: { name: 'Freshly mopped floor', text: 'The sign was AI generated too' },
  disco:    { name: 'Mandatory disco', text: 'They must dance. It is policy.' },
};
const CHAOS_IDS = Object.keys(CHAOS_EVENTS);
const chaos = { active: [], on: {}, last: [], deck: [], timer: 0, left: 0 };
// Events come from a shuffled deck, so all of them turn up before any comes round again.
function drawChaos(taken) {
  const fresh = id => !chaos.last.includes(id) && !taken.includes(id);
  if (wave.duel) return pick(CONFIG.DUEL.chaos.filter(fresh));
  if (!chaos.deck.some(fresh)) chaos.deck.push(...shuffle(CHAOS_IDS.filter(id => !chaos.deck.includes(id))));
  return chaos.deck.splice(chaos.deck.findIndex(fresh), 1)[0];
}
function updateChaos(dt) {
  if (chaos.active.length) { chaos.left -= dt; if (chaos.left <= 0) endChaos(); }
  if (wave.phase !== 'fight' || !(aliveCount + wave.queue.length)) return;
  chaos.timer -= dt;
  if (chaos.timer > 0 || chaos.active.length) return;
  const C = CONFIG.CHAOS, ids = [drawChaos([])]; if (Math.random() < C.stackChance) ids.push(drawChaos(ids));
  startChaos(ids);
  chaos.timer = rand(C.minGap, C.maxGap);
}
function startChaos(ids) {
  chaos.active = ids; chaos.last = ids; chaos.left = CONFIG.CHAOS.duration;
  for (const id of ids) chaos.on[id] = true;
  sfx('chaos'); shake(0.4);
  const E = CHAOS_EVENTS;
  if (ids.length > 1) announce('Chaos mode ×3', E[ids[0]].name + ' + ' + E[ids[1]].name); else announce(E[ids[0]].name, E[ids[0]].text);
}
function endChaos() { chaos.active = []; for (const id of CHAOS_IDS) chaos.on[id] = false; }

/* ============================================================ BUY-ORDER */
const BANK = [ // emoji, label, damage, behavior, cooldown, quip
  ['🖥️', 'a golden RTX 5090', 70, 'chain_lightning', 4, 'Runs Crysis. Runs elves over.'], ['🍲', 'a pot of angry biryani', 45, 'explode', 3, 'Extra spicy, zero survivors.'],
  ['🥟', 'one thousand momos', 18, 'bounce', 1, 'Steamed and fully weaponised.'], ['🐐', 'a goat with a law degree', 50, 'pierce', 3, 'Objection! Sustained! Headbutt!'],
  ['🛺', 'a turbo auto rickshaw', 60, 'pierce', 4, 'Meter is broken, boss.'], ['🧊', 'the entire Arctic', 40, 'freeze', 4, 'Slightly used, still cold.'],
  ['🩴', "grandma's flying slipper", 55, 'boomerang', 2, 'It always comes back.'], ['🦆', 'a duck with a grudge', 30, 'homing', 1, 'Quack means goodbye.'],
  ['📎', 'a haunted office printer', 48, 'explode', 3, 'PC load letter. Boom.'], ['🍍', 'pineapple pizza', 35, 'boomerang', 2, 'Everyone sent it back.'],
  ['🪩', 'a disco ball with Wi-Fi', 24, 'orbit', 6, 'Five bars, all bangers.'], ['🎺', 'a full wedding band', 32, 'chain_lightning', 2, 'They only know one song.'],
  ['🥥', 'a coconut subscription', 34, 'bounce', 2, 'Cancel anytime. You cannot.'], ['🚀', 'a budget space program', 78, 'homing', 6, 'Launched under budget.'],
  ['🧦', 'a single wet sock', 12, 'freeze', 1, 'Emotional damage only.'], ['🐟', 'a fish with confidence', 28, 'boomerang', 1, 'Slaps with purpose.'],
  ['🎹', 'a falling grand piano', 80, 'explode', 7, 'B flat. Very flat.'], ['🌶️', "the devil's chutney", 42, 'explode', 2, 'Milk will not help.'],
  ['🧾', 'a surprise tax audit', 65, 'chain_lightning', 5, 'Nobody escapes this one.'], ['🐝', 'free range bees', 14, 'homing', 1, 'Locally sourced violence.'],
  ['🍩', 'a donut the size of Delhi', 38, 'bounce', 2, 'Rolls through traffic.'], ['❄️', 'an industrial AC on 16', 30, 'freeze', 3, 'Dad is furious.'],
  ['🛒', 'a shopping cart, bad wheel', 44, 'bounce', 3, 'Steers itself, badly.'], ['📺', 'an unskippable ad', 25, 'orbit', 5, 'Closes in five seconds.'],
  ['🪑', 'a throne with cup holders', 58, 'explode', 4, 'Sit down. All of you.'], ['🐈', 'a cat that owns land', 36, 'homing', 2, 'The rent is due.'],
  ['🥁', 'a dhol at 6 in the morning', 40, 'chain_lightning', 3, 'The neighbours have surrendered.'], ['🗡️', 'a sword from a mall kiosk', 46, 'pierce', 2, 'Decorative. Mostly.'],
  ['🪐', 'a second hand planet', 72, 'orbit', 8, 'One previous owner.'], ['🧄', 'aggressive garlic bread', 22, 'pierce', 1, 'Kills vampires and dates.'],
].map(([emoji, label, damage, behavior, cooldown, quip]) => ({ emoji, label, damage, behavior, cooldown, quip }));
const EMOJI_WORDS = [[/gpu|rtx|computer|laptop|pc\b|server/, '🖥️'], [/cat|kitten/, '🐈'], [/goat|sheep/, '🐐'], [/dog|puppy/, '🐕'], [/car|truck|lambo|taxi/, '🚗'], [/phone|iphone/, '📱'], [/pizza/, '🍕'], [/burger/, '🍔'], [/tea|chai|coffee/, '☕'], [/sword|knife|blade/, '🗡️'], [/rocket|missile|space/, '🚀'],
  [/ice|snow|cold|frozen/, '🧊'], [/fire|flame|hot|lava/, '🔥'], [/gold|money|cash|rich/, '💰'], [/fish|shark|whale/, '🦈'], [/chicken|hen/, '🐔'], [/shoe|slipper|boot/, '👞'], [/house|castle|palace|mansion/, '🏰'], [/dragon|dino/, '🐉'], [/duck|goose/, '🦆'], [/samosa|momo|dumpling/, '🥟'], [/banana/, '🍌'], [/bomb|tnt|explo/, '💣'], [/guitar|music|drum/, '🎸'], [/cake|sweet|dessert|jamun/, '🍰']];
const BEHAVIOR_WORDS = [[/ice|snow|cold|frozen|freez/, 'freeze'], [/bomb|fire|explo|lava|tnt|spicy/, 'explode'], [/electric|gpu|rtx|thunder|lightning|laser|server|computer/, 'chain_lightning'], [/ball|rubber|bounc|jump/, 'bounce'], [/sword|spear|train|car\b|truck|arrow/, 'pierce'], [/rocket|missile|cat|dog|bee|drone/, 'homing'], [/planet|moon|ring|halo|satellite/, 'orbit'], [/slipper|boomerang|ex\b|refund/, 'boomerang']];
const QUIP_A = ['Paid in full.', 'Slightly used.', 'No refunds.', 'Limited edition.', 'Imported.', 'Zero percent EMI.', 'Ethically stolen.', 'Seen on TV.'];
const QUIP_B = ['Very shiny.', 'Bhai approved.', 'Still under warranty.', 'Smells expensive.', 'Handle with violence.', 'Batteries sold separately.', 'Elves hate it.', 'Totally legal.'];
const hash = text => { let h = 2166136261; for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619); return (h ^ h >>> 13) >>> 0; };
const cleanText = (value, max) => String(value ?? '').replace(/<[^>]*>/g, '').replace(/[<>&"`\u0000-\u001f]/g, '').replace(/\s+/g, ' ').trim().slice(0, max);
const lookup = (table, text) => table.find(([re]) => re.test(text))?.[1];
function offlineItem(text) {
  const key = text.toLowerCase(), banked = BANK.find(b => b.label.toLowerCase() === key);
  if (banked) return { ...banked };
  const h = hash(key), cooldown = 1 + (h >>> 3) % 6;
  return {
    emoji: lookup(EMOJI_WORDS, key) || BANK[h % BANK.length].emoji, label: text, cooldown, damage: clamp(16 + cooldown * 9 + (h >>> 9) % 14, 10, 80),
    behavior: lookup(BEHAVIOR_WORDS, key) || BEHAVIORS[(h >>> 14) % 8], quip: QUIP_A[(h >>> 17) % 8] + ' ' + QUIP_B[(h >>> 21) % 8],
  };
}
// Trust nothing that came over the network: every field is typed, clamped and stripped.
function validateItem(raw, text) {
  const safe = offlineItem(text);
  if (!raw || typeof raw !== 'object') return safe;
  const num = (v, a, b, d) => v !== null && v !== '' && Number.isFinite(Number(v)) ? clamp(Math.round(Number(v)), a, b) : d;
  return {
    emoji: cleanText(raw.emoji, 16).match(/\p{Extended_Pictographic}(?:\uFE0F|\p{Emoji_Modifier}|\u200D\p{Extended_Pictographic})*/u)?.[0] || safe.emoji,
    label: cleanText(raw.label, 40) || safe.label, damage: num(raw.damage, 10, 80, safe.damage), cooldown: num(raw.cooldown, 1, 8, safe.cooldown),
    behavior: BEHAVIORS.includes(raw.behavior) ? raw.behavior : safe.behavior, quip: cleanText(raw.quip, 60).split(' ').slice(0, 6).join(' ') || safe.quip,
  };
}
async function resolveOrder(text) {
  if (!CONFIG.PROXY_URL) return offlineItem(text);
  const abort = new AbortController(), timer = setTimeout(() => abort.abort(), CONFIG.PROXY_TIMEOUT * 1000);
  try {
    const res = await fetch(CONFIG.PROXY_URL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ order: text }), signal: abort.signal });
    return validateItem(res.ok ? await res.json() : null, text);
  } catch { return offlineItem(text); } finally { clearTimeout(timer); }
}
const weapon = { item: null, left: 0, cd: 0, duel: null, saved: [] }; // duel: the free boss-fight weapon
let buyTicket = 0;
const orderCost = () => CONFIG.BUY.cost + stats.orders.length * CONFIG.BUY.costStep;
function openBuy() {
  if (game.state !== 'play' || game.paused || cut.on || game.dying > 0) return;
  game.paused = true; holdAudio(true); input.keys.clear();
  if (input.locked) document.exitPointerLock();
  const poor = game.coins < orderCost();
  $('buyNote').textContent = poor ? `Delivery costs ${orderCost()} coins and you have ${game.coins}. Go collect some.` : `Type anything. It becomes a weapon. Delivery costs ${orderCost()} coins.`;
  $('chips').replaceChildren(...shuffle([...BANK]).slice(0, 6).map(b => { const c = document.createElement('button'); c.type = 'button'; c.textContent = b.emoji + ' ' + b.label; c.onclick = () => submitOrder(b.label, false); return c; }));
  $('buyText').value = ''; $('buyGo').textContent = 'Buy it'; $('buy').hidden = false;
  setBuyDisabled(poor);
  if (poor) $('buyClose').focus(); else $('buyText').focus();
}
function setBuyDisabled(off) { for (const el of $('buyForm').querySelectorAll('input, button')) if (el.id !== 'buyClose') el.disabled = off; }
function closeBuy() { buyTicket++; $('buy').hidden = true; document.activeElement.blur(); game.paused = false; holdAudio(false); clock.last = performance.now(); }
async function submitOrder(value, typed) {
  const text = cleanText(value, CONFIG.BUY.maxChars);
  if (!text || game.coins < orderCost()) return;
  const ticket = ++buyTicket;
  setBuyDisabled(true); $('buyGo').textContent = 'Haggling...';
  const item = await resolveOrder(text);
  if (ticket !== buyTicket) return; // the box was closed while waiting: no charge
  game.coins -= orderCost(); stats.orders.push({ text, typed });
  closeBuy(); equip(item);
}
function equip(item, text = item.quip) {
  weapon.item = item; weapon.left = CONFIG.BUY.duration; dressSpecials(item);
  announce(item.emoji + ' ' + item.label, text); sfx('buy'); burst(hero.x, 3, hero.z, 40, SPECIAL_LOOK[item.behavior].color, 10, 0.3);
}
function clearSpecials() { for (const s of specials) { s.life = 0; s.group.visible = false; } }
function resumeOrder() { // pick up an order that was put aside for a boss fight
  const order = weapon.saved.pop(); weapon.item = order?.item ?? null; if (order) { weapon.left = order.left; dressSpecials(order.item); }
}
function dressSpecials(item) {
  weapon.cd = 0.25; clearSpecials();
  specialMaterial.map?.dispose();
  specialMaterial.map = canvasTexture(128, 128, g => { g.font = '96px "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(item.emoji, 64, 70); });
  specialMaterial.needsUpdate = true;
}
function launchSpecial(item, index, count, target) {
  const s = specials.find(o => o.life <= 0);
  if (!s) return;
  const b = item.behavior, look = SPECIAL_LOOK[b], a = Math.atan2(hero.aimX, hero.aimZ) + (count > 1 ? (index - (count - 1) / 2) * 0.32 : 0);
  let dx = Math.sin(a), dz = Math.cos(a), dist = 14;
  if (target) { const t = Math.atan2(target.x - hero.x, target.z - hero.z) + (count > 1 ? (index - (count - 1) / 2) * 0.25 : 0); dx = Math.sin(t); dz = Math.cos(t); dist = Math.hypot(target.x - hero.x, target.z - hero.z); }
  const speed = { pierce: 36, explode: clamp(dist / 0.75, 6, 30), homing: 17, boomerang: 27, orbit: 0, chain_lightning: 40, freeze: 24, bounce: 17 }[b];
  s.b = b; s.x = hero.x + dx; s.y = 1.9 * hero.scale; s.z = hero.z + dz; s.vx = dx * speed; s.vz = dz * speed;
  s.vy = b === 'explode' ? 9 : b === 'bounce' ? 6 : b === 'homing' ? 6 : 0;
  s.life = { pierce: 1.1, explode: 2.5, homing: 3.6, boomerang: 2.4, orbit: 5, chain_lightning: 0.9, freeze: 1.1, bounce: 4 }[b];
  s.dmg = item.damage * mods.damage * (1 + (wave.n - 1) * 0.1) * (giant.on ? CONFIG.GIANT.damage : 1); s.hits.clear(); s.n = 0; s.t = 0; s.phase = index / count * TAU; s.target = target; s.uid = target ? target.uid : 0;
  s.mesh.geometry = look.geo; s.mesh.material.color.set(look.color); s.mesh.material.emissive.set(look.color).multiplyScalar(0.55); s.mesh.rotation.set(0, 0, 0); s.group.visible = true; s.group.scale.setScalar(hero.scale > 1.3 ? 1.5 : 1);
}
function updateWeapon(dt) {
  if (!weapon.item) return;
  if (weapon.item !== weapon.duel) weapon.left -= dt;
  weapon.cd -= dt;
  if (weapon.left <= 0) { if (weapon.duel) { weapon.item = weapon.duel; weapon.left = CONFIG.BUY.duration; dressSpecials(weapon.item); } else resumeOrder(); return; }
  if (weapon.cd > 0) return;
  const target = aimTarget() || nearestEnemy(hero.x, hero.z, 22);
  if (!target) return;
  const item = weapon.item, count = item.behavior === 'orbit' ? 3 : 1 + Math.floor(item.cooldown / 3); // slow weapons throw a bigger volley
  weapon.cd = item.cooldown;
  for (let i = 0; i < count; i++) launchSpecial(item, i, count, target);
  hero.punch = 1.4; sfx('dash'); shake(0.08);
}
function specialHit(s, e) {
  const l = Math.hypot(s.vx, s.vz) || 1, dx = s.vx / l, dz = s.vz / l, color = '#' + SPECIAL_LOOK[s.b].color.toString(16).padStart(6, '0');
  if (s.b === 'explode') { ring(s.x, s.z, 5.5, 0xff7a2a, 0.45); burst(s.x, 1, s.z, 30, 0xff7a2a, 13, 0.36); blast(s.x, s.z, 5.5, s.dmg, 15, 0, color); shake(0.35); hitstop(0.05); sfx('boom', 0.1); s.life = 0; return; }
  if (s.b === 'freeze') { ring(s.x, s.z, 5, 0xaee8ff, 0.5); burst(s.x, 1, s.z, 26, 0xd6f4ff, 9, 0.28, 4); blast(s.x, s.z, 5, s.dmg * 0.6, 2, 2.8, color); sfx('freeze', 0.1); s.life = 0; return; }
  if (s.b === 'chain_lightning') {
    let from = e; s.hits.set(e.uid, 1); lightning(hero.x, 2.2, hero.z, e.x, midY(e), e.z); const ex = e.x, ez = e.z; damageEnemy(e, s.dmg, dx, dz, 4, color);
    for (let i = 0; i < 5; i++) { const next = nearestEnemy(i ? from.x : ex, i ? from.z : ez, 9, s); if (!next) break; lightning(from.x, midY(from), from.z, next.x, midY(next), next.z); s.hits.set(next.uid, 1); from = next; damageEnemy(next, s.dmg * Math.pow(0.82, i + 1), 0, 0, 0, color); }
    sfx('zap', 0.08); shake(0.12); s.life = 0; return;
  }
  damageEnemy(e, s.b === 'orbit' ? s.dmg * 0.6 : s.dmg, dx, dz, 8, color);
  if (s.b === 'homing') { burst(s.x, s.y, s.z, 12, 0xff4fa3, 8, 0.24); if (++s.n >= 2) s.life = 0; else s.target = null; }
  if (s.b === 'bounce') { s.vy = 8; if (++s.n >= 7) { s.life = 0; return; } const next = nearestEnemy(s.x, s.z, 14, s); if (next) { const d = Math.hypot(next.x - s.x, next.z - s.z) || 1; s.vx = (next.x - s.x) / d * 17; s.vz = (next.z - s.z) / d * 17; } }
}
function updateSpecials(dt) {
  for (const s of specials) {
    if (s.life <= 0) continue;
    s.life -= dt; s.t += dt;
    const m = s.mesh;
    if (s.b === 'orbit') { const a = s.phase + s.t * 4.2, r = 4.3 * hero.scale; s.vx = Math.cos(a); s.vz = -Math.sin(a); s.x = hero.x + Math.sin(a) * r; s.z = hero.z + Math.cos(a) * r; s.y = 1.5 + Math.sin(s.t * 6 + s.phase) * 0.3; m.rotation.y += dt * 9; }
    else if (s.b === 'homing') {
      if (!s.target || !s.target.active || s.target.uid !== s.uid) { s.target = nearestEnemy(s.x, s.z, 40); s.uid = s.target ? s.target.uid : 0; }
      if (s.target) { const t = s.target, dx = t.x - s.x, dy = midY(t) - s.y, dz = t.z - s.z, l = Math.hypot(dx, dy, dz) || 1, k = Math.min(1, dt * 7); s.vx += (dx / l * 22 - s.vx) * k; s.vy += (dy / l * 22 - s.vy) * k; s.vz += (dz / l * 22 - s.vz) * k; }
      m.lookAt(s.x + s.vx, s.y + s.vy, s.z + s.vz);
    } else if (s.b === 'boomerang') {
      const back = s.t > 0.55, dx = hero.x - s.x, dz = hero.z - s.z, l = Math.hypot(dx, dz) || 1;
      if (back) { if (!s.n) { s.n = 1; s.hits.clear(); } s.vx = damp(s.vx, dx / l * 32, 6, dt); s.vz = damp(s.vz, dz / l * 32, 6, dt); if (l < 1.6) s.life = 0; }
      m.rotation.y += dt * 20;
    } else if (s.b === 'explode') { s.vy -= 24 * dt; m.rotation.x += dt * 7; if (s.y < 0.4) { specialHit(s, null); } }
    else if (s.b === 'bounce') { s.vy -= 26 * dt; m.rotation.x += dt * 10; if (s.y < 0.6 && s.vy < 0) { s.y = 0.6; s.vy = 8.5; burst(s.x, 0.2, s.z, 4, 0xffffff, 4, 0.18); } if (Math.hypot(s.x, s.z) > CONFIG.ARENA.radius + 4) { s.vx *= -1; s.vz *= -1; s.x += s.vx * dt * 2; s.z += s.vz * dt * 2; } }
    else if (s.b === 'pierce') m.rotation.y = Math.atan2(s.vx, s.vz);
    else { m.rotation.x += dt * 8; m.rotation.y += dt * 11; }
    if (s.b !== 'orbit') { s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt; }
    if (s.life > 0 && s.b !== 'orbit' && Math.random() < dt * 45) burst(s.x, s.y, s.z, 1, SPECIAL_LOOK[s.b].color, 1.5, 0.26, 2);
    const reach = s.b === 'pierce' ? 1.3 : s.b === 'boomerang' || s.b === 'orbit' ? 1.2 : 0.8;
    for (const e of enemies) {
      if (s.life <= 0) break;
      if (!e.active) continue;
      const again = s.hits.get(e.uid);
      if (again !== undefined && s.t - again < (s.b === 'orbit' || s.b === 'homing' || s.b === 'bounce' ? 0.5 : 99)) continue;
      if ((e.x - s.x) ** 2 + (e.z - s.z) ** 2 > (e.def.radius + reach) ** 2 || Math.abs(s.y - midY(e)) > (tallTarget(e) ? 4.5 : 2.4)) continue;
      s.hits.set(e.uid, s.t); specialHit(s, e);
    }
    s.group.position.set(s.x, s.y, s.z); s.group.visible = s.life > 0;
  }
}

/* ============================================================ UPDATE */
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), aimPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -1), aimPoint = new THREE.Vector3();
function updateHero(dt) {
  const H = CONFIG.HERO, A = CONFIG.ARENA; readMove();
  const s = Math.sin(cam.yaw), c = Math.cos(cam.yaw), idleMouse = input.touch || game.time - input.lastMouse > 4;
  // Aim: mouse-look uses the camera direction, the free cursor uses the point under it, keyboard-only uses the move direction, and touch aims by itself.
  const auto = input.touch ? aimTarget() : null;
  hero.pointing = false;
  if (auto) { hero.aimX = auto.x - hero.x; hero.aimZ = auto.z - hero.z; }
  else if (input.locked || !input.hover || idleMouse) {
    if (!input.locked && (steer.x || steer.y)) { hero.aimX = s * steer.y - c * steer.x; hero.aimZ = c * steer.y + s * steer.x; } else { hero.aimX = s; hero.aimZ = c; }
  } else {
    ray.setFromCamera(ndc.set(input.mx, input.my), camera);
    if (ray.ray.intersectPlane(aimPlane, aimPoint)) { hero.pointing = true; hero.aimX = aimPoint.x - hero.x; hero.aimZ = aimPoint.z - hero.z; } else { hero.aimX = ray.ray.direction.x; hero.aimZ = ray.ray.direction.z; }
  }
  const al = Math.hypot(hero.aimX, hero.aimZ) || 1; hero.aimX /= al; hero.aimZ /= al;
  // The camera orbits the tree, so the thing you defend stays in view. In a duel it locks on to the boss. Pushing the cursor to a screen edge peeks that way.
  if (!input.locked) {
    const edge = Math.max(0, Math.abs(input.mx) - 0.45) / 0.55, peek = input.hover && !idleMouse ? -Math.sign(input.mx) * edge * CONFIG.CAMERA.edgePan : 0;
    const turn = angleDelta(cam.yaw, (wave.duel ? Math.atan2(wave.boss.x - hero.x, wave.boss.z - hero.z) : Math.atan2(-hero.x, -hero.z)) + peek) * (1 - Math.exp(-CONFIG.CAMERA.orbit * dt));
    cam.yaw += clamp(turn, -2.4 * dt, 2.4 * dt);
  }

  let slip = chaos.on.slippery;
  for (const p of puddles) if (p.life > 0 && (p.x - hero.x) ** 2 + (p.z - hero.z) ** 2 < p.r * p.r) slip = true;
  hero.stun = Math.max(0, hero.stun - dt); hero.safe = Math.max(0, hero.safe - dt); hero.dashCd = Math.max(0, hero.dashCd - dt); hero.punch = damp(hero.punch, 0, 12, dt); hero.spin = Math.max(0, hero.spin - dt * 2.2);
  const speed = H.speed * mods.speed * (chaos.on.surge ? 1.2 : 1);
  if (hero.dash > 0) {
    hero.dash -= dt; hero.vx = hero.dashX * H.dashSpeed; hero.vz = hero.dashZ * H.dashSpeed;
    if (hero.dash <= 0) { hero.vx *= 0.35; hero.vz *= 0.35; }
    burst(hero.x, 1, hero.z, 1, 0xffd23c, 2, 0.3, 3);
    for (const e of enemies) if (e.active && e.stomped <= 0 && (e.x - hero.x) ** 2 + (e.z - hero.z) ** 2 < (e.def.radius + 1.5 * hero.scale) ** 2) { e.stomped = 0.4; damageEnemy(e, H.dashDamage * mods.damage * (giant.on ? CONFIG.GIANT.damage : 1), hero.dashX, hero.dashZ, 18); shake(0.1); }
  } else {
    const k = hero.stun > 0 ? 2 : slip ? H.slipAccel : H.accel;
    const wx = hero.stun > 0 ? 0 : (s * steer.y - c * steer.x) * speed, wz = hero.stun > 0 ? 0 : (c * steer.y + s * steer.x) * speed;
    hero.vx = damp(hero.vx, wx * (slip ? 1.25 : 1), k, dt); hero.vz = damp(hero.vz, wz * (slip ? 1.25 : 1), k, dt);
  }
  hero.x += hero.vx * dt; hero.z += hero.vz * dt;
  const r = Math.hypot(hero.x, hero.z) || 0.01, inner = A.treeRadius + 0.8 * hero.scale;
  if (r > A.radius) { hero.x *= A.radius / r; hero.z *= A.radius / r; } else if (r < inner) { hero.x *= inner / r; hero.z *= inner / r; }
  const moving = Math.hypot(hero.vx, hero.vz);
  if (hero.y <= 0 && chaos.on.gravity && moving > 3) hero.vy = 7;
  hero.vy -= (chaos.on.gravity ? 9 : 32) * dt; hero.y += hero.vy * dt;
  if (hero.y < 0) { if (hero.vy < -6) { hero.punch = 0.8; burst(hero.x, 0.2, hero.z, 5, 0xffffff, 4, 0.22); } hero.y = 0; hero.vy = 0; }
  hero.scale = damp(hero.scale, giant.on ? 2.3 : 1, 5, dt);
  hero.yaw += angleDelta(hero.yaw, Math.atan2(hero.aimX, hero.aimZ)) * (1 - Math.exp(-14 * dt));

  if (giant.on && moving > 2) { hero.stomp -= dt; if (hero.stomp <= 0) { hero.stomp = 0.38; ring(hero.x, hero.z, 5, 0xfff0c4, 0.3); shake(0.16); sfx('thud'); blast(hero.x, hero.z, 5, CONFIG.GIANT.stomp * CONFIG.GIANT.damage * mods.damage, 10); } }

  hero.fire -= dt;
  const target = hero.fire <= 0 && hero.stun <= 0 ? aimTarget() : null;
  if (target) {
    const rate = 1 + Math.min(CONFIG.GUN.maxFireBonus, mods.fire - 1); hero.fire = CONFIG.GUN.interval / rate / (chaos.on.surge ? 1.25 : 1); hero.punch = Math.max(hero.punch, 0.6);
    const n = mods.shots, a = Math.atan2(target.x - hero.x, target.z - hero.z), side = hero.side = -hero.side; hero.thrown = 0;
    for (let i = 0; i < n; i++) fireShot(hero.x + Math.sin(a) * hero.scale + Math.cos(a) * 0.7 * side, 1.7 * hero.scale + hero.y, hero.z + Math.cos(a) * hero.scale - Math.sin(a) * 0.7 * side, target, CONFIG.GUN.damage * mods.damage * (giant.on ? CONFIG.GIANT.damage : 1), (i - (n - 1) / 2) * 0.13, Math.random() < 0.3 ? 1 : 0);
    sfx('throw');
  }
  // Body language: bob, lean into the movement, squash on throws and landings.
  const run = Math.min(1.15, moving / H.speed), fx = Math.sin(hero.yaw), fz = Math.cos(hero.yaw), bob = Math.abs(Math.cos(hero.step)) * 0.14 * run;
  const forward = (hero.vx * fx + hero.vz * fz) / H.speed, side = (hero.vx * fz - hero.vz * fx) / H.speed, squash = 1 - hero.punch * 0.05 + Math.sin(hero.step * 2) * 0.02 * run;
  hero.thrown += dt; hero.run = damp(hero.run, hero.y > 0.3 ? 0.35 : hero.dash > 0 ? 1.3 : run, 12, dt);
  // Legs follow the running direction while the chest keeps aiming. Past 90 degrees he backpedals instead.
  const heading = moving > 1.2 ? Math.atan2(side, forward) : 0, back = Math.abs(heading) > 1.75;
  hero.hips = damp(hero.hips, clamp(back ? angleDelta(Math.PI, heading) : heading, -1.1, 1.1), 10, dt);
  hero.step += (back ? -1 : 1) * moving * dt * 1.15;
  flop(hero, -side * 0.07, clamp(forward * 0.2, -0.16, 0.3) + (hero.stun > 0 ? -0.5 : 0), dt);
  const arm = hero.spin > 0 ? 1 : hero.thrown < 0.06 ? hero.thrown / 0.06 : Math.exp(-(hero.thrown - 0.06) * 8);
  heroPose.a.set(hero.step, hero.run, arm * hero.side, hero.lag); heroPose.b.set(-arm * hero.side * 0.32, hero.bow + arm * 0.1, 1, hero.hips);
  heroRoot.position.set(hero.x, hero.y + bob * hero.scale, hero.z);
  heroRoot.rotation.set(clamp(forward * 0.07, -0.2, 0.25), hero.yaw + hero.spin * hero.spin * TAU * 2, clamp(-side * 0.09, -0.2, 0.2), 'YXZ');
  heroRoot.scale.set(hero.scale * (2 - squash), hero.scale * squash * (hero.dash > 0 ? 0.86 : 1), hero.scale * (2 - squash) * (hero.dash > 0 ? 1.25 : 1));
}

// Both bosses hunt Sheru and ignore the tree. They set e.dx / e.dz as the velocity they want.
function steerBoss(e, dt, rush) {
  const d = e.def, hx = hero.x - e.x, hz = hero.z - e.z, hd = Math.hypot(hx, hz) || 1, ux = hx / hd, uz = hz / hd, angry = e.hp < e.maxHp * CONFIG.DUEL.enrageAt, hurry = (angry ? 1.3 : 1) * ease('bossPace');
  const face = k => { e.yaw += angleDelta(e.yaw, Math.atan2(hx, hz)) * Math.min(1, dt * k); };
  // Walk round the trunk instead of into it.
  const steer = (x, z, speed) => { const r = Math.hypot(e.x, e.z) || 1, near = clamp(1 - (r - CONFIG.ARENA.treeRadius - d.radius) / 3, 0, 1), into = -(x * e.x + z * e.z) / r, turn = e.x * uz - e.z * ux > 0 ? 1 : -1; if (near > 0 && into > 0) { x += e.z / r * turn * near * 1.6 * -1; z += -e.x / r * turn * near * 1.6 * -1; const l = Math.hypot(x, z) || 1; x /= l; z /= l; } e.dx = x * speed; e.dz = z * speed; };
  if (angry && !e.stage) { e.stage = 1; popup(e.x, midY(e) + 4, e.z, BOSS_ANGRY[e.type], '#ff2438', 44); ring(e.x, e.z, 12, 0xff2438, 0.6); shake(0.6); sfx('boss'); }
  if (e.type === 'sahur') { steerSahur(e, dt, { x: ux, z: uz, d: hd }, hurry, angry, face, steer); return; }
  if (e.type === 'marco') { steerMarco(e, dt, { x: ux, z: uz, d: hd }, hurry, angry, face, steer); return; }
  if (e.type === 'santa') {
    // 0 chase, 1 stomp wind-up, 2 leaping, 3 recover, 4 gift storm, 5 glitched away
    if (e.state === 0) {
      face(6); steer(ux, uz, hd > 3.6 ? d.speed * hurry : 0);
      if (e.timer <= 0) {
        e.timer = d.special / hurry; e.thrown = 0;
        const move = ['leap', 'glitch', 'storm', 'gifts'][e.combo++ % 4];
        if (move === 'leap') startLeap(e); else if (move === 'glitch') glitchAway(e); else if (move === 'gifts') summonGifts(e);
        else { e.state = 4; e.stateAt = 0.35; popup(e.x, 8.5, e.z, 'DOWNLOADING GIFTS...', '#ff7ae8', 34); sfx('chaos'); }
      } else if (hd < 6.5 && e.attack <= 0) startStomp(e, 0.75 / hurry);
    } else if (e.state === 1) { e.dx = e.dz = 0; e.stateAt -= dt; if (e.stateAt <= 0) { e.lunge = 1; e.state = 3; e.stateAt = 0.5; addQuake(e.x, e.z, d.quakeDmg); } }
    else if (e.state === 2) {
      e.stateAt -= dt; const t = clamp(1 - e.stateAt / 1.05, 0, 1); e.dx = e.dz = 0; e.x = e.fromX + (e.toX - e.fromX) * t; e.z = e.fromZ + (e.toZ - e.fromZ) * t; e.y = Math.sin(t * Math.PI) * 7; e.vy = 0;
      if (t >= 1) { e.y = 0; e.lunge = 1; if (angry) addQuake(e.x, e.z, d.quakeDmg); if (++e.thrown < (angry ? 3 : 1)) startLeap(e); else { e.state = 3; e.stateAt = 0.75 / hurry; } }
    } else if (e.state === 4) { // corrupted gifts fall on Sheru, on where he is heading, and all around him
      e.dx = e.dz = 0; face(6); e.stateAt -= dt; e.lunge = Math.max(e.lunge, 0.55);
      if (e.stateAt <= 0) { dropGift(e, e.thrown % 3); e.stateAt = 0.21 / hurry; if (++e.thrown >= d.stormGifts * (angry ? 1.4 : 1)) { e.state = 3; e.stateAt = 0.5; } }
    } else if (e.state === 5) { e.dx = e.dz = 0; e.stateAt -= dt; if (Math.random() < dt * 60) burst(e.x + rand(-1.5, 1.5), rand(0.5, 6), e.z + rand(-1.5, 1.5), 1, pick([0xd42bd0, 0x35e0ff]), 2, 0.34, 0); if (e.stateAt <= 0) glitchBack(e, hurry); }
    else { e.dx = e.dz = 0; e.stateAt -= dt; if (e.stateAt <= 0) { e.state = 0; e.attack = d.every; } }
    return;
  }
  // Naqli Bhai: 0 circle and throw, 1 dash wind-up, 2 dash, 3 charge Naqli Entry
  if (e.state === 0) {
    const spin = e.combo % 2 ? 1 : -1, pull = clamp((hd - 9) * 0.4, -1, 1); face(9); steer(ux * pull + uz * spin * 0.8, uz * pull - ux * spin * 0.8, d.speed * hurry);
    if (e.attack <= 0 && hd < 24) { e.attack = d.every / rush / hurry; const lead = hd / 17 * 0.6; throwFakes(e, hx + hero.vx * lead, hz + hero.vz * lead, angry ? 2 : 1); }
    if (e.timer <= 0) { e.combo++; if (e.combo % 3 === 0) { e.state = 3; e.timer = 1.25 / hurry; addZone(e.x, e.z, d.blast, e.timer, d.dmg); popup(e.x, 6, e.z, 'NAQLI ENTRY', '#ff4a5e', 34); sfx('zap'); } else { e.state = 1; e.timer = 0.5 / hurry; ring(e.x, e.z, 3, 0xff2438, 0.4); } }
  } else if (e.state === 1) { face(20); e.dx = e.dz = 0; e.toX = ux; e.toZ = uz; if (e.timer <= 0) { e.state = 2; e.timer = 0.45; sfx('dash'); } }
  else if (e.state === 2) { e.dx = e.toX * d.dash; e.dz = e.toZ * d.dash; e.yaw = Math.atan2(e.toX, e.toZ); burst(e.x, 1.4, e.z, 1, 0xff2438, 2, 0.3, 3); if (e.timer <= 0) { if (angry && !e.again) { e.again = true; e.state = 1; e.timer = 0.32; } else { e.again = false; e.state = 0; e.timer = 2 / hurry; } } }
  else { e.dx = e.dz = 0; if (e.timer <= 0) { e.state = 0; e.timer = 2.2 / hurry; e.lunge = 1; burst(e.x, 1, e.z, 40, 0xff2438, 14, 0.32); } }
}
function startStomp(e, time) { e.state = 1; e.stateAt = time; addZone(e.x, e.z, e.def.stomp, time, e.def.dmg, e); }
function glitchAway(e) { e.state = 5; e.stateAt = 0.6; e.ghost = true; popup(e.x, 7, e.z, 'SANTA.EXE STOPPED', '#35e0ff', 34); sfx('zap', 0); burst(e.x, 3.5, e.z, 50, 0xd42bd0, 11, 0.4, 0); burst(e.x, 3.5, e.z, 50, 0x35e0ff, 11, 0.4, 0); ring(e.x, e.z, 5, 0x35e0ff, 0.4); }
function glitchBack(e, hurry) { // behind Sheru, wherever there is room, with a stomp already on the way
  const back = Math.atan2(-hero.aimX, -hero.aimZ); let x = e.x, z = e.z;
  for (const turn of [0, 0.7, -0.7, 1.4, -1.4, 2.2, -2.2, Math.PI]) { const a = back + turn, r = Math.hypot(x = hero.x + Math.sin(a) * 5, z = hero.z + Math.cos(a) * 5); if (r < CONFIG.ARENA.radius && r > CONFIG.ARENA.treeRadius + e.def.radius + 0.5) break; }
  e.x = x; e.z = z; e.ghost = false; e.yaw = Math.atan2(hero.x - x, hero.z - z); e.flash = 1; sfx('zap', 0); shake(0.4); burst(x, 3.5, z, 60, 0x35e0ff, 12, 0.4, 0); burst(x, 3.5, z, 40, 0xd42bd0, 12, 0.4, 0); popup(x, 8.5, z, 'HO.', '#ff7ae8', 44); startStomp(e, 0.85 / hurry);
}
function dropGift(e, kind) {
  const c = crates.find(o => o.life <= 0); if (!c) return;
  const lead = kind === 1 ? 0.9 : 0, a = rand(TAU), off = kind === 2 ? rand(4, 8) : rand(0, 1.2); let x = hero.x + hero.vx * lead + Math.sin(a) * off, z = hero.z + hero.vz * lead + Math.cos(a) * off; const r = Math.hypot(x, z) || 1; if (r > CONFIG.ARENA.radius) { x *= CONFIG.ARENA.radius / r; z *= CONFIG.ARENA.radius / r; }
  Object.assign(c, { life: CRATE_AIR, high: true, fx: x, fz: z, tx: x, tz: z, spin: rand(TAU) }); addZone(x, z, 3.3, CRATE_AIR, e.def.stormDmg); sfx('throw');
}
function startLeap(e) {
  let x = hero.x + hero.vx * 0.45, z = hero.z + hero.vz * 0.45; const r = Math.hypot(x, z) || 1, k = clamp(r, CONFIG.ARENA.treeRadius + 3, CONFIG.ARENA.radius - 1) / r; x *= k; z *= k;
  e.state = 2; e.stateAt = 1.05; e.fromX = e.x; e.fromZ = e.z; e.toX = x; e.toZ = z; e.yaw = Math.atan2(x - e.x, z - e.z); addZone(x, z, e.def.leap, 1.05, e.def.leapDmg); sfx('dash');
}
function addZone(x, z, r, time, dmg, owner = null) { // owner: whoever is winding up. Freezing them pauses the circle too
  const o = zones.find(q => q.life <= 0); if (!o) return;
  Object.assign(o, { x, z, r, dmg, owner, life: time, max: time });
  for (const m of [o.edge, o.fill]) { m.position.set(x, m === o.edge ? 0.13 : 0.11, z); m.visible = true; } o.edge.scale.set(r, 1, r); o.fill.scale.set(0.01, 1, 0.01);
}
function updateZones(dt) {
  for (const o of zones) {
    if (o.life <= 0 || o.owner?.freeze > 0) continue;
    o.life -= dt; const k = o.r * clamp(1 - o.life / o.max, 0.01, 1); o.fill.scale.set(k, 1, k);
    if (o.life > 0) continue;
    o.edge.visible = o.fill.visible = false; press(o.x, o.z, 0, o.r); ring(o.x, o.z, o.r * 1.1, 0xff2438, 0.4); burst(o.x, 0.4, o.z, 34, 0xffffff, 12, 0.3); shake(0.6); sfx('boom', 0.1);
    const dx = hero.x - o.x, dz = hero.z - o.z, l = Math.hypot(dx, dz);
    if (l < o.r + 0.3 && hero.y < 3) hurtHero(o.dmg, dx / (l || 1), dz / (l || 1), 26);
  }
}
function updateEnemies(dt) {
  const A = CONFIG.ARENA, beat = Math.max(0, Math.sin(game.time * 9)), rush = (chaos.on.surge ? 1.35 : 1) * Math.min(1.6, 1 + (wave.n - 1) * CONFIG.WAVES.speedGrowth) * ease('enemySpeed');
  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i];
    if (!e.active) continue;
    const d = e.def, dist = Math.hypot(e.x, e.z) || 0.01, tx = -e.x / dist, tz = -e.z / dist, reach = A.treeRadius + d.radius;
    e.flash = Math.max(0, e.flash - dt * 7); e.freeze = Math.max(0, e.freeze - dt); e.stomped -= dt; e.lunge = Math.max(0, e.lunge - dt * 3.5);
    const active = e.freeze <= 0, pace = active ? rush * (chaos.on.disco ? beat * 1.5 : 1) : 0;
    let wantX = 0, wantZ = 0;
    if (active) { e.phase += dt * (e.type === 'elf' ? 11 : e.type === 'santa' ? 3.2 : e.type === 'naqli' ? 10 : e.type === 'marco' || e.type === 'sahur' ? (e.state === 2 ? 15 : 5.5) : 7) * rush; e.attack -= dt; e.timer -= dt; }
    if (e.type === 'gift') {
      if (e.timer <= 0) { e.active = false; aliveCount--; explodeGift(e, false); continue; }
      if (e.y > 0 || e.vy > 0) { wantX = e.dx; wantZ = e.dz; }
    } else if (e.type === 'reindeer') {
      // 0 trot in, 1 wind up, 2 wobbly charge, 3 catch breath
      if (e.state === 0) { wantX = tx * d.speed; wantZ = tz * d.speed; e.yaw += angleDelta(e.yaw, Math.atan2(tx, tz)) * Math.min(1, dt * 6); if (dist < 19 && e.timer <= 0) { e.state = 1; e.timer = 0.75; } }
      else if (e.state === 1) {
        const atHero = (e.uid & 3) === 0 && Math.hypot(hero.x - e.x, hero.z - e.z) < 16, gx = atHero ? hero.x - e.x : -e.x, gz = atHero ? hero.z - e.z : -e.z, l = Math.hypot(gx, gz) || 1;
        e.dx = gx / l; e.dz = gz / l; e.yaw += angleDelta(e.yaw, Math.atan2(gx, gz)) * Math.min(1, dt * 9);
        if (e.timer <= 0) { e.state = 2; e.timer = 1.5; burst(e.x, 0.3, e.z, 8, 0xffffff, 5, 0.3); }
      } else if (e.state === 2) {
        const w = Math.sin(e.phase * 1.4) * 7; wantX = e.dx * d.charge - e.dz * w; wantZ = e.dz * d.charge + e.dx * w; e.yaw = Math.atan2(wantX, wantZ);
        if (e.timer <= 0) { e.state = 3; e.timer = 0.9; }
      } else if (e.timer <= 0) e.state = 0;
    } else if (d.boss) {
      if (active) steerBoss(e, dt, rush); wantX = e.dx; wantZ = e.dz;
    } else {
      e.yaw += angleDelta(e.yaw, Math.atan2(tx, tz)) * Math.min(1, dt * 6);
      if (dist > reach + 0.1) { const zig = e.type === 'elf' ? Math.sin(e.phase * 0.35 + e.uid) * 0.55 : 0; wantX = (tx - tz * zig) * d.speed; wantZ = (tz + tx * zig) * d.speed; }
      if (e.type === 'snowman' && active && e.timer <= 0) { e.timer = 2.4; addPuddle(e.x, e.z, 1.7); }
    }
    e.vx = wantX * pace; e.vz = wantZ * pace;
    const fx = Math.sin(e.yaw), fz = Math.cos(e.yaw), ux = e.vx + e.kx, uz = e.vz + e.kz;
    if (active) { e.run = damp(e.run, Math.min(1, Math.hypot(e.vx, e.vz) / (d.speed || 1)), 10, dt); flop(e, -(ux * fz - uz * fx) * 0.02, -(ux * fx + uz * fz) * 0.014 + (e.state === 1 ? -0.25 : 0), dt); }
    e.kx = damp(e.kx, 0, 5, dt); e.kz = damp(e.kz, 0, 5, dt);
    e.vy -= (chaos.on.gravity ? 8 : 26) * dt; e.y += e.vy * dt;
    if (e.y <= 0) { e.y = 0; e.vy = chaos.on.gravity && !d.boss && e.type !== 'gift' && active ? rand(4, 7) : 0; }
    for (let j = i + 1; j < enemies.length; j++) { // keep the crowd from merging into one elf
      const o = enemies[j]; if (!o.active) continue;
      const dx = o.x - e.x, dz = o.z - e.z, min = (d.radius + o.def.radius) * 0.85, q = dx * dx + dz * dz;
      if (q < min * min && q > 1e-4) { const l = Math.sqrt(q), push = (min - l) / l * Math.min(0.5, dt * 6), mine = d.boss ? 0 : o.def.boss ? 2 : 1; e.x -= dx * push * mine; e.z -= dz * push * mine; o.x += dx * push * (2 - mine); o.z += dz * push * (2 - mine); }
    }
    e.x += (e.vx + e.kx) * dt; e.z += (e.vz + e.kz) * dt;
    let r = Math.hypot(e.x, e.z) || 0.01;
    if (r > 42) { e.x *= 42 / r; e.z *= 42 / r; }
    if (r < reach && e.type !== 'gift') {
      e.x *= reach / r; e.z *= reach / r; r = reach;
      if (e.type === 'reindeer' && e.state === 2) { hurtTree(d.dmg, e.type); e.state = 3; e.timer = 1.1; e.kx = e.x / r * 14; e.kz = e.z / r * 14; e.vy = 5; }
    }
    if (e.type !== 'reindeer' && e.type !== 'gift' && !d.boss && active && r < reach + 0.4 && e.attack <= 0) { e.attack = d.every / rush; e.lunge = 1; hurtTree(d.dmg, e.type); }
    if (active && e.type !== 'gift') {
      const hx = hero.x - e.x, hz = hero.z - e.z, hd = Math.hypot(hx, hz), touch = d.radius * 0.75 + 0.55;
      if (hd < touch && hero.y < 2.5) {
        if (d.boss) { if (e.state === 2 && e.type !== 'santa') hurtHero(d.chargeDmg ?? d.dashDmg, hx / (hd || 1), hz / (hd || 1), 22); }
        else if (hero.scale > 1.6) damageEnemy(e, 4, -hx / (hd || 1), -hz / (hd || 1), 12);
        else if (e.type !== 'elf' || (e.uid % 3 === 0)) bumpHero(hx / (hd || 1), hz / (hd || 1), e.type === 'elf' ? 9 : 18);
      }
    }
  }
}
function summonGifts(e) {
  e.lunge = 1; popup(e.x, 8, e.z, pick(['HO.', 'HO HO H0.', 'GIFT.EXE', 'MERRY ERROR']), '#ff7ae8', 34); sfx('zap');
  for (let i = 0; i < 3 + Math.min(3, wave.n / 5 | 0); i++) {
    const g = spawnEnemy('gift', e.x + rand(-1, 1), e.z + rand(-1, 1)); if (!g) return;
    const atHero = i === 0, a = rand(TAU), reach = atHero ? 0 : rand(4, 8), tx = hero.x + Math.sin(a) * reach, tz = hero.z + Math.cos(a) * reach;
    g.y = 4; g.vy = 11; g.dx = (tx - g.x) / 1.15; g.dz = (tz - g.z) / 1.15; g.timer = 1.15 + rand(0.7, 1.3);
  }
}
function throwFakes(e, dx, dz, spread) {
  const a = Math.atan2(dx, dz); e.hand = -e.hand; e.lunge = 1; sfx('throw', 0);
  for (let i = -spread; i <= spread; i++) {
    const f = fakes.find(o => o.life <= 0); if (!f) return;
    f.life = 1.7; f.x = e.x + Math.sin(a) * 1.4; f.z = e.z + Math.cos(a) * 1.4; f.y = 2.2; f.vx = Math.sin(a + i * 0.2) * 17; f.vz = Math.cos(a + i * 0.2) * 17; f.spin = rand(TAU);
  }
}
function updateFakes(dt) {
  for (const f of fakes) {
    if (f.life <= 0) continue;
    f.life -= dt; f.spin += dt * 13; f.x += f.vx * dt; f.z += f.vz * dt; f.y = damp(f.y, 1.5, 3, dt);
    const dx = f.x - hero.x, dz = f.z - hero.z;
    if (dx * dx + dz * dz < (1.1 * hero.scale) ** 2 && hero.y < 2.5) { // a dash shreds it
      const l = Math.hypot(f.vx, f.vz); hurtHero(CONFIG.ENEMIES.naqli.noteDmg, f.vx / l, f.vz / l, 7, 0.4);
      f.life = 0; burst(f.x, f.y, f.z, 6, 0xff2438, 5, 0.2);
    } else if (f.x * f.x + f.z * f.z < (CONFIG.ARENA.treeRadius + 0.3) ** 2) { f.life = 0; burst(f.x, f.y, f.z, 5, 0xff2438, 4, 0.18); } // the tree makes good cover
  }
}
function updateGuards(dt) {
  for (const g of guards) {
    if (!g.active) continue;
    const near = nearestEnemy(0, 0, 17); g.phase += dt * 0.5; g.fire -= dt;
    const tx = Math.sin(g.phase) * 7, tz = Math.cos(g.phase) * 7; g.x = damp(g.x, tx, 3, dt); g.z = damp(g.z, tz, 3, dt);
    const face = near ? Math.atan2(near.x - g.x, near.z - g.z) : g.phase + Math.PI / 2; g.yaw += angleDelta(g.yaw, face) * Math.min(1, dt * 8);
    if (near && g.fire <= 0) { g.fire = 0.85; fireShot(g.x, 1.8, g.z, near, CONFIG.GUN.damage * mods.damage, 0, 2); }
    g.pose.a.set(game.time * 8, 0.6, Math.max(0, g.fire - 0.45) * 2.5, 0); g.root.position.set(g.x, 0, g.z); g.root.rotation.set(0, g.yaw, 0);
  }
}
function updateShots(dt) {
  for (const s of shots) {
    if (s.life <= 0) continue;
    s.life -= dt; s.spin += dt * 14;
    const t = s.target;
    if (t.active && t.uid === s.uid) { // gentle homing: forgiving without looking like it
      const dx = t.x - s.x, dy = midY(t) - s.y, dz = t.z - s.z, l = Math.hypot(dx, dy, dz) || 1, v = Math.hypot(s.vx, s.vz), k = Math.min(1, dt * 6);
      s.vx += (dx / l * v - s.vx) * k; s.vy += (dy / l * v - s.vy) * k; s.vz += (dz / l * v - s.vz) * k;
    }
    s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt;
    if (s.y < 0.1) { s.life = 0; continue; }
    for (const e of enemies) {
      if (!e.active || (e.x - s.x) ** 2 + (e.z - s.z) ** 2 > (e.def.radius + 0.35 * s.size) ** 2 || Math.abs(s.y - midY(e)) > (tallTarget(e) ? 4 : 1.8)) continue;
      const l = Math.hypot(s.vx, s.vz) || 1; damageEnemy(e, s.dmg * rand(0.88, 1.12), s.vx / l, s.vz / l, 4.5); s.life = 0; break;
    }
  }
}
function updatePickups(dt) {
  const reach = CONFIG.COINS.magnet * mods.magnet * hero.scale * ease('magnet');
  for (const c of coins) {
    if (c.life <= 0) continue;
    c.life -= dt; const dx = hero.x - c.x, dz = hero.z - c.z, d = Math.hypot(dx, dz) || 0.01;
    if (c.life < 15.4 && (d < reach || wave.phase === 'shop')) { const k = Math.min(1, dt * 10); c.vx += (dx / d * 26 - c.vx) * k; c.vz += (dz / d * 26 - c.vz) * k; c.vy = (1.4 - c.y) * 6; }
    else { c.vy -= (chaos.on.gravity ? 8 : 26) * dt; if (c.y <= 0.35 && c.vy < 0) { c.y = 0.35; c.vy *= -0.4; c.vx *= 0.6; c.vz *= 0.6; } }
    c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt;
    if (d < 1.3 * hero.scale && c.life < 15.4) { c.life = 0; game.coins++; healHero(CONFIG.DUEL.healPerCoin); game.score += 2 * scoreMult(); sfx('coin', 0.03); burst(c.x, 1.4, c.z, 2, 0xffd23c, 3, 0.14); }
  }
  for (const p of puddles) p.life -= dt;
}
function updateEffects(dt) {
  for (const p of particles) { if (p.life <= 0) continue; p.life -= dt; p.vy -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.y < 0.08) { p.y = 0.08; p.vy *= -0.3; p.vx *= 0.7; p.vz *= 0.7; } }
  for (const b of bolts) b.life -= dt;
  for (const r of rings) { if (r.life <= 0) continue; r.life -= dt; const t = 1 - Math.max(0, r.life) / r.max, k = 1 - (1 - t) ** 3; r.mesh.scale.set(r.radius * k + 0.01, 1, r.radius * k + 0.01); r.mesh.material.opacity = (1 - t * t) * 0.75; if (r.life <= 0) r.mesh.visible = false; }
  tree.shake = Math.max(0, tree.shake - dt * 2.2); tree.sqz = damp(tree.sqz, 0, 9, dt);
  updateAlly(dt); animateMarco(dt); animateCast(dt);
  if (storm.on) { storm.t += dt; if (storm.out >= 0 && (storm.out += dt) > 1.5) storm.on = false; }
  let landed = false;
  for (let i = 0; i < ornaments.length; i++) {
    const o = ornaments[i]; if (o.t >= 1.35 && !o.dirty) continue;
    o.t += dt * 1.15; o.dirty = false; landed = true;
    const t = Math.min(1, o.t), k = t * t * (3 - 2 * t), at = spots[o.spot], pop = o.t > 1 ? 1 + Math.sin(Math.min(1, (o.t - 1) / 0.35) * Math.PI) * 0.7 : 1.5 - t * 0.5, z = o.size * pop;
    _m.makeScale(z, z, z).setPosition(o.sx + (at.x - o.sx) * k, o.sy + (at.y - o.sy) * k + Math.sin(k * Math.PI) * 7, o.sz + (at.z - o.sz) * k); ornamentMesh.setMatrixAt(i, _m);
  }
  if (landed) ornamentMesh.instanceMatrix.needsUpdate = true;
  ornamentMesh.count = ornaments.length;
}
function updateGame(dt) {
  game.time += dt; if (wave.phase === 'fight') ally.cd = Math.max(0, ally.cd - dt);
  updateGiant(dt); updateHero(dt); updateWaves(dt); updateChaos(dt); updateEnemies(dt); updateGuards(dt); updateWeapon(dt); updateShots(dt); updateFakes(dt); updateZones(dt); updateMarcoAttacks(dt); updateSpecials(dt); updatePickups(dt);
}

/* ============================================================ RENDER */
function updateCamera(rdt) {
  const C = CONFIG.CAMERA;
  if (game.state === 'title') {
    const a = Math.sin(game.real * 0.25) * 0.22, wide = camera.aspect > 1;
    hero.yaw = Math.PI; heroRoot.position.set(0, Math.abs(Math.sin(game.real * 2.4)) * 0.06, -10); heroRoot.rotation.set(0, Math.PI + Math.sin(game.real * 0.9) * 0.18, Math.sin(game.real * 1.2) * 0.03);
    const flick = Math.max(0, Math.sin(game.real * 1.4)) ** 12, hand = Math.sin(game.real * 0.7) > 0 ? 1 : -1;
    heroPose.a.set(0, 0, flick * hand, Math.sin(game.real * 1.2) * 0.015); heroPose.b.set(Math.sin(game.real * 0.8) * 0.16 - flick * hand * 0.25, 0, 1.3, 0);
    camera.position.set(Math.sin(a) * 7 + (wide ? 0.6 : 0), 1.5, -10 - Math.cos(a) * (wide ? 6.6 : 8.5)); camera.lookAt(wide ? 1.9 : 0, wide ? 3.1 : 1.4, -10);
    cam.pos.copy(camera.position); cam.look.set(1.9, 2.2, -10); return;
  }
  if (cut.on) { cutsceneCamera(rdt); return; }
  cam.kick = damp(cam.kick, 0, game.slow > 0 ? 1.2 : 4, rdt); cam.dist = damp(cam.dist, giant.on ? 1.45 : wave.duel ? 1.18 : 1, 4, rdt);
  const s = Math.sin(cam.yaw), c = Math.cos(cam.yaw), tall = clamp((1.25 - camera.aspect) / 0.75, 0, 1), dist = C.distance * (1 + tall * 0.42) * cam.dist * (1 - cam.kick * 0.32), h = C.height * (1 + tall * 0.42) * cam.dist * (1 - cam.kick * 0.42);
  _v.set(hero.x - s * dist, h, hero.z - c * dist); cam.pos.lerp(_v, 1 - Math.exp(-11 * rdt));
  _v.set(hero.x + s * C.lookAhead, 1.6 * hero.scale, hero.z + c * C.lookAhead); cam.look.lerp(_v, 1 - Math.exp(-14 * rdt));
  game.trauma = Math.max(0, game.trauma - rdt * 1.7);
  const k = game.trauma * game.trauma * 0.9, t = game.real * 38;
  camera.position.set(cam.pos.x + Math.sin(t) * k, cam.pos.y + Math.sin(t * 1.31 + 2) * k, cam.pos.z + Math.sin(t * 0.87 + 4) * k);
  camera.lookAt(cam.look); camera.rotateZ(Math.sin(t * 0.7) * k * 0.05);
  const fov = C.fov + tall * 15 + cam.kick * 16 + Math.min(1, Math.hypot(hero.vx, hero.vz) / 30) * 5;
  if (Math.abs(fov - camera.fov) > 0.05) { camera.fov = fov; camera.updateProjectionMatrix(); }
}
const mood = { dark: 0, disco: 0, surge: 0, slip: 0 };
function updateMood(rdt) {
  grove.grown = damp(grove.grown, groveTarget(), 0.7, rdt); grove.uniforms.grown.value = grove.grown; grove.uniforms.wind.value += rdt * 1.1 * CONFIG.GROVE.wind;
  const on = chaos.on, live = game.state === 'play';
  for (const [k, v] of [['dark', on.blackout], ['disco', on.disco], ['surge', on.surge], ['slip', on.slippery]]) mood[k] = damp(mood[k], live && v ? 1 : 0, 5, rdt);
  const calmFinale = cut.shot === 'stand' || cut.shot === 'sign' || cut.shot === 'ask' || cut.shot === 'buy' || cut.shot === 'sealed';
  if (cut.on && cut.kind === 'finale') { mood.dark = damp(mood.dark, calmFinale ? 0.3 : 0.72, 6, rdt); mood.surge = damp(mood.surge, cut.shot === 'menace' ? 0.7 : 0, 5, rdt); }
  else if (cut.on && !cut.boss) { mood.dark = 0.8; mood.surge = cut.kind === 'giant' ? 0.55 : cut.kind === 'ally' ? 0.12 : cut.kind === 'outbid' ? 0.9 : 0; }
  else if (cut.on) { const calm = ['hero', 'reply', 'deal'].includes(cut.shot); mood.dark = calm ? 0.4 : cut.shot === 'stand' ? 0.55 : 0.8; mood.surge = calm ? 0.2 : cut.shot === 'stand' ? 0.6 : 0.9; }
  const star = cut.on && cut.kind === 'finale' ? (calmFinale || cut.shot === 'grin' ? hero : ['boots', 'walk', 'face', 'title', 'aim'].includes(cut.shot) ? tiger : ['sky', 'land', 'brag'].includes(cut.shot) ? ally : sahur) : cut.boss && cut.on && !['hero', 'reply', 'deal'].includes(cut.shot) ? cut.boss : cut.on && cut.kind === 'ally' && cut.shot !== 'call' ? ally : hero; // who gets the spotlight
  const d = 1 - mood.dark * 0.93, t = game.real;
  scene.background.copy(SKY.night).lerp(SKY.surge, mood.surge * (0.6 + Math.sin(t * 8) * 0.3)).lerp(SKY.dark, mood.dark);
  if (mood.disco > 0.02) scene.background.lerp(_c.setHSL(t * 0.35 % 1, 0.8, 0.22), mood.disco);
  scene.fog.color.copy(scene.background); scene.fog.near = 34 - mood.dark * 18; scene.fog.far = 105 - mood.dark * 55;
  hemi.intensity = 1.5 * d; sun.intensity = 2.5 * d; treeLight.intensity = 60 * (1 - mood.dark * 0.6) * (1 + Math.sin(t * 3) * 0.15);
  hemi.color.set(0xa9c4ff); sun.color.set(0xffd9a0);
  if (mood.disco > 0.02) { hemi.color.lerp(_c.setHSL(t * 0.6 % 1, 1, 0.6), mood.disco); sun.color.lerp(_c.setHSL((t * 0.6 + 0.4) % 1, 1, 0.6), mood.disco); }
  if (mood.surge > 0.02) sun.color.lerp(_c.set(0xff5a4a), mood.surge * 0.7);
  spot.intensity = mood.dark * 75; spot.position.set(star.x * (cut.on && cut.boss ? 0.8 : 1), 19, star.z * (cut.on && cut.boss ? 0.8 : 1) - 1); spot.target.position.set(star.x, 0, star.z); spot.angle = 0.52;
  groundMaterial.color.setRGB(0.5 - mood.slip * 0.25, 0.54 - mood.slip * 0.08, 0.68); groundMaterial.roughness = 0.9 - mood.slip * 0.78;
  windowMaterial.color.setScalar((0.85 + Math.sin(t * 1.7) * 0.12) * (1 - mood.dark * 0.85));
  const fast = chaos.active.length ? 9 : 2.6;
  for (let i = 0; i < bulbs.length; i++) bulbMesh.setColorAt(i, _c.setHSL([0.0, 0.12, 0.36, 0.56, 0.86][i % 5], 1, (0.5 + Math.sin(t * fast + i * 1.3) * 0.26) * (1 - mood.dark * 0.8)));
  bulbMesh.instanceColor.needsUpdate = true;
  snowMaterial.uniforms.t.value = t * (on.gravity ? 0.25 : 1); snowMaterial.uniforms.center.value.set(cam.look.x, 0, cam.look.z);
  // Fade the tree when it stands between the camera and the hero.
  const dx = hero.x - camera.position.x, dz = hero.z - camera.position.z, l2 = dx * dx + dz * dz || 1, u = clamp(-(camera.position.x * dx + camera.position.z * dz) / l2, 0, 1);
  const close = cut.on && !cut.boss && Math.hypot(camera.position.x, camera.position.z) < CONFIG.ARENA.treeRadius + 2; // a scene camera swinging past the tree
  const blocked = close || live && !(cut.on && cut.boss) && u > 0 && u < 0.97 && Math.hypot(camera.position.x + dx * u, camera.position.z + dz * u) < CONFIG.ARENA.treeRadius;
  tree.opacity = damp(tree.opacity, blocked ? 0.28 : 1, 9, rdt);
  for (const m of treeMaterials) m.opacity = tree.opacity;
  ornamentMesh.material.transparent = tree.opacity < 0.98; ornamentMesh.material.opacity = Math.max(0.45, tree.opacity);
  const q = tree.sqz * 0.06, sway = Math.sin(t * 1.3) * 0.012;
  treeRoot.scale.set(1 + q, 1 - q, 1 + q); tree.yaw += angleDelta(tree.yaw, live || cut.on ? Math.atan2(hero.x, hero.z) : Math.PI) * (1 - Math.exp(-2.5 * rdt)); // the grin follows you
  treeRoot.rotation.set(Math.sin(t * 41) * tree.shake * 0.05, tree.yaw, sway + Math.sin(t * 47) * tree.shake * 0.05);
  if (ui.flash > 0) { ui.flash = Math.max(0, ui.flash - rdt * 2.6); $('flash').style.opacity = ui.flash; }
  flexTime.value = t;
  treePose.a.set(0, 0, tree.sqz, Math.sin(t * 1.1) * 0.012 + Math.sin(t * 31) * tree.shake * 0.02); treePose.b.set(0, Math.sin(t * 0.8 + 1) * 0.01 + tree.sqz * 0.03, 1, 0);
  starSprite.position.x = treePose.a.w * CONFIG.MODELS.tree.height; starSprite.scale.setScalar(5 + Math.sin(t * 4) * 0.8); starSprite.material.opacity = 0.75 * tree.opacity;
}
const counts = { elf: 0, snowman: 0, reindeer: 0, santa: 0, naqli: 0, marco: 0, sahur: 0, gift: 0 };
const place = (x, y, z, rx, ry, rz, sx, sy, sz) => _m.compose(_v.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(sx, sy, sz));
function drawEntities() {
  let blobs = 0; for (const k in counts) counts[k] = 0;
  const dance = chaos.on.disco ? Math.sin(game.time * 9) : 0;
  for (const e of enemies) {
    if (!e.active) continue;
    if (cut.on && !cut.boss && e !== cut.foe && Math.hypot(e.x - camera.position.x, e.z - camera.position.z) < e.def.radius + 2.6) continue; // the scene camera would fly through them
    if (e.ghost) continue;
    const p = e.phase, sin = Math.sin(p), z = e.size; let rx = 0, rz = 0, ry = e.yaw, y = e.y, sx = 1, sy = 1, ox = 0, act = 0, twist = 0;
    if (e.type === 'elf') { rz = sin * 0.07; y += Math.abs(Math.cos(p)) * 0.13 * e.run; rx = 0.08 + e.lunge * 0.25; act = Math.max(e.lunge, e.run * (0.32 + 0.22 * Math.sin(p * 0.5 + e.uid))); }
    else if (e.type === 'snowman') { const melt = e.hp / e.maxHp; sy = 0.5 + 0.5 * melt; sx = 1.32 - 0.32 * melt; rz = sin * 0.04; rx = e.lunge * 0.15; act = e.lunge; }
    else if (e.type === 'reindeer') { const wind = e.state === 1; rz = Math.sin(p * 1.4) * (e.state === 2 ? 0.16 : 0.05); act = e.state === 2 ? 1 : 0; rx = wind ? -0.2 + Math.sin(game.time * 50) * 0.05 : e.state === 2 ? Math.sin(p * 2) * 0.12 : e.state === 3 ? 0.12 : 0; y += e.state === 2 ? Math.abs(sin) * 0.55 : Math.abs(sin) * 0.06; }
    else if (e.type === 'santa') { rz = sin * 0.05; y += Math.abs(Math.cos(p)) * 0.16 * e.run; rx = e.lunge * 0.12; act = e.lunge; twist = e.lunge * 0.55; if (Math.sin(game.time * 23 + 5 * Math.sin(game.time * 3.1)) > 0.93) { ox = rand(-0.6, 0.6); sy = rand(0.92, 1.12); ry += rand(-0.3, 0.3); } }
    else if (e.type === 'naqli') {
      const charge = e.state === 3 ? 1 : 0; y += Math.abs(Math.cos(p)) * 0.12 * e.run + (charge ? Math.max(0, 1.25 - e.timer) * 1.2 : 0); rx = e.state === 2 ? 0.3 : 0; act = (charge ? 1 : e.lunge) * e.hand; twist = -act * 0.32;
      if (Math.sin(game.time * 19 + 4 * Math.sin(game.time * 2.3)) > 0.965) ox = rand(-0.35, 0.35); // the copy is not quite stable
    }
    else { const f = clamp(1 - e.timer / 3, 0, 1); sx = sy = 1 + Math.sin(game.time * (10 + f * 34)) * 0.12 * (0.4 + f); ry = game.time * 2 + e.uid; }
    if (dance && e.type !== 'gift') { twist = dance * 0.7; act = e.type === 'reindeer' ? act : 0.5 + dance * 0.5; y += Math.abs(dance) * 0.4; }
    if (e.freeze > 0) { rx = rz = 0; }
    place(e.x + ox, y, e.z, rx, ry, rz, sx * z, sy * z * (1 - e.flash * 0.13), sx * z);
    const i = counts[e.type]++, f = 1 + e.flash * 3;
    if (e.freeze > 0) _c.setRGB(0.35 * f, 0.9 * f, 2.2 * f); else if (e.type === 'gift') { const g = Math.sin(game.time * 20 + e.uid) > 0; _c.setRGB(g ? 2 : 0.5, 0.3, 1.8); } else if (e.type === 'santa' && ox) _c.setRGB(0.5, 2, 2.6); else _c.setRGB(f, f, f);
    for (const part of enemyMeshes[e.type] || []) { part.mesh.setMatrixAt(i, _m2.multiplyMatrices(_m, part.matrix)); part.mesh.setColorAt(i, _c); part.poses[0].setXYZW(i, p, e.run, act, e.lag); part.poses[1].setXYZW(i, twist, e.bow + e.lunge * (e.type === 'naqli' ? 0.12 : 0.45), e.freeze > 0 ? 0 : 1, 0); }
    if (e.type !== 'gift') tread(e, e.x, e.z, e.y, e.type === 'snowman' ? 0.75 : Math.max(0.2, e.def.radius * 0.24), e.type === 'snowman' ? 0.4 : e.def.radius * 0.9 + 0.25, e.type === 'snowman');
    const b = e.def.radius * 1.15 / (1 + e.y * 0.12); blobMesh.setMatrixAt(blobs++, _m.makeScale(b, 1, b).setPosition(e.x, 0.05, e.z));
  }
  drawHusk();
  for (const f of [sahur, tiger]) if (f.film || f === tiger) if (f.on) { tread(f, f.x, f.z, f.y || 0, f.height * 0.06, f.height * 0.25); blobMesh.setMatrixAt(blobs++, _m.makeScale(f.height * 0.2, 1, f.height * 0.2).setPosition(f.x, 0.05, f.z)); }
  for (const type in enemyMeshes) for (const part of enemyMeshes[type]) { flushPool(part.mesh, counts[type]); part.poses[0].needsUpdate = part.poses[1].needsUpdate = true; }
  for (const g of guards) if (g.active) blobMesh.setMatrixAt(blobs++, _m.makeScale(0.8, 1, 0.8).setPosition(g.x, 0.05, g.z));
  const lying = Math.max(0, -heroRoot.rotation.x), shade = (x, z, y, r) => { r /= 1 + y * 0.12; blobMesh.setMatrixAt(blobs++, _m.makeScale(r, 1, r).setPosition(x, 0.05, z)); };
  shade(hero.x - Math.sin(hero.yaw) * lying, hero.z - Math.cos(hero.yaw) * lying, hero.y, (1 + lying * 0.4) * hero.scale);
  tread(hero, hero.x, hero.z, hero.y, 0.24 * hero.scale, 0.85 * hero.scale);
  if (allyRoot.visible) { shade(ally.x, ally.z, ally.y, CONFIG.ALLY.height * 0.27); tread(ally, ally.x, ally.z, ally.y, 0.3, 1); }
  flushPool(blobMesh, blobs); updateTerrain();

  let n = 0, m = 0;
  for (const s of shots) {
    if (s.life <= 0) continue;
    const yaw = Math.atan2(s.vx, s.vz);
    if (s.kind) { place(s.x, s.y, s.z, s.spin, yaw, s.spin * 0.6, s.size, s.size, s.size); giftMesh.setMatrixAt(m, _m); giftMesh.setColorAt(m++, _c.set(s.kind === 2 ? 0xff9ad0 : s.spin % 2 < 1 ? 0xe02a3c : 0x2a8cff)); }
    else { place(s.x, s.y, s.z, Math.sin(s.spin) * 0.5, yaw, s.spin * 0.7, s.size, s.size, s.size); cashMesh.setMatrixAt(n++, _m); }
  }
  if (storm.on && storm.t > 0) for (let i = 0; i < 54 && n < shots.length; i++) {
    const out = Math.max(0, storm.out), a = i * 2.4 + storm.t * (5 + i % 3), up = (i * 0.37 + storm.t * 0.9) % 1 * 6, r = (1.7 + up * 0.3) * Math.min(1, storm.t / 0.3) + out * (9 + i % 5 * 3), x = storm.x + Math.sin(a) * r, y = Math.max(0.1, up + out * 6 - out * out * 8), z = storm.z + Math.cos(a) * r;
    const lens = Math.hypot(x - camera.position.x, y - camera.position.y, z - camera.position.z), k = 0.8 * (1 - out / 1.5) * clamp((lens - 2.4) / 1.6, 0, 1); // never in front of the lens
    place(x, y, z, storm.t * 5 + i, a, i + storm.t * 3, k, k, k); cashMesh.setMatrixAt(n++, _m);
  }
  for (const c of crates) if (c.life > 0 && m < shots.length) { const k = 1 - c.life / CRATE_AIR; place(c.fx + (c.tx - c.fx) * k, c.high ? 26 * (1 - k * k) + 0.6 : 4.5 * (1 - k) + Math.sin(k * Math.PI) * 5 + 0.6, c.fz + (c.tz - c.fz) * k, c.spin, c.spin * 0.7, 0, 3.2, 3.2, 3.2); giftMesh.setMatrixAt(m, _m); giftMesh.setColorAt(m++, _c.set(!c.high ? 0x8d4fc4 : Math.sin(c.spin * 5) > 0 ? 0xd42bd0 : 0x35e0ff)); }
  flushPool(cashMesh, n); flushPool(giftMesh, m);
  n = 0; for (const f of fakes) if (f.life > 0) { place(f.x, f.y, f.z, Math.sin(f.spin) * 0.5, Math.atan2(f.vx, f.vz), f.spin * 0.8, 1, 1, 1); fakeMesh.setMatrixAt(n++, _m); } flushPool(fakeMesh, n);
  n = 0; for (const c of coins) if (c.life > 0 && (c.life > 3 || c.life * 6 % 1 > 0.4)) { place(c.x, c.y, c.z, 0, game.time * 5 + c.x, 0, 1, 1, 1); coinMesh.setMatrixAt(n++, _m); } flushPool(coinMesh, n);
  n = 0; for (const p of particles) if (p.life > 0) { const k = p.size * p.life / p.max; place(p.x, p.y, p.z, p.life * 9, p.life * 7, 0, k, k, k); particleMesh.setMatrixAt(n, _m); particleMesh.setColorAt(n++, _c.setRGB(p.r, p.gr, p.b)); } flushPool(particleMesh, n);
  n = 0; for (const p of puddles) if (p.life > 0) { const k = p.r * Math.min(1, p.life, (9 - p.life) * 4 + 0.1); puddleMesh.setMatrixAt(n, _m.makeScale(k, 1, k * 0.85).setPosition(p.x, 0.07 + n * 0.0015, p.z)); n++; } flushPool(puddleMesh, n);
  n = 0; for (const b of bolts) if (b.life > 0) { const l = b.a.distanceTo(b.b), w = b.life * 5; _m2.lookAt(b.b, b.a, _v2.set(0, 1, 0)); _q.setFromRotationMatrix(_m2); boltMesh.setMatrixAt(n++, _m.compose(_v.copy(b.a).add(b.b).multiplyScalar(0.5), _q, _s.set(w, w, l))); } flushPool(boltMesh, n);
}

/* ============================================================ UI */
const ui = { hurt: 0, flash: 0, tick: 0, cache: new Map(), best: 0, w: 1, h: 1 };
const setText = (id, text) => { if (ui.cache.get(id) !== text) { ui.cache.set(id, text); $(id).textContent = text; } };
const setFill = (el, k) => { el.style.transform = `scaleX(${clamp(k, 0, 1).toFixed(3)})`; };
function announce(title, text) {
  const b = $('banner'); b.children[0].textContent = title; b.children[1].textContent = text;
  b.classList.remove('slam'); void b.offsetWidth; b.classList.add('slam');
}
const fills = {};
function bindFills() { for (const [k, sel] of Object.entries({ hp: '#hpBar > i', chaos: '#chaosTag > i', boss: '#bossBox .bar > i', dash: '#dashSlot > i', ult: '#ultSlot > i', buy: '#buySlot > i', giant: '#giantSlot > i', ally: '#allySlot > i' })) fills[k] = document.querySelector(sel); }
function updateHud(rdt) {
  $('hurt').style.opacity = ui.hurt = Math.max(0, ui.hurt - rdt * 1.6);
  if (game.slow <= 0) $('bars').classList.remove('on');
  ui.tick -= rdt; if (ui.tick > 0) return; ui.tick = 0.08;
  const hp = wave.duel ? hero.hp : tree.hp, maxHp = wave.duel ? CONFIG.DUEL.heroHp : tree.maxHp;
  setText('hpLabel', wave.duel ? 'Sheru HP' : 'Tree HP'); $('treeBox').classList.toggle('duel', wave.duel); setText('hpText', Math.ceil(hp) + ' / ' + maxHp); setFill(fills.hp, hp / maxHp); $('hpBar').classList.toggle('low', hp < maxHp * 0.3);
  const buffs = Math.min(stats.hung, CONFIG.ORNAMENT.max);
  setText('ornLine', wave.duel ? 'The tree is safe. Coins heal you.' : `${stats.hung} ornaments: +${Math.ceil(buffs / 2) * CONFIG.ORNAMENT.hp * 2} HP, +${Math.round(Math.floor(buffs / 2) * CONFIG.ORNAMENT.fire * 200)}% throw speed`);
  const left = wave.queue.length + aliveCount;
  setText('wave', wave.phase === 'shop' ? 'Shopping Break' : wave.boss || wave.rising > 0 || wave.ending > 0 ? 'Boss fight' : left ? `Wave ${wave.n} · ${left} left` : `Wave ${wave.n} cleared`);
  setText('score', game.score.toLocaleString('en')); setText('coins', game.coins + ' coins'); const mult = scoreMult(); setText('mult', mult > 1 ? '×' + mult : '');
  $('chaosTag').hidden = !chaos.active.length;
  if (chaos.active.length) { const label = chaos.active.map(id => CHAOS_EVENTS[id].name).join(' + '); if (ui.cache.get('chaos') !== label) { ui.cache.set('chaos', label); $('chaosTag').children[0].textContent = label; } setFill(fills.chaos, chaos.left / CONFIG.CHAOS.duration); }
  $('bossBox').hidden = !wave.boss?.active; if (wave.boss?.active) setText('bossName', BOSS_CARDS[wave.boss.type].name); if (wave.boss?.active) setFill(fills.boss, wave.boss.hp / wave.boss.maxHp);
  if (wave.phase === 'shop') { const h = $('shop').children[0], t = wave.chosen ? 'Nice purchase' : `Pick one: ${Math.ceil(wave.shop)}`; if (h.textContent !== t) h.textContent = t; }
  setFill(fills.dash, 1 - hero.dashCd / (CONFIG.HERO.dashCooldown * ease('dashCooldown'))); setFill(fills.ult, hero.ult / 100); $('ultSlot').classList.toggle('ready', hero.ult >= 100); setText('ultText', hero.ult >= 100 ? 'Ready. Make an entrance' : `Charging ${Math.floor(hero.ult)}%`);
  const giantFill = giant.on ? giant.left / CONFIG.GIANT.duration : giant.charge / 100, rested = 1 - ally.cd / CONFIG.ALLY.cooldown, giantReady = !giant.on && giant.charge >= 100, allyReady = ally.cd <= 0;
  setFill(fills.giant, giantFill); $('giantSlot').classList.toggle('ready', giantReady); $('giantSlot').classList.toggle('live', giant.on); setText('giantText', giant.on ? `×${CONFIG.GIANT.damage} damage, ${Math.ceil(giant.left)}s` : giantReady ? 'Ready. Get big' : `Charging ${Math.floor(giant.charge)}%`);
  setFill(fills.ally, rested); $('allySlot').classList.toggle('ready', allyReady); setText('allyText', allyReady ? 'Ready. Call him' : `Resting ${Math.ceil(ally.cd)}s`);
  if (input.touch) {
    for (const [id, fill, ready] of [['tGiant', giantFill, giantReady], ['tAlly', rested, allyReady]]) { $(id).classList.toggle('ready', ready); $(id).style.setProperty('--fill', Math.floor(fill * 100) + '%'); }
    $('tDash').classList.toggle('wait', hero.dashCd > 0); $('tUlt').classList.toggle('ready', hero.ult >= 100); $('tUlt').style.setProperty('--fill', Math.floor(hero.ult) + '%');
    $('tBuy').classList.toggle('ready', !weapon.item && game.coins >= orderCost()); $('buySlot').classList.toggle('armed', Boolean(weapon.item));
  }
  const w = weapon.item; $('buySlot').classList.toggle('ready', !w && game.coins >= orderCost());
  setText('buyName', w ? w.emoji + ' ' + w.label : 'Buy Order'); setText('buyInfo', w ? `${w.behavior.replace('_', ' ')}, ${w.damage} dmg, ${w === weapon.duel ? 'boss fight' : Math.ceil(weapon.left) + 's'}` : game.coins >= orderCost() ? 'Type a weapon' : `Needs ${orderCost()} coins`); setFill(fills.buy, w === weapon.duel && w ? 1 : w ? weapon.left / CONFIG.BUY.duration : game.coins / orderCost());
}
// Corner brackets around the enemy Sheru will hit next, plus a crosshair for mouse-look, where the real cursor is hidden.
const marker = { uid: 0, at: 0 };
function drawTargetMarker(g, W, H) {
  const e = aimTarget(), screen = (x, y, z) => { _v.set(x, y, z).project(camera); return _v.z < 1; };
  if (e && wave.phase === 'fight') {
    if (marker.uid !== e.uid) { marker.uid = e.uid; marker.at = game.real; }
    const tall = heightOf(e.type) * e.size;
    if (screen(e.x, e.y + tall * 0.5, e.z)) {
      const x = (_v.x + 1) / 2 * W, y = (1 - _v.y) / 2 * H; screen(e.x, e.y + tall, e.z);
      const half = clamp(Math.abs((1 - _v.y) / 2 * H - y) * (e.def.boss ? 0.95 : 1.15), 16, H * 0.24), snap = 1 + Math.max(0, 0.16 - (game.real - marker.at)) * 5, r = half * snap, c = Math.max(7, r * 0.42);
      g.beginPath(); for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { g.moveTo(x + sx * r, y + sy * (r - c)); g.lineTo(x + sx * r, y + sy * r); g.lineTo(x + sx * (r - c), y + sy * r); }
      g.lineCap = 'round'; g.globalAlpha = 0.95; g.lineWidth = 7; g.strokeStyle = '#140f2e'; g.stroke(); g.lineWidth = 3.5; g.strokeStyle = '#ff2d55'; g.stroke();
    }
  }
  if (input.locked && screen(hero.x + hero.aimX * 11, 1.2, hero.z + hero.aimZ * 11)) {
    const x = (_v.x + 1) / 2 * W, y = (1 - _v.y) / 2 * H;
    g.globalAlpha = 1; g.beginPath(); g.arc(x, y, 17, 0, TAU); for (const [sx, sy] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) { g.moveTo(x + sx * 12, y + sy * 12); g.lineTo(x + sx * 27, y + sy * 27); }
    g.lineWidth = 8; g.strokeStyle = '#140f2e'; g.stroke(); g.lineWidth = 4; g.strokeStyle = '#ff2d55'; g.stroke(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, 3.5, 0, TAU); g.fill();
  }
  g.globalAlpha = 1;
}
function drawOverlay(rdt) {
  const g = ctx2d, W = ui.w, H = ui.h; g.clearRect(0, 0, W, H);
  if (game.state !== 'play' || cut.on) return;
  g.textAlign = 'center'; g.lineJoin = 'round'; g.strokeStyle = '#140f2e'; g.lineWidth = 5;
  for (const p of popups) {
    if (p.life <= 0) continue; p.life -= rdt; p.y += rdt * 2.4;
    _v.set(p.x, p.y, p.z).project(camera); if (_v.z > 1) continue;
    const pop = p.life > 0.7 ? 1 + (p.life - 0.7) * 4 : 1; g.globalAlpha = Math.min(1, p.life * 3.5); g.font = `${Math.round(p.size * pop)}px Bungee, "Arial Black", sans-serif`; g.fillStyle = p.color;
    const x = (_v.x + 1) / 2 * W, y = (1 - _v.y) / 2 * H; g.strokeText(p.text, x, y); g.fillText(p.text, x, y);
  }
  drawTargetMarker(g, W, H);
  // Radar: up is always where the camera looks.
  const R = input.touch ? 36 : Math.min(62, W * 0.09), cx = input.touch ? R + 18 : W - R - 20, cy = input.touch ? (W < H ? 160 : 98) + R : H - R - 20, s = Math.sin(cam.yaw), c = Math.cos(cam.yaw), k = R / 38;
  g.globalAlpha = 0.72; g.fillStyle = '#140f2e'; g.beginPath(); g.arc(cx, cy, R, 0, TAU); g.fill(); g.globalAlpha = 1; g.lineWidth = 2; g.strokeStyle = '#fff8ec'; g.stroke();
  const dot = (x, z, r, color) => { const dx = -c * x + s * z, dy = s * x + c * z; g.fillStyle = color; g.beginPath(); g.arc(cx + clamp(dx * k, -R + 3, R - 3), cy - clamp(dy * k, -R + 3, R - 3), r, 0, TAU); g.fill(); };
  dot(0, 0, 6, tree.shake > 0.1 ? '#fff' : '#54d67a');
  for (const e of enemies) if (e.active && !e.ghost) dot(e.x, e.z, e.def.boss ? 6 : 2.6, e.type === 'gift' ? '#ff7ae8' : '#ff5a6a');
  dot(hero.x, hero.z, 4.5, '#ffc93c');
}
function setPaused(on) {
  if (game.state !== 'play' || game.dying > 0) return;
  game.paused = on; holdAudio(on); $('paused').hidden = !on; input.keys.clear(); clock.last = performance.now();
  if (on && input.locked) document.exitPointerLock(); if (!on) document.activeElement.blur();
}
const FUNNY = /goat|duck|slipper|sock|grand|haunted|tax|divorce|fart|banana|uncle|aunt|ex\b|mother|cousin|used|angry|tiny|illegal|emotional|samosa|refund/i;
function verdict() {
  if (stats.won) return `Undisputed owner of the North Pole. Sheru Bhai closed ${stats.kills} deals, hung ${stats.hung} ornament${stats.hung === 1 ? '' : 's'}${stats.orders.length ? ` and placed ${stats.orders.length} buy order${stats.orders.length === 1 ? '' : 's'}` : ''}. The new OG Santa ships on Monday, sealed.`;
  const best = [...stats.orders].sort((a, b) => funny(b) - funny(a))[0], worst = Object.entries(stats.hurt).sort((a, b) => b[1] - a[1]).find(([id]) => id !== 'none');
  const rank = wave.n >= 15 ? 'North Pole billionaire' : wave.n >= 10 ? 'Certified arctic tycoon' : wave.n >= 5 ? 'Regional snow manager' : wave.n >= 3 ? 'Part-time landlord' : 'Unpaid intern';
  return `${rank}. Sheru Bhai hung ${stats.hung} ornament${stats.hung === 1 ? '' : 's'}${best ? `, spent company money on "${best.text}"` : ', never placed a single buy order'}, and ${stats.lostTo ? `was outbid by ${BOSS_CARDS[stats.lostTo].name}` : worst ? `lost the most to "${CHAOS_EVENTS[worst[0]].name}"` : 'has only himself to blame'}.`;
}
const funny = o => (o.typed ? 30 : 0) + (FUNNY.test(o.text) ? 25 : 0) + o.text.length;
function gameOver() {
  game.state = 'over'; endChaos();
  if (input.locked) document.exitPointerLock();
  const record = game.score > ui.best;
  if (record) { ui.best = game.score; try { localStorage.setItem('sheru-best', String(ui.best)); } catch { /* storage blocked: the best score just lasts for this visit */ } }
  $('finalScore').textContent = game.score.toLocaleString('en'); $('finalBest').textContent = record ? `Your highest score so far. You reached wave ${wave.n}` : `Best: ${ui.best.toLocaleString('en')}. You reached wave ${wave.n}`;
  $('over').classList.toggle('won', stats.won); $('rule').hidden = !stats.won; $('bars').classList.remove('on'); $('caption').textContent = '';
  $('overTitle').textContent = stats.won ? 'Sold!' : stats.lostTo ? 'Outbid' : 'Bankrupt'; $('lostLine').textContent = stats.won ? 'Sheru Bhai won. The North Pole is his.' : stats.lostTo ? BOSS_CARDS[stats.lostTo].name + ' won. Sheru Bhai lost.' : 'The tree is gone. Sheru Bhai lost.';
  $('verdict').textContent = verdict(); $('hud').hidden = true; $('touch').hidden = true; $('buy').hidden = true; $('over').hidden = false; $('over').focus(); // not the button: Space is also dash, and would restart at once
}
function startGame() {
  initAudio(); for (const name in audio.clips) stopClip(name, 0.1);
  endCutscene(false); clearFinale();
  Object.assign(game, { state: 'play', paused: false, time: 0, slow: 0, hitstop: 0, trauma: 0, score: 0, coins: CONFIG.BUY.startCoins, dying: 0 });
  Object.assign(hero, { x: 0, y: 0, z: -11, vx: 0, vy: 0, vz: 0, yaw: Math.PI, scale: 1, aimX: 0, aimZ: 1, fire: 0, punch: 0, dash: 0, dashCd: 0, stun: 0, safe: 0, spin: 0, ult: CONFIG.ULT.startCharge });
  Object.assign(tree, { hp: CONFIG.TREE.hp, maxHp: CONFIG.TREE.hp, shake: 0, sqz: 0 });
  Object.assign(mods, { damage: 1, shots: 1, magnet: 1, fire: 1, speed: 1, guards: 0 });
  Object.assign(stats, { kills: 0, hurt: {}, orders: [], hung: 0, lostTo: null, won: false });
  for (const e of enemies) e.active = false; aliveCount = 0;
  for (const list of [shots, fakes, coins, particles, puddles, bolts, popups]) for (const o of list) o.life = 0;
  clearSpecials(); terrain.fresh = true;
  for (const r of rings) { r.life = 0; r.mesh.visible = false; }
  for (const g of guards) { g.active = false; g.x = g.z = 0; g.root.visible = false; }
  ornaments.length = 0; freeSpots = shuffle(Array.from({ length: CONFIG.ORNAMENT.max }, (_, i) => i));
  weapon.item = weapon.duel = null; weapon.saved.length = 0; wave.duel = false; for (const z of zones) { z.life = 0; z.edge.visible = z.fill.visible = false; } clearBossAttacks();
  Object.assign(giant, { on: false, left: 0, charge: CONFIG.GIANT.startCharge }); ally.cd = CONFIG.ALLY.firstWait; hideAlly();
  endChaos(); chaos.last = []; chaos.deck = []; chaos.timer = CONFIG.CHAOS.firstDelay; cam.yaw = 0; cam.kick = 0; input.lastMouse = -99; input.keys.clear(); ui.hurt = 0; buyTicket++;
  for (const id of ['title', 'over', 'paused', 'buy']) $(id).hidden = true;
  $('hud').hidden = false; $('touch').hidden = !input.touch; document.activeElement.blur(); clock.last = performance.now();
  startWave(1); grove.grown = groveTarget(); announce('Buy the North Pole', 'Protect the tree from the slop');
}

/* ---- Main loop ---- */
const clock = { last: performance.now(), slowFrames: 0, frames: 0, ratio: 1, calm: 0, patience: 3, raised: false, warm: false };
function resize() {
  ui.w = innerWidth; ui.h = innerHeight; const sharp = Math.min(devicePixelRatio, CONFIG.FX.maxPixelRatio), ratio = sharp * clock.ratio;
  overlay.width = Math.round(ui.w * sharp); overlay.height = Math.round(ui.h * sharp); ctx2d.setTransform(sharp, 0, 0, sharp, 0, 0);
  renderer.setPixelRatio(ratio); renderer.setSize(ui.w, ui.h, false); camera.aspect = ui.w / ui.h; camera.updateProjectionMatrix(); if (snowMaterial) snowMaterial.uniforms.px.value = ratio;
}
function adaptQuality(ms) { // drop resolution a step when a machine cannot hold about 50fps, and take it back once it can
  if (game.state !== 'play' || ms > 200) return;
  clock.frames++; if (ms > 21) clock.slowFrames++;
  if (clock.frames < 150) return;
  if (clock.slowFrames > 90 && clock.ratio > 0.5) { // sharpened too early? Then wait twice as long before the next try
    if (clock.raised) clock.patience = Math.min(24, clock.patience * 2);
    clock.raised = false; clock.calm = 0; clock.ratio = Math.max(0.5, clock.ratio - 0.17); resize();
  } else if (clock.slowFrames > 15) clock.calm = 0;
  else if (clock.ratio < 1 && ++clock.calm >= clock.patience) { clock.calm = 0; clock.raised = true; clock.ratio = Math.min(1, clock.ratio + 0.17); resize(); }
  clock.frames = clock.slowFrames = 0;
}
// Draws everything once, hidden things too, so nothing has to be prepared in the middle of a fight.
function warmUp() {
  clock.warm = false; if (game.state === 'title') dressSpecials(BANK[0]);
  const hidden = []; scene.traverse(o => { if (!o.visible) { hidden.push(o); o.visible = true; } });
  renderer.render(scene, camera); for (const o of hidden) o.visible = false;
}
function frame(now) {
  requestAnimationFrame(frame);
  const ms = now - clock.last, rdt = clamp(ms / 1000, 0, 0.05); clock.last = now;
  adaptQuality(ms); game.real += rdt;
  if (cut.on && !game.paused) { updateCutscene(rdt); updateEffects(rdt); }
  else if (game.state === 'play' && !game.paused) {
    let dt = rdt;
    if (game.hitstop > 0) { game.hitstop -= rdt; dt *= 0.06; } else if (game.slow > 0) { game.slow -= rdt; dt *= game.slowScale; }
    updateGame(dt); updateEffects(dt);
    if (game.dying > 0) { game.dying -= rdt; if (game.dying <= 0) gameOver(); }
  }
  if (!game.paused) { updateCamera(rdt); updateMood(rdt); updateClips(); updateMusic(); }
  drawEntities();
  if (game.state === 'play' && !cut.on) updateHud(game.paused ? 0 : rdt);
  drawOverlay(game.paused ? 0 : rdt);
  if (clock.warm) warmUp();
  renderer.render(scene, camera);
}
// The version is the ?v= on the script tag in index.html. Raise it with every release.
// Hosts like GitHub Pages let browsers reuse old files, so ask for the newest index.html and switch if this copy is behind.
const VERSION = new URL(import.meta.url).searchParams.get('v') || 'dev';
async function switchIfOutdated() {
  try {
    const page = await (await fetch('./index.html', { cache: 'no-store' })).text(), newest = page.match(/main\.js\?v=([\w.-]+)/)?.[1];
    if (newest && newest !== VERSION && game.state === 'title' && new URLSearchParams(location.search).get('v') !== newest) location.replace('?v=' + newest);
  } catch { /* offline or blocked: keep playing this copy */ }
}
function boot() {
  buildEnvironment(); buildEntities(); loadAssets(); bindFills(); bindInput(); resize();
  try { ui.best = Number(localStorage.getItem('sheru-best')) || 0; } catch { ui.best = 0; }
  if (ui.best) $('best').textContent = 'Best: ' + ui.best.toLocaleString('en');
  $('buyForm').addEventListener('submit', e => { e.preventDefault(); submitOrder($('buyText').value, true); });
  $('surprise').onclick = () => submitOrder(pick(BANK).label, false); $('buyClose').onclick = closeBuy;
  $('version').textContent = 'Version ' + VERSION;
  switchIfOutdated();
  requestAnimationFrame(frame);
}
boot();
