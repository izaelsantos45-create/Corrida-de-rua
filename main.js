import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';

// ==========================================
// 1. ESTADO SALVO (LOCALSTORAGE - 100% OFFLINE)
// ==========================================
const defaultConfig = {
  carId: 'jdm',
  city: 'tokyo',
  track: 'expressa',
  curves: 'normal',
  graphics: 'ultra',
  gameMode: 'race',
  difficulty: 'medio',
  raceDist: 4000,
  trafficOn: true,
  soundOn: true,
  infiniteSpeed: false,
  modelRotY: 0,
  paintColor: '#ff003c',
  finish: 'metalico',
  neonOn: true,
  neonColor: '#00f0ff',
  spoiler: 'gt',
  wheel: 'dourada',
  suspension: -0.05,
  wins: 0,
  money: 1500,
  upgrades: { engine: 1, turbo: 1, nitro: 1, tires: 1 },
  bestTimes: {},
};

const savedPrev = JSON.parse(
  localStorage.getItem('nfs_tuning_v7') ||
  localStorage.getItem('nfs_tuning_v6') ||
  localStorage.getItem('nfs_tuning_v5') ||
  '{}'
);
const config = Object.assign({}, defaultConfig, savedPrev);
if (!config.bestTimes || typeof config.bestTimes !== 'object') config.bestTimes = {};
if (!config.upgrades || typeof config.upgrades !== 'object') {
  config.upgrades = { engine: 1, turbo: 1, nitro: 1, tires: 1 };
} else {
  config.upgrades = Object.assign({ engine: 1, turbo: 1, nitro: 1, tires: 1 }, config.upgrades);
}
if (typeof config.money !== 'number' || !isFinite(config.money)) config.money = 1500;

const salvarConfig = () => localStorage.setItem('nfs_tuning_v7', JSON.stringify(config));

// ==========================================
// 2. DADOS DE UPGRADES, DIFICULDADES, PISTAS E CIDADES
// ==========================================
const UPGRADE_CATALOG = [
  {
    key: 'engine',
    nome: 'Motor Forjado',
    icon: '🔧',
    desc: '+6.5% velocidade máxima e torque por nível',
    costs: [0, 600, 1400, 2800, 5000],
  },
  {
    key: 'turbo',
    nome: 'Kit Bi-Turbo',
    icon: '🌀',
    desc: '+9.5% aceleração e assobio do turbo',
    costs: [0, 550, 1300, 2600, 4800],
  },
  {
    key: 'nitro',
    nome: 'Sistema Nitro Pro',
    icon: '🔥',
    desc: 'Mais potência, duração e recarga de Nitro',
    costs: [0, 500, 1200, 2400, 4500],
  },
  {
    key: 'tires',
    nome: 'Pneus Slick & Susp.',
    icon: '🛞',
    desc: 'Maior aderência em curvas e controle de Drift',
    costs: [0, 450, 1100, 2200, 4200],
  },
];

const VIP_CODE = '33554466';
const VIP_AMOUNT = 10000;

const DIFFICULTIES = {
  facil: {
    nome: 'Fácil', titulo: 'Novato', color: '#00e676', rewardMult: 1.0,
    desc: 'Rivais tranquilos, sem Nitro da IA • Tráfego leve (4 carros) • Prêmio x1.0.',
    aiSpeedMin: 52, aiSpeedMax: 60, aiAccel: 19, aiNosChance: 0.0, aiNosBoost: 0,
    aiLaneSpeed: 4.5, rubberBand: 0.08, trafficCount: 4, npcSpeedMin: 14, npcSpeedMax: 22, crashSlow: 0.62,
  },
  medio: {
    nome: 'Médio', titulo: 'Piloto', color: '#ffcc00', rewardMult: 1.4,
    desc: 'Rivais competitivos com Nitro ocasional • Tráfego moderado (6 carros) • Prêmio x1.4.',
    aiSpeedMin: 60, aiSpeedMax: 68, aiAccel: 23, aiNosChance: 0.16, aiNosBoost: 11,
    aiLaneSpeed: 6.2, rubberBand: 0.14, trafficCount: 6, npcSpeedMin: 17, npcSpeedMax: 28, crashSlow: 0.48,
  },
  dificil: {
    nome: 'Difícil', titulo: 'Pro', color: '#ff7700', rewardMult: 2.0,
    desc: 'Rivais rápidos com Nitro frequente • Tráfego intenso (8 carros) • Prêmio x2.0.',
    aiSpeedMin: 67, aiSpeedMax: 75, aiAccel: 27, aiNosChance: 0.34, aiNosBoost: 15,
    aiLaneSpeed: 8.2, rubberBand: 0.18, trafficCount: 8, npcSpeedMin: 20, npcSpeedMax: 33, crashSlow: 0.38,
  },
  insano: {
    nome: 'Insano', titulo: 'Lenda', color: '#ff1744', rewardMult: 3.0,
    desc: 'Rivais no limite com Nitro constante • Tráfego pesado (10 carros) • Prêmio x3.0!',
    aiSpeedMin: 73, aiSpeedMax: 82, aiAccel: 32, aiNosChance: 0.55, aiNosBoost: 19,
    aiLaneSpeed: 10.5, rubberBand: 0.22, trafficCount: 10, npcSpeedMin: 24, npcSpeedMax: 38, crashSlow: 0.32,
  },
};

const TRACK_TYPES = {
  expressa: { nome: '4 Faixas', width: 19, lanes: [-6.6, -2.2, 2.2, 6.6], hasCurbs: false, hasGuardrail: false, isTunnel: false, curveMult: 1.0 },
  rodovia6: { nome: '6 Faixas Pro', width: 25, lanes: [-9.8, -5.9, -2.0, 2.0, 5.9, 9.8], hasCurbs: false, hasGuardrail: true, isTunnel: false, curveMult: 0.85 },
  circuito: { nome: 'Circuito Zebras', width: 20, lanes: [-6.9, -2.3, 2.3, 6.9], hasCurbs: true, hasGuardrail: true, isTunnel: false, curveMult: 1.25 },
  tunel: { nome: 'Túnel Neon', width: 19, lanes: [-6.6, -2.2, 2.2, 6.6], hasCurbs: false, hasGuardrail: false, isTunnel: true, curveMult: 0.9 },
  avenida: { nome: '2 Faixas', width: 13, lanes: [-3.1, 3.1], hasCurbs: false, hasGuardrail: false, isTunnel: false, curveMult: 1.05 },
  serra: { nome: 'Serra Estreita', width: 14, lanes: [-3.4, 3.4], hasCurbs: true, hasGuardrail: true, isTunnel: false, curveMult: 1.45 },
};

const CITY_ORDER = ['tokyo', 'miami', 'litoral', 'sertao', 'autodromo', 'ponte', 'desert', 'alps'];

const CITIES = {
  tokyo: {
    nome: 'Tóquio Neon', sub: 'Chuva & Arranha-céus', bg: 0x05060f, fogDensity: 0.013,
    ambient: 0x263052, keyColor: 0xdbe8ff, roadColor: '#12131a', lineColor: '#d9a404',
    edgeColor: '#00d9ff', wet: true, dark: true, groundColor: 0x080a12, weather: 'rain',
    envColors: [0x00d9ff, 0xff0066, 0xffffff],
  },
  miami: {
    nome: 'Miami Sunset', sub: 'Pôr do Sol & Palmeiras', bg: 0x240b36, fogDensity: 0.010,
    ambient: 0x612f61, keyColor: 0xff9a5a, roadColor: '#1a1524', lineColor: '#ff4da6',
    edgeColor: '#00f0ff', wet: true, dark: true, groundColor: 0x1c0d29, weather: 'none',
    envColors: [0xff6a00, 0xff0099, 0x00f0ff],
  },
  litoral: {
    nome: 'Litoral Brasil', sub: 'Praia, Mar & Coqueiros', bg: 0x164a78, fogDensity: 0.008,
    ambient: 0x6ba7d6, keyColor: 0xfff0c4, roadColor: '#22262e', lineColor: '#ffd43b',
    edgeColor: '#ffffff', wet: false, dark: false, groundColor: 0xd6b882, weather: 'none',
    envColors: [0x38c6ff, 0xffe082, 0xffffff],
  },
  sertao: {
    nome: 'Sertão Brutal', sub: 'Sol Forte & Mandacarus', bg: 0x5c2c12, fogDensity: 0.009,
    ambient: 0x8f5633, keyColor: 0xffd28a, roadColor: '#2a221d', lineColor: '#f5b700',
    edgeColor: '#e6ccb2', wet: false, dark: false, groundColor: 0x8f4924, weather: 'dust',
    envColors: [0xffaa33, 0xffd180, 0x8a3d14],
  },
  autodromo: {
    nome: 'Autódromo Pro', sub: 'Circuito Noturno & Refletores', bg: 0x0a0f1d, fogDensity: 0.0095,
    ambient: 0x404e70, keyColor: 0xf0f6ff, roadColor: '#171920', lineColor: '#ffffff',
    edgeColor: '#ff2244', wet: true, dark: true, groundColor: 0x122618, weather: 'none',
    envColors: [0xffffff, 0xff2244, 0x00e5ff],
  },
  ponte: {
    nome: 'Ponte Cyber', sub: 'Ponte Suspensa & Mar Noturno', bg: 0x050b18, fogDensity: 0.0115,
    ambient: 0x1f3a60, keyColor: 0x99e0ff, roadColor: '#131824', lineColor: '#00f0ff',
    edgeColor: '#ff0077', wet: true, dark: true, groundColor: 0x041326, weather: 'rain',
    envColors: [0x00f0ff, 0xff0077, 0x3377ff],
  },
  desert: {
    nome: 'Canyon Route 66', sub: 'Deserto & Rochas', bg: 0x2a140c, fogDensity: 0.0095,
    ambient: 0x5e3824, keyColor: 0xffc178, roadColor: '#23201e', lineColor: '#f2b705',
    edgeColor: '#d9d2c5', wet: false, dark: false, groundColor: 0x4a2415, weather: 'none',
    envColors: [0xff8833, 0xffcc66, 0x663322],
  },
  alps: {
    nome: 'Alpes Neve', sub: 'Montanhas & Nevasca', bg: 0x091322, fogDensity: 0.012,
    ambient: 0x3d587c, keyColor: 0xe3f4ff, roadColor: '#151b24', lineColor: '#ffffff',
    edgeColor: '#78d5ff', wet: true, dark: true, groundColor: 0xbfd4e8, weather: 'snow',
    envColors: [0x78d5ff, 0xffffff, 0x2b588f],
  },
};

const GLB_SLOTS = {
  carro1: { nome: 'Carro 1 (.GLB)', url: './assets/carro1.glb' },
  carro2: { nome: 'Carro 2 (.GLB)', url: './assets/carro2.glb' },
  carro3: { nome: 'Carro 3 (.GLB)', url: './assets/carro3.glb' },
};

const CAR_NAMES = {
  jdm: 'JDM Coupé',
  muscle: 'Muscle V8',
  hyper: 'Hypercar',
  cyber: 'Cyber SUV',
  f1: 'Fórmula GT',
  drift: 'Drift Spec',
};

const ENGINE_TIMBRES = {
  jdm: { mult: 1.0, sub: 0.14, harmonic: 2.01, q: 3.4, wave1: 'sawtooth', wave2: 'triangle' },
  drift: { mult: 1.06, sub: 0.15, harmonic: 2.02, q: 3.8, wave1: 'sawtooth', wave2: 'sawtooth' },
  muscle: { mult: 0.72, sub: 0.28, harmonic: 1.5, q: 4.5, wave1: 'sawtooth', wave2: 'square' },
  hyper: { mult: 1.32, sub: 0.10, harmonic: 2.5, q: 2.8, wave1: 'sawtooth', wave2: 'triangle' },
  f1: { mult: 1.58, sub: 0.07, harmonic: 3.0, q: 2.4, wave1: 'sawtooth', wave2: 'sine' },
  cyber: { mult: 1.18, sub: 0.22, harmonic: 3.2, q: 2.0, wave1: 'triangle', wave2: 'sine' },
};

const GFX_PRESETS = {
  medio: { label: 'Médio (60fps)', maxDpr: 1.0, bloom: 0.34, bump: 0.015, aniso: 2 },
  alto: { label: 'Alto HD', maxDpr: 1.5, bloom: 0.54, bump: 0.032, aniso: 8 },
  ultra: { label: 'Ultra 6x HD', maxDpr: 2.0, bloom: 0.70, bump: 0.048, aniso: 16 },
};

// Sequência de curvas suaves para variedade na pista
const CURVE_PATTERN = [
  { len: 260, curve: 0.0 },
  { len: 360, curve: 0.65 },
  { len: 200, curve: 0.0 },
  { len: 400, curve: -0.78 },
  { len: 240, curve: 0.45 },
  { len: 300, curve: -0.55 },
  { len: 220, curve: 0.0 },
  { len: 420, curve: 0.85 },
  { len: 320, curve: -0.82 },
];
const CURVE_CYCLE_LEN = CURVE_PATTERN.reduce((acc, s) => acc + s.len, 0);

// ==========================================
// 3. MOTOR DE ÁUDIO SINTETIZADO PRO (WEB AUDIO API)
// ==========================================
class SoundEngine {
  constructor() {
    this.ctx = null;
    this.ready = false;
    this.masterGain = null;
    this.engOsc1 = null;
    this.engOsc2 = null;
    this.engSub = null;
    this.engFilter = null;
    this.engGain = null;
    this.subGain = null;
    this.turboOsc = null;
    this.turboGain = null;
    this.nosFilter = null;
    this.nosGain = null;
    this.driftFilter = null;
    this.driftGain = null;
    this.noiseBuffer = null;
  }

  init() {
    if (this.ready) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    this.ctx = new AudioCtx();

    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = config.soundOn ? 0.38 : 0;
    this.masterGain.connect(this.ctx.destination);

    const bufSize = this.ctx.sampleRate * 2;
    this.noiseBuffer = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
    const data = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufSize; i++) data[i] = Math.random() * 2 - 1;

    // Motor com 3 camadas (principal + harmônico + sub-grave)
    this.engOsc1 = this.ctx.createOscillator();
    this.engOsc2 = this.ctx.createOscillator();
    this.engSub = this.ctx.createOscillator();
    this.engOsc1.type = 'sawtooth';
    this.engOsc2.type = 'triangle';
    this.engSub.type = 'triangle';
    this.engOsc1.frequency.value = 55;
    this.engOsc2.frequency.value = 110;
    this.engSub.frequency.value = 28;

    this.engFilter = this.ctx.createBiquadFilter();
    this.engFilter.type = 'lowpass';
    this.engFilter.frequency.value = 280;
    this.engFilter.Q.value = 3.4;

    this.engGain = this.ctx.createGain();
    this.engGain.gain.value = 0;

    this.subGain = this.ctx.createGain();
    this.subGain.gain.value = 0;

    this.engOsc1.connect(this.engFilter);
    this.engOsc2.connect(this.engFilter);
    this.engFilter.connect(this.engGain);
    this.engGain.connect(this.masterGain);

    this.engSub.connect(this.subGain);
    this.subGain.connect(this.masterGain);

    this.engOsc1.start();
    this.engOsc2.start();
    this.engSub.start();

    // Turbo Spool
    this.turboOsc = this.ctx.createOscillator();
    this.turboOsc.type = 'sine';
    this.turboOsc.frequency.value = 1000;
    this.turboGain = this.ctx.createGain();
    this.turboGain.gain.value = 0;
    this.turboOsc.connect(this.turboGain);
    this.turboGain.connect(this.masterGain);
    this.turboOsc.start();

    // Nitro
    const nosSrc = this.ctx.createBufferSource();
    nosSrc.buffer = this.noiseBuffer;
    nosSrc.loop = true;
    this.nosFilter = this.ctx.createBiquadFilter();
    this.nosFilter.type = 'bandpass';
    this.nosFilter.frequency.value = 680;
    this.nosFilter.Q.value = 1.2;
    this.nosGain = this.ctx.createGain();
    this.nosGain.gain.value = 0;
    nosSrc.connect(this.nosFilter);
    this.nosFilter.connect(this.nosGain);
    this.nosGain.connect(this.masterGain);
    nosSrc.start();

    // Drift (pneu cantando)
    const driftSrc = this.ctx.createBufferSource();
    driftSrc.buffer = this.noiseBuffer;
    driftSrc.loop = true;
    this.driftFilter = this.ctx.createBiquadFilter();
    this.driftFilter.type = 'bandpass';
    this.driftFilter.frequency.value = 1480;
    this.driftFilter.Q.value = 6.5;
    this.driftGain = this.ctx.createGain();
    this.driftGain.gain.value = 0;
    driftSrc.connect(this.driftFilter);
    this.driftFilter.connect(this.driftGain);
    this.driftGain.connect(this.masterGain);
    driftSrc.start();

    this.applyCarTimbre(config.carId);
    this.ready = true;
  }

  applyCarTimbre(carId) {
    if (!this.ready) return;
    const t = ENGINE_TIMBRES[carId] || ENGINE_TIMBRES.jdm;
    this.engOsc1.type = t.wave1;
    this.engOsc2.type = t.wave2;
    this.engFilter.Q.value = t.q;
  }

  setEnabled(on) {
    if (!this.ready) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(on ? 0.38 : 0, now, 0.05);
  }

  update(isDriving, rpmNorm, throttle, usingNos, isDrifting, isInfinite, kmh) {
    if (!this.ready || !config.soundOn) return;
    const now = this.ctx.currentTime;

    if (!isDriving) {
      this.engGain.gain.setTargetAtTime(0, now, 0.08);
      this.subGain.gain.setTargetAtTime(0, now, 0.08);
      this.turboGain.gain.setTargetAtTime(0, now, 0.08);
      this.nosGain.gain.setTargetAtTime(0, now, 0.08);
      this.driftGain.gain.setTargetAtTime(0, now, 0.08);
      return;
    }

    const timbre = ENGINE_TIMBRES[config.carId] || ENGINE_TIMBRES.jdm;
    const engUpgradeBoost = 1 + (config.upgrades.engine - 1) * 0.03;
    const turboLvl = config.upgrades.turbo || 1;

    const rawFreq = isInfinite
      ? 60 + Math.min(kmh * 0.22, 240)
      : 46 + rpmNorm * 145;
    const baseFreq = rawFreq * timbre.mult * engUpgradeBoost;

    this.engOsc1.frequency.setTargetAtTime(baseFreq, now, 0.035);
    this.engOsc2.frequency.setTargetAtTime(baseFreq * timbre.harmonic, now, 0.035);
    this.engSub.frequency.setTargetAtTime(Math.max(26, baseFreq * 0.5), now, 0.04);

    const filterCut = (240 + rpmNorm * 1650 + (throttle ? 420 : 0)) * (usingNos ? 1.25 : 1.0);
    this.engFilter.frequency.setTargetAtTime(filterCut, now, 0.045);
    this.engGain.gain.setTargetAtTime(0.18 + (throttle ? 0.16 : 0.05), now, 0.045);
    this.subGain.gain.setTargetAtTime(timbre.sub * (throttle ? 1.0 : 0.45), now, 0.05);

    // Turbo spool escalando com o nível do Kit Bi-Turbo
    const turboFreq = 1150 + rpmNorm * (2100 + turboLvl * 260) + (usingNos ? 850 : 0);
    const turboVol = (throttle && rpmNorm > 0.3) ? (rpmNorm - 0.25) * (0.045 + turboLvl * 0.014) : 0;
    this.turboOsc.frequency.setTargetAtTime(turboFreq, now, 0.055);
    this.turboGain.gain.setTargetAtTime(turboVol, now, 0.07);

    // Nitro
    this.nosFilter.frequency.setTargetAtTime(usingNos ? 980 : 500, now, 0.07);
    this.nosGain.gain.setTargetAtTime(usingNos ? 0.34 : 0, now, 0.06);

    // Drift
    this.driftFilter.frequency.setTargetAtTime(1380 + Math.sin(now * 24) * 180, now, 0.04);
    this.driftGain.gain.setTargetAtTime(isDrifting ? 0.25 : 0, now, 0.05);
  }

  playBlowOff() {
    if (!this.ready || !config.soundOn) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(2900, now);
    filter.frequency.exponentialRampToValueAtTime(920, now + 0.22);
    filter.Q.value = 3.2;
    const gain = this.ctx.createGain();
    const vol = 0.18 + (config.upgrades.turbo - 1) * 0.03;
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    src.connect(filter); filter.connect(gain); gain.connect(this.masterGain);
    src.start(now); src.stop(now + 0.25);
  }

  // Estouro de escapamento (Backfire / Pops)
  playBackfire() {
    if (!this.ready || !config.soundOn) return;
    const now = this.ctx.currentTime;
    const pops = config.upgrades.engine >= 3 ? 2 : 1;
    for (let p = 0; p < pops; p++) {
      const t0 = now + p * 0.085;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const flt = this.ctx.createBiquadFilter();
      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(900, t0);
      flt.frequency.exponentialRampToValueAtTime(160, t0 + 0.09);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.32, t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.1);
      src.connect(flt); flt.connect(g); g.connect(this.masterGain);
      src.start(t0); src.stop(t0 + 0.11);
    }
  }

  playCrash() {
    if (!this.ready || !config.soundOn) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(135, now);
    osc.frequency.exponentialRampToValueAtTime(30, now + 0.28);
    const g1 = this.ctx.createGain();
    g1.gain.setValueAtTime(0.55, now);
    g1.gain.exponentialRampToValueAtTime(0.001, now + 0.29);
    osc.connect(g1); g1.connect(this.masterGain);
    osc.start(now); osc.stop(now + 0.3);

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const flt = this.ctx.createBiquadFilter();
    flt.type = 'lowpass'; flt.frequency.value = 1100;
    const g2 = this.ctx.createGain();
    g2.gain.setValueAtTime(0.35, now);
    g2.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    src.connect(flt); flt.connect(g2); g2.connect(this.masterGain);
    src.start(now); src.stop(now + 0.24);
  }

  playNearMiss() {
    if (!this.ready || !config.soundOn) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(1040, now + 0.14);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(g); g.connect(this.masterGain);
    osc.start(now); osc.stop(now + 0.17);
  }

  playCoin() {
    if (!this.ready || !config.soundOn) return;
    const now = this.ctx.currentTime;
    [987.77, 1318.51, 1567.98].forEach((freq, idx) => {
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.065);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.22, now + idx * 0.065);
      g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.065 + 0.22);
      osc.connect(g); g.connect(this.masterGain);
      osc.start(now + idx * 0.065);
      osc.stop(now + idx * 0.065 + 0.24);
    });
  }

  playBeep(high = false) {
    if (!this.ready || !config.soundOn) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = high ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(high ? 880 : 440, now);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.28, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + (high ? 0.42 : 0.18));
    osc.connect(g); g.connect(this.masterGain);
    osc.start(now); osc.stop(now + (high ? 0.45 : 0.2));
  }

  playVictory(isPodium = true) {
    if (!this.ready || !config.soundOn) return;
    const now = this.ctx.currentTime;
    const notes = isPodium ? [523.25, 659.25, 783.99, 1046.5] : [392, 349.23, 329.63];
    notes.forEach((freq, idx) => {
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.11);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.24, now + idx * 0.11);
      g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.11 + 0.32);
      osc.connect(g); g.connect(this.masterGain);
      osc.start(now + idx * 0.11);
      osc.stop(now + idx * 0.11 + 0.34);
    });
  }
}

const sound = new SoundEngine();
const unlockAudio = () => { sound.init(); };
window.addEventListener('pointerdown', unlockAudio, { once: true });
window.addEventListener('keydown', unlockAudio, { once: true });

// ==========================================
// 4. CENA, CÂMERA, RENDERER E BLOOM HD
// ==========================================
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.1, 290);
camera.position.set(4.5, 1.9, 5.3);

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.18;
document.body.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.target.set(0, 0.65, 0);
controls.minDistance = 3.2;
controls.maxDistance = 13;
controls.maxPolarAngle = Math.PI / 2 - 0.04;

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(window.innerWidth, window.innerHeight),
  0.66, 0.44, 0.68
);
composer.addPass(bloomPass);

const ambientLight = new THREE.AmbientLight(0x242c4c, 1.35);
scene.add(ambientLight);
const keyLight = new THREE.DirectionalLight(0xdbe8ff, 2.0);
keyLight.position.set(6, 12, 7);
scene.add(keyLight);
const rimLight = new THREE.DirectionalLight(0x00d9ff, 0.75);
rimLight.position.set(-7, 6, -8);
scene.add(rimLight);

// ==========================================
// 5. CURVAS DINÂMICAS + CIDADES + TEXTURAS HD 1024px
// ==========================================
const worldGroup = new THREE.Group();
scene.add(worldGroup);

const raceGantryGroup = new THREE.Group();
scene.add(raceGantryGroup);

let startGantry = null;
let finishGantry = null;
let roadTextures = { colorMap: null, roughnessMap: null, bumpMap: null };
let roadMaterialRef = null;
let curvedMeshes = []; // { geo, baseX, baseZ }
let movingProps = [];
let roadLimitX = 6.8;
let currentLanes = [-6.6, -2.2, 2.2, 6.6];
let weatherPoints = null;
let weatherMode = 'none';
const WORLD_SPAN = 288;
const WORLD_MIN_Z = -110;

// Estado da Curvatura Dinâmica
let currentCurve = 0;
let trackScrollDist = 0;

function curveOffsetAt(z) {
  return currentCurve * z * Math.abs(z) * 0.00125;
}

function curveSlopeAt(z) {
  return Math.atan(2 * currentCurve * z * 0.00125);
}

function getTargetCurveAtDist(dist) {
  if (config.curves === 'off') return 0;
  const trackCfg = TRACK_TYPES[config.track] || TRACK_TYPES.expressa;
  const modeMult = config.curves === 'intenso' ? 1.48 : 1.0;
  const mod = ((dist % CURVE_CYCLE_LEN) + CURVE_CYCLE_LEN) % CURVE_CYCLE_LEN;
  let acc = 0;
  for (let i = 0; i < CURVE_PATTERN.length; i++) {
    acc += CURVE_PATTERN[i].len;
    if (mod < acc) {
      return CURVE_PATTERN[i].curve * modeMult * trackCfg.curveMult;
    }
  }
  return 0;
}

function aplicarCurvaturaMalhas() {
  for (let m = 0; m < curvedMeshes.length; m++) {
    const item = curvedMeshes[m];
    const pos = item.geo.attributes.position;
    const bx = item.baseX;
    const bz = item.baseZ;
    for (let i = 0; i < pos.count; i++) {
      const z = bz[i];
      pos.setX(i, bx[i] + currentCurve * z * Math.abs(z) * 0.00125);
    }
    pos.needsUpdate = true;
  }
}

function criarTexturaQuadriculada(texto = 'CHEGADA', corTexto = '#00f0ff') {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 128;
  const ctx = c.getContext('2d');
  const sq = 32;
  for (let y = 0; y < 128; y += sq) {
    for (let x = 0; x < 512; x += sq) {
      ctx.fillStyle = ((x / sq + y / sq) % 2 === 0) ? '#ffffff' : '#101218';
      ctx.fillRect(x, y, sq, sq);
    }
  }
  ctx.fillStyle = 'rgba(8, 10, 18, 0.88)';
  ctx.fillRect(96, 20, 320, 88);
  ctx.strokeStyle = corTexto;
  ctx.lineWidth = 4;
  ctx.strokeRect(98, 22, 316, 84);
  ctx.fillStyle = corTexto;
  ctx.font = '900 46px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(texto, 256, 66);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function criarPortico(roadWidth, texto, corNeon) {
  const g = new THREE.Group();
  const pillarX = roadWidth / 2 + 1.0;
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x1a1e2b, metalness: 0.78, roughness: 0.32 });
  const neonMat = new THREE.MeshBasicMaterial({ color: corNeon });

  [-1, 1].forEach((side) => {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.65, 7.6, 0.8), metalMat);
    pillar.position.set(side * pillarX, 3.8, 0);
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.18, 6.8, 0.86), neonMat);
    strip.position.set(side * (pillarX - 0.35), 3.8, 0);
    g.add(pillar, strip);
  });

  const bannerTex = criarTexturaQuadriculada(texto, corNeon);
  const bannerMat = new THREE.MeshBasicMaterial({ map: bannerTex, side: THREE.DoubleSide });
  const banner = new THREE.Mesh(new THREE.BoxGeometry(roadWidth + 2.4, 2.0, 0.5), [
    metalMat, metalMat, metalMat, metalMat, bannerMat, bannerMat
  ]);
  banner.position.set(0, 6.8, 0);
  g.add(banner);

  const lineCanvas = document.createElement('canvas');
  lineCanvas.width = 512; lineCanvas.height = 64;
  const lctx = lineCanvas.getContext('2d');
  for (let y = 0; y < 64; y += 32) {
    for (let x = 0; x < 512; x += 32) {
      lctx.fillStyle = ((x / 32 + y / 32) % 2 === 0) ? '#ffffff' : '#111111';
      lctx.fillRect(x, y, 32, 32);
    }
  }
  const lineTex = new THREE.CanvasTexture(lineCanvas);
  lineTex.colorSpace = THREE.SRGBColorSpace;
  const floorStrip = new THREE.Mesh(
    new THREE.PlaneGeometry(roadWidth - 0.6, 2.4),
    new THREE.MeshBasicMaterial({ map: lineTex })
  );
  floorStrip.rotation.x = -Math.PI / 2;
  floorStrip.position.y = 0.03;
  g.add(floorStrip);

  return g;
}

function construirPorticosCorrida(roadWidth) {
  while (raceGantryGroup.children.length > 0) raceGantryGroup.remove(raceGantryGroup.children[0]);
  startGantry = criarPortico(roadWidth, 'LARGADA', '#00ff8c');
  finishGantry = criarPortico(roadWidth, 'CHEGADA', '#ffcc00');
  startGantry.visible = false;
  finishGantry.visible = false;
  raceGantryGroup.add(startGantry, finishGantry);
}

function atualizarAmbienteReflexo(colors, bgHex) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(bgHex);
  const stripGeo = new THREE.PlaneGeometry(20, 2.0);

  const s1 = new THREE.Mesh(stripGeo, new THREE.MeshBasicMaterial({ color: colors[0], side: THREE.DoubleSide }));
  s1.position.set(0, 6.5, -8); envScene.add(s1);
  const s2 = new THREE.Mesh(stripGeo, new THREE.MeshBasicMaterial({ color: colors[1], side: THREE.DoubleSide }));
  s2.position.set(-8, 4.5, 2); s2.rotation.y = Math.PI / 2; envScene.add(s2);
  const s3 = new THREE.Mesh(stripGeo, new THREE.MeshBasicMaterial({ color: colors[2], side: THREE.DoubleSide }));
  s3.position.set(8, 5.5, 0); s3.rotation.y = -Math.PI / 2; envScene.add(s3);
  const s4 = new THREE.Mesh(new THREE.PlaneGeometry(24, 24), new THREE.MeshBasicMaterial({ color: colors[0], side: THREE.DoubleSide }));
  s4.position.set(0, 12, 0); s4.rotation.x = Math.PI / 2; envScene.add(s4);

  if (scene.environment) scene.environment.dispose();
  scene.environment = pmrem.fromScene(envScene, 0.04).texture;
  pmrem.dispose();
}

// Texturas HD 1024x1024 (Cor + Rugosidade Poças + BumpMap Relevo Asfalto)
function criarTexturasPista(cityCfg, trackKey) {
  const trackCfg = TRACK_TYPES[trackKey] || TRACK_TYPES.expressa;
  const gfx = GFX_PRESETS[config.graphics] || GFX_PRESETS.ultra;
  const maxAniso = Math.min(gfx.aniso, renderer.capabilities.getMaxAnisotropy());
  const S = 1024;

  // 1. Roughness Map (Poças reflexivas + marcas de pneus nas faixas)
  const rCanvas = document.createElement('canvas');
  rCanvas.width = S; rCanvas.height = S;
  const rCtx = rCanvas.getContext('2d');
  rCtx.fillStyle = cityCfg.wet ? '#848484' : '#d6d6d6';
  rCtx.fillRect(0, 0, S, S);

  if (cityCfg.wet) {
    for (let i = 0; i < 80; i++) {
      const x = Math.random() * S, y = Math.random() * S, r = 28 + Math.random() * 115;
      const grad = rCtx.createRadialGradient(x, y, 4, x, y, r);
      grad.addColorStop(0, '#040404');
      grad.addColorStop(0.65, '#262626');
      grad.addColorStop(1, 'rgba(132,132,132,0)');
      rCtx.fillStyle = grad;
      rCtx.beginPath(); rCtx.arc(x, y, r, 0, Math.PI * 2); rCtx.fill();
    }
  }
  const roughnessMap = new THREE.CanvasTexture(rCanvas);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(2, 26);
  roughnessMap.anisotropy = maxAniso;

  // 2. Bump Map (Micro-granulação realista do asfalto)
  const bCanvas = document.createElement('canvas');
  bCanvas.width = 512; bCanvas.height = 512;
  const bCtx = bCanvas.getContext('2d');
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 9500; i++) {
    const shade = 75 + Math.floor(Math.random() * 115);
    bCtx.fillStyle = `rgb(${shade},${shade},${shade})`;
    bCtx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
  }
  const bumpMap = new THREE.CanvasTexture(bCanvas);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(4, 48);
  bumpMap.anisotropy = maxAniso;

  // 3. Color Map 1024px (Asfalto + trilhas de borracha + faixas nítidas + zebras)
  const cCanvas = document.createElement('canvas');
  cCanvas.width = S; cCanvas.height = S;
  const cCtx = cCanvas.getContext('2d');
  cCtx.fillStyle = cityCfg.roadColor;
  cCtx.fillRect(0, 0, S, S);

  // Grãos finos de asfalto
  for (let i = 0; i < 8500; i++) {
    const v = 14 + Math.floor(Math.random() * 28);
    cCtx.fillStyle = `rgba(${v},${v},${v + 8},0.48)`;
    cCtx.fillRect(Math.random() * S, Math.random() * S, 2, 2);
  }

  // Marcas sutis de desgaste de pneus nas faixas
  const laneCount = trackCfg.lanes.length;
  cCtx.fillStyle = 'rgba(0, 0, 0, 0.16)';
  for (let l = 0; l < laneCount; l++) {
    const cx = ((l + 0.5) / laneCount) * S;
    cCtx.fillRect(cx - 34, 0, 18, S);
    cCtx.fillRect(cx + 16, 0, 18, S);
  }

  // Bordas ou Zebras de Circuito
  if (trackCfg.hasCurbs) {
    for (let y = 0; y < S; y += 128) {
      cCtx.fillStyle = (y / 128) % 2 === 0 ? '#e6192e' : '#f4f4f4';
      cCtx.fillRect(0, y, 48, 128);
      cCtx.fillRect(S - 48, y, 48, 128);
    }
  } else {
    cCtx.fillStyle = cityCfg.edgeColor;
    cCtx.fillRect(36, 0, 14, S);
    cCtx.fillRect(S - 50, 0, 14, S);
  }

  // Faixas divisórias em alta definição
  cCtx.fillStyle = cityCfg.lineColor;
  if (laneCount === 2) {
    cCtx.fillRect(496, 90, 12, 340);
    cCtx.fillRect(516, 90, 12, 340);
    cCtx.fillRect(496, 590, 12, 340);
    cCtx.fillRect(516, 590, 12, 340);
  } else if (laneCount === 6) {
    [196, 352, 506, 660, 816].forEach((x, idx) => {
      const w = idx === 2 ? 16 : 11;
      cCtx.fillRect(x, 85, w, 300);
      cCtx.fillRect(x, 595, w, 300);
    });
  } else {
    [270, 504, 740].forEach((x) => {
      cCtx.fillRect(x, 85, 13, 300);
      cCtx.fillRect(x, 595, 13, 300);
    });
  }

  const colorMap = new THREE.CanvasTexture(cCanvas);
  colorMap.wrapS = colorMap.wrapT = THREE.RepeatWrapping;
  colorMap.repeat.set(1, 26);
  colorMap.colorSpace = THREE.SRGBColorSpace;
  colorMap.anisotropy = maxAniso;
  return { colorMap, roughnessMap, bumpMap };
}

function criarClima(mode) {
  if (weatherPoints) {
    scene.remove(weatherPoints);
    weatherPoints.geometry.dispose();
    weatherPoints.material.dispose();
    weatherPoints = null;
  }
  weatherMode = mode;
  if (mode === 'none') return;

  const gfxScale = config.graphics === 'ultra' ? 1.3 : config.graphics === 'alto' ? 1.0 : 0.6;
  const baseCount = mode === 'rain' ? 420 : mode === 'snow' ? 300 : 220;
  const count = Math.round(baseCount * gfxScale);
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    positions[i * 3] = (Math.random() - 0.5) * 48;
    positions[i * 3 + 1] = Math.random() * 20;
    positions[i * 3 + 2] = (Math.random() - 0.5) * 60;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const color = mode === 'rain' ? 0x99d6ff : mode === 'snow' ? 0xffffff : 0xe0a96d;
  const mat = new THREE.PointsMaterial({
    color,
    size: mode === 'rain' ? 0.14 : mode === 'snow' ? 0.24 : 0.2,
    transparent: true,
    opacity: mode === 'rain' ? 0.55 : mode === 'snow' ? 0.78 : 0.45,
  });
  weatherPoints = new THREE.Points(geo, mat);
  scene.add(weatherPoints);
}

function registrarMalhaCurvavel(geo) {
  const pos = geo.attributes.position;
  const baseX = new Float32Array(pos.count);
  const baseZ = new Float32Array(pos.count);
  for (let i = 0; i < pos.count; i++) {
    baseX[i] = pos.getX(i);
    baseZ[i] = pos.getZ(i);
  }
  curvedMeshes.push({ geo, baseX, baseZ });
}

function construirMundo() {
  while (worldGroup.children.length > 0) worldGroup.remove(worldGroup.children[0]);
  movingProps = [];
  curvedMeshes = [];

  const cityCfg = CITIES[config.city] || CITIES.tokyo;
  const trackKey = TRACK_TYPES[config.track] ? config.track : 'expressa';
  const trackCfg = TRACK_TYPES[trackKey];
  const gfx = GFX_PRESETS[config.graphics] || GFX_PRESETS.ultra;

  scene.background = new THREE.Color(cityCfg.bg);
  scene.fog = new THREE.FogExp2(cityCfg.bg, cityCfg.fogDensity);
  ambientLight.color.setHex(cityCfg.ambient);
  keyLight.color.setHex(cityCfg.keyColor);
  rimLight.color.setHex(cityCfg.envColors[0]);
  atualizarAmbienteReflexo(cityCfg.envColors, cityCfg.bg);

  const roadWidth = trackCfg.width;
  roadLimitX = roadWidth / 2 - 1.95;
  currentLanes = [...trackCfg.lanes];

  roadTextures = criarTexturasPista(cityCfg, trackKey);
  roadMaterialRef = new THREE.MeshStandardMaterial({
    map: roadTextures.colorMap,
    roughness: 1.0,
    roughnessMap: roadTextures.roughnessMap,
    bumpMap: roadTextures.bumpMap,
    bumpScale: gfx.bump,
    metalness: cityCfg.wet ? 0.48 : 0.14,
  });

  // Pista segmentada para dobrar suavemente nas curvas
  const roadGeo = new THREE.PlaneGeometry(roadWidth, WORLD_SPAN, 8, 90);
  roadGeo.rotateX(-Math.PI / 2);
  registrarMalhaCurvavel(roadGeo);
  const road = new THREE.Mesh(roadGeo, roadMaterialRef);
  worldGroup.add(road);

  // Chão / Mar lateral
  if (config.city === 'litoral') {
    const sandMat = new THREE.MeshStandardMaterial({ color: 0xdec08a, roughness: 0.92 });
    const sand = new THREE.Mesh(new THREE.PlaneGeometry(180, WORLD_SPAN), sandMat);
    sand.rotation.x = -Math.PI / 2;
    sand.position.set(78, -0.05, 0);
    worldGroup.add(sand);

    const seaMat = new THREE.MeshStandardMaterial({ color: 0x0b7fab, roughness: 0.16, metalness: 0.5 });
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(200, WORLD_SPAN), seaMat);
    sea.rotation.x = -Math.PI / 2;
    sea.position.set(-96, -0.06, 0);
    worldGroup.add(sea);

    const sun = new THREE.Mesh(new THREE.CircleGeometry(24, 32), new THREE.MeshBasicMaterial({ color: 0xffdf6b }));
    sun.position.set(-22, 34, 165);
    sun.rotation.y = Math.PI;
    worldGroup.add(sun);
  } else {
    const groundMat = new THREE.MeshStandardMaterial({
      color: cityCfg.groundColor,
      roughness: config.city === 'ponte' ? 0.14 : 0.9,
      metalness: config.city === 'ponte' ? 0.62 : 0.05,
    });
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(340, WORLD_SPAN), groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = config.city === 'ponte' ? -2.8 : -0.04;
    worldGroup.add(ground);
  }

  if (config.city === 'miami') {
    const sun = new THREE.Mesh(new THREE.CircleGeometry(28, 32), new THREE.MeshBasicMaterial({ color: 0xff5533 }));
    sun.position.set(0, 24, 155);
    sun.rotation.y = Math.PI;
    worldGroup.add(sun);
  } else if (config.city === 'sertao') {
    const sun = new THREE.Mesh(new THREE.CircleGeometry(22, 32), new THREE.MeshBasicMaterial({ color: 0xffb347 }));
    sun.position.set(16, 36, 165);
    sun.rotation.y = Math.PI;
    worldGroup.add(sun);
  }

  const sideOffset = roadWidth / 2 + 1.1;

  // Guard-rails segmentados (também dobram com a curva!)
  if (trackCfg.hasGuardrail || config.city === 'ponte') {
    const railMat = new THREE.MeshStandardMaterial({ color: 0xa5b0c4, metalness: 0.78, roughness: 0.28 });
    [-1, 1].forEach((side) => {
      const railGeo = new THREE.BoxGeometry(0.28, 0.72, WORLD_SPAN, 1, 1, 90);
      railGeo.translate(side * (roadWidth / 2 + 0.35), 0.55, 0);
      registrarMalhaCurvavel(railGeo);
      const rail = new THREE.Mesh(railGeo, railMat);
      worldGroup.add(rail);
    });
  }

  // Arcos de Túnel Neon
  if (trackCfg.isTunnel) {
    const archMat = new THREE.MeshStandardMaterial({ color: 0x121521, metalness: 0.65, roughness: 0.36 });
    for (let i = 0; i < 18; i++) {
      const z = WORLD_MIN_Z + i * 16;
      const arch = new THREE.Group();
      const neonMat = new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0x00f0ff : 0xff006e });
      const leftP = new THREE.Mesh(new THREE.BoxGeometry(0.6, 8, 1.2), archMat);
      leftP.position.set(-sideOffset, 4, 0);
      const rightP = new THREE.Mesh(new THREE.BoxGeometry(0.6, 8, 1.2), archMat);
      rightP.position.set(sideOffset, 4, 0);
      const topBeam = new THREE.Mesh(new THREE.BoxGeometry(sideOffset * 2 + 0.6, 0.7, 1.2), archMat);
      topBeam.position.set(0, 8, 0);
      const topNeon = new THREE.Mesh(new THREE.BoxGeometry(sideOffset * 1.85, 0.22, 0.28), neonMat);
      topNeon.position.set(0, 7.55, 0);
      arch.add(leftP, rightP, topBeam, topNeon);
      arch.position.z = z;
      worldGroup.add(arch);
      movingProps.push(arch);
    }
  }

  // Balizas refletivas na Serra Estreita
  if (trackKey === 'serra') {
    const refMat = new THREE.MeshBasicMaterial({ color: 0xff6600 });
    for (let i = 0; i < 18; i++) {
      const z = WORLD_MIN_Z + i * 16;
      const markerGroup = new THREE.Group();
      [-1, 1].forEach((side) => {
        const m = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.9, 0.22), refMat);
        m.position.set(side * (roadWidth / 2 + 0.55), 1.0, 0);
        markerGroup.add(m);
      });
      markerGroup.position.z = z;
      worldGroup.add(markerGroup);
      movingProps.push(markerGroup);
    }
  }

  const posteMat = new THREE.MeshStandardMaterial({ color: 0x1a1d28, metalness: 0.72, roughness: 0.36 });

  for (let i = 0; i < 18; i++) {
    const z = WORLD_MIN_Z + i * 16;
    [-1, 1].forEach((side) => {
      const prop = new THREE.Group();

      if (config.city === 'tokyo') {
        if (!trackCfg.isTunnel) {
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.2, 5.5, 0.2), posteMat);
          post.position.set(side * sideOffset, 2.75, 0);
          const bar = new THREE.Mesh(
            new THREE.BoxGeometry(0.26, 2.3, 0.26),
            new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0x00f0ff : 0xff006e })
          );
          bar.position.set(side * sideOffset, 3.9, 0);
          prop.add(post, bar);
        }
        const h = 14 + ((i * 7 + (side > 0 ? 5 : 0)) % 24);
        const w = 7 + (i % 4) * 1.5;
        const bld = new THREE.Mesh(
          new THREE.BoxGeometry(w, h, 10),
          new THREE.MeshStandardMaterial({ color: 0x0c101d, roughness: 0.45, metalness: 0.45 })
        );
        bld.position.set(side * (sideOffset + 6.5 + w / 2), h / 2, 0);
        prop.add(bld);

        const sign = new THREE.Mesh(
          new THREE.BoxGeometry(0.3, h * 0.65, 1.4),
          new THREE.MeshBasicMaterial({ color: (i + (side > 0 ? 1 : 0)) % 2 === 0 ? 0x00f0ff : 0xff0077 })
        );
        sign.position.set(side * (sideOffset + 6.3), h * 0.55, 0);
        prop.add(sign);
      } else if (config.city === 'miami') {
        const trunk = new THREE.Mesh(
          new THREE.CylinderGeometry(0.18, 0.3, 7.5, 6),
          new THREE.MeshStandardMaterial({ color: 0x3b242c, roughness: 0.9 })
        );
        trunk.position.set(side * (sideOffset + 1.8), 3.75, 0);
        trunk.rotation.z = -side * 0.14;
        prop.add(trunk);

        const leafMat = new THREE.MeshStandardMaterial({ color: 0x0d3b38, roughness: 0.7 });
        for (let l = 0; l < 5; l++) {
          const leaf = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.14, 0.65), leafMat);
          leaf.position.set(side * (sideOffset + 2.3), 7.4, 0);
          leaf.rotation.y = (l / 5) * Math.PI * 2;
          leaf.rotation.z = 0.35;
          prop.add(leaf);
        }
        if (!trackCfg.isTunnel) {
          const lamp = new THREE.Mesh(
            new THREE.BoxGeometry(0.25, 1.6, 0.25),
            new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0xff4da6 : 0xffa600 })
          );
          lamp.position.set(side * sideOffset, 4.2, 0);
          prop.add(lamp);
        }
      } else if (config.city === 'litoral') {
        const trunk = new THREE.Mesh(
          new THREE.CylinderGeometry(0.18, 0.32, 8.2, 6),
          new THREE.MeshStandardMaterial({ color: 0x6e4f3a, roughness: 0.9 })
        );
        trunk.position.set(side * (sideOffset + 2.2), 4.1, 0);
        trunk.rotation.z = -side * 0.16;
        prop.add(trunk);

        const leafMat = new THREE.MeshStandardMaterial({ color: 0x1d7a3b, roughness: 0.75 });
        for (let l = 0; l < 6; l++) {
          const leaf = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.14, 0.6), leafMat);
          leaf.position.set(side * (sideOffset + 2.9), 8.0, 0);
          leaf.rotation.y = (l / 6) * Math.PI * 2;
          leaf.rotation.z = 0.32;
          prop.add(leaf);
        }
        if (side > 0 && i % 3 === 0) {
          const dune = new THREE.Mesh(
            new THREE.ConeGeometry(9, 8 + (i % 5) * 2, 5),
            new THREE.MeshStandardMaterial({ color: 0xc2935b, roughness: 0.95 })
          );
          dune.position.set(sideOffset + 15, 3.5, 0);
          prop.add(dune);
        }
      } else if (config.city === 'sertao') {
        const cactusMat = new THREE.MeshStandardMaterial({ color: 0x356b2e, roughness: 0.85 });
        const cMain = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.32, 4.2, 6), cactusMat);
        cMain.position.set(side * (sideOffset + 2.6), 2.1, 0);
        prop.add(cMain);
        const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 1.8, 6), cactusMat);
        arm.position.set(side * (sideOffset + 3.2), 2.6, 0);
        arm.rotation.z = side * 0.6;
        prop.add(arm);

        const mesaH = 7 + ((i * 6 + (side > 0 ? 4 : 0)) % 14);
        const mesa = new THREE.Mesh(
          new THREE.CylinderGeometry(4 + (i % 3), 8 + (i % 4), mesaH, 6),
          new THREE.MeshStandardMaterial({ color: 0xa34722, roughness: 0.95 })
        );
        mesa.position.set(side * (sideOffset + 14), mesaH / 2 - 0.5, 0);
        prop.add(mesa);
      } else if (config.city === 'autodromo') {
        if (i % 2 === 0) {
          const tower = new THREE.Mesh(new THREE.BoxGeometry(0.35, 11, 0.35), posteMat);
          tower.position.set(side * (sideOffset + 1.5), 5.5, 0);
          const flood = new THREE.Mesh(
            new THREE.BoxGeometry(1.4, 0.7, 2.2),
            new THREE.MeshBasicMaterial({ color: 0xf4fbff })
          );
          flood.position.set(side * (sideOffset + 0.9), 10.8, 0);
          prop.add(tower, flood);
        }
        const stand = new THREE.Mesh(
          new THREE.BoxGeometry(6, 5.5, 13),
          new THREE.MeshStandardMaterial({ color: 0x1b2234, roughness: 0.6 })
        );
        stand.position.set(side * (sideOffset + 8.5), 2.75, 0);
        const banner = new THREE.Mesh(
          new THREE.BoxGeometry(0.25, 1.1, 12.5),
          new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0xff2244 : 0x00e5ff })
        );
        banner.position.set(side * (sideOffset + 5.4), 4.6, 0);
        prop.add(stand, banner);
      } else if (config.city === 'ponte') {
        const isTower = i % 3 === 0;
        if (isTower) {
          const pylon = new THREE.Mesh(new THREE.BoxGeometry(1.1, 22, 1.4), posteMat);
          pylon.position.set(side * (sideOffset + 0.7), 9.5, 0);
          const pylonGlow = new THREE.Mesh(
            new THREE.BoxGeometry(0.25, 18, 0.3),
            new THREE.MeshBasicMaterial({ color: 0x00f0ff })
          );
          pylonGlow.position.set(side * (sideOffset + 0.1), 10.5, 0);
          prop.add(pylon, pylonGlow);
        } else {
          const cable = new THREE.Mesh(
            new THREE.CylinderGeometry(0.08, 0.08, 15, 6),
            new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0x00f0ff : 0xff0077 })
          );
          cable.position.set(side * (sideOffset + 0.6), 7.5, 0);
          cable.rotation.x = 0.25;
          prop.add(cable);
        }
      } else if (config.city === 'desert') {
        const rockH = 6 + ((i * 5 + (side > 0 ? 3 : 0)) % 14);
        const rock = new THREE.Mesh(
          new THREE.ConeGeometry(6 + (i % 4), rockH, 5),
          new THREE.MeshStandardMaterial({ color: 0x7c361d, roughness: 0.95 })
        );
        rock.position.set(side * (sideOffset + 10), rockH / 2 - 0.5, 0);
        prop.add(rock);

        const cactus = new THREE.Mesh(
          new THREE.CylinderGeometry(0.25, 0.28, 3.2, 6),
          new THREE.MeshStandardMaterial({ color: 0x2a5428, roughness: 0.85 })
        );
        cactus.position.set(side * (sideOffset + 2.4), 1.6, 3);
        prop.add(cactus);
      } else if (config.city === 'alps') {
        const pine = new THREE.Group();
        const c1 = new THREE.Mesh(
          new THREE.ConeGeometry(1.8, 4.5, 6),
          new THREE.MeshStandardMaterial({ color: 0x16332c, roughness: 0.85 })
        );
        c1.position.y = 2.6;
        const snowCap = new THREE.Mesh(
          new THREE.ConeGeometry(1.15, 2.2, 6),
          new THREE.MeshStandardMaterial({ color: 0xeaf6ff, roughness: 0.6 })
        );
        snowCap.position.y = 4.1;
        pine.add(c1, snowCap);
        pine.position.set(side * (sideOffset + 2.6), 0, 0);
        prop.add(pine);

        const peakH = 16 + ((i * 9) % 18);
        const peak = new THREE.Mesh(
          new THREE.ConeGeometry(10, peakH, 4),
          new THREE.MeshStandardMaterial({ color: 0x9bb7d4, roughness: 0.8 })
        );
        peak.position.set(side * (sideOffset + 15), peakH / 2 - 0.5, 0);
        prop.add(peak);
      }

      prop.position.z = z;
      worldGroup.add(prop);
      movingProps.push(prop);
    });
  }

  construirPorticosCorrida(roadWidth);
  criarClima(cityCfg.weather);
  resetarTrafego();
  document.getElementById('cityBadge').textContent = `${cityCfg.nome} • ${trackCfg.nome}`;
  document.getElementById('citySub').textContent = cityCfg.sub;
  atualizarEstatisticasUI();
}

// ==========================================
// 6. HELPERS DE CARROS 3D GEOMÉTRICOS (FACETADOS)
// ==========================================
function criarPerfilExtrudado(pts, width, mat, bevelSize = 0.05) {
  const shape = new THREE.Shape();
  shape.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) shape.lineTo(pts[i][0], pts[i][1]);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: width,
    bevelEnabled: true,
    bevelThickness: bevelSize,
    bevelSize: bevelSize,
    bevelSegments: 1, // Chanfro reto geométrico
  });
  geo.translate(0, 0, -width / 2);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, mat);
}

function adicionarParaLamasGeometricos(group, mat, halfWidth, yPos, frontZ, rearZ, flareW = 0.14) {
  const archPts = [[-0.56, -0.10], [-0.36, 0.24], [0.36, 0.24], [0.56, -0.10], [0.42, -0.12], [0.28, 0.12], [-0.28, 0.12], [-0.42, -0.12]];
  [frontZ, rearZ].forEach((zPos) => {
    [-1, 1].forEach((side) => {
      const fender = criarPerfilExtrudado(archPts, flareW, mat, 0.015);
      fender.position.set(side * (halfWidth + flareW * 0.35), yPos, zPos);
      group.add(fender);
    });
  });
}

function adicionarDifusorGeometrico(group, mat, width, yPos, zPos) {
  const base = new THREE.Mesh(new THREE.BoxGeometry(width, 0.16, 0.34), mat);
  base.position.set(0, yPos, zPos);
  group.add(base);
  const finCount = 4;
  for (let i = 0; i < finCount; i++) {
    const t = (i / (finCount - 1)) - 0.5;
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.22, 0.40), mat);
    fin.position.set(t * (width * 0.72), yPos - 0.02, zPos - 0.04);
    group.add(fin);
  }
}

// ==========================================
// 7. SISTEMA DE TRÁFEGO GEOMÉTRICO (ATÉ 10 NPCs)
// ==========================================
const trafficGroup = new THREE.Group();
scene.add(trafficGroup);
const trafficCars = [];
const MAX_TRAFFIC = 10;
const NPC_COLORS = [0xe8ecf5, 0x2b3648, 0xd62828, 0x1d6fe8, 0xf2a900, 0x3b8f6e, 0x777b88, 0xa83279, 0x2d8a8a, 0xd4d4d4];
const npcHeadMat = new THREE.MeshBasicMaterial({ color: 0xfff5d6 });
const npcTailMat = new THREE.MeshBasicMaterial({ color: 0xff1122 });
const npcGlassMat = new THREE.MeshPhysicalMaterial({ color: 0x0a0e18, roughness: 0.08, metalness: 0.25, clearcoat: 1.0, flatShading: true });
const npcTireMat = new THREE.MeshStandardMaterial({ color: 0x111216, roughness: 0.85, flatShading: true });

function criarCarroNPC(index) {
  const g = new THREE.Group();
  const isVan = index % 3 === 0;
  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: NPC_COLORS[index % NPC_COLORS.length],
    metalness: 0.65,
    roughness: 0.26,
    clearcoat: 0.75,
    flatShading: true,
  });

  const bodyL = isVan ? 4.65 : 4.25;
  if (isVan) {
    const vanPts = [[-2.32, 0.34], [2.32, 0.34], [2.32, 0.84], [1.75, 1.54], [-2.18, 1.54], [-2.32, 1.24]];
    g.add(criarPerfilExtrudado(vanPts, 1.76, bodyMat, 0.04));
    const winPts = [[0.6, 0.94], [1.95, 0.94], [1.62, 1.46], [0.6, 1.46]];
    g.add(criarPerfilExtrudado(winPts, 1.62, npcGlassMat, 0.015));
  } else {
    const sedanPts = [[-2.12, 0.32], [2.14, 0.32], [2.04, 0.66], [1.08, 0.84], [0.40, 1.26], [-0.95, 1.26], [-1.68, 0.88], [-2.12, 0.82]];
    g.add(criarPerfilExtrudado(sedanPts, 1.78, bodyMat, 0.04));
    const glassPts = [[-1.42, 0.86], [0.95, 0.86], [0.36, 1.23], [-0.92, 1.23]];
    g.add(criarPerfilExtrudado(glassPts, 1.52, npcGlassMat, 0.015));
  }

  [-0.64, 0.64].forEach((x) => {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.11, 0.08), npcHeadMat);
    hl.position.set(x, 0.60, bodyL / 2 + 0.02);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.11, 0.08), npcTailMat);
    tl.position.set(x, 0.68, -bodyL / 2 - 0.02);
    g.add(hl, tl);
  });

  [[-0.92, 0.34, 1.32], [0.92, 0.34, 1.32], [-0.92, 0.34, -1.32], [0.92, 0.34, -1.32]].forEach(([x, y, z]) => {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.24, 12), npcTireMat);
    w.rotation.z = Math.PI / 2;
    w.position.set(x, y, z);
    g.add(w);
  });

  return { mesh: g, laneX: 0, z: 50, speed: 20, passed: false, length: bodyL };
}

for (let i = 0; i < MAX_TRAFFIC; i++) {
  const npc = criarCarroNPC(i);
  trafficGroup.add(npc.mesh);
  trafficCars.push(npc);
}

function reposicionarNPC(npc, minZ = 115, maxZ = 210) {
  const diff = DIFFICULTIES[config.difficulty] || DIFFICULTIES.medio;
  const lane = currentLanes[Math.floor(Math.random() * currentLanes.length)];
  npc.laneX = lane;
  npc.z = minZ + Math.random() * (maxZ - minZ);
  npc.mesh.position.x = lane + curveOffsetAt(npc.z);
  npc.mesh.position.z = npc.z;
  npc.speed = diff.npcSpeedMin + Math.random() * (diff.npcSpeedMax - diff.npcSpeedMin);
  npc.passed = false;
}

function resetarTrafego() {
  const diff = DIFFICULTIES[config.difficulty] || DIFFICULTIES.medio;
  const startZ = (config.gameMode === 'race') ? 75 : 38;
  trafficCars.forEach((npc, i) => {
    const active = i < diff.trafficCount;
    npc.mesh.visible = active;
    const lane = currentLanes[i % currentLanes.length];
    npc.laneX = lane;
    npc.z = startZ + i * 26;
    npc.mesh.position.set(lane + curveOffsetAt(npc.z), 0, npc.z);
    npc.speed = diff.npcSpeedMin + ((i % 4) / 3) * (diff.npcSpeedMax - diff.npcSpeedMin);
    npc.passed = false;
  });
  trafficGroup.visible = driving && config.trafficOn;
}

// ==========================================
// 8. RIVAIS DE CORRIDA GEOMÉTRICOS (5 CARROS IA)
// ==========================================
const rivalsGroup = new THREE.Group();
scene.add(rivalsGroup);
const rivalCars = [];

const RIVAL_PROFILES = [
  { nome: 'Kazuo GTR', color: 0x0088ff, neon: 0x00f0ff, skill: 1.00 },
  { nome: 'Luna Viper', color: 0x9900ff, neon: 0xff00aa, skill: 0.96 },
  { nome: 'Dante V8', color: 0xff5500, neon: 0xffaa00, skill: 0.92 },
  { nome: 'Rico Apex', color: 0x00d977, neon: 0x39ff14, skill: 0.88 },
  { nome: 'Sora Drift', color: 0xf2f4f8, neon: 0x00d9ff, skill: 0.84 },
];

const rivalCarbonMat = new THREE.MeshStandardMaterial({ color: 0x121318, metalness: 0.55, roughness: 0.30, flatShading: true });
const rivalGlassMat = new THREE.MeshPhysicalMaterial({ color: 0x060912, roughness: 0.06, metalness: 0.25, clearcoat: 1.0, flatShading: true });
const rivalTailMat = new THREE.MeshBasicMaterial({ color: 0xff0044 });
const rivalHeadMat = new THREE.MeshBasicMaterial({ color: 0xe8fbff });
const rivalRimMat = new THREE.MeshStandardMaterial({ color: 0xd9e0ec, metalness: 0.9, roughness: 0.2, flatShading: true });
const rivalFlameGeo = new THREE.ConeGeometry(0.11, 0.95, 6);
rivalFlameGeo.rotateX(-Math.PI / 2);
const rivalFlameMat = new THREE.MeshBasicMaterial({ color: 0x00f0ff, transparent: true, opacity: 0.92 });

function criarCarroRival(profile) {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: profile.color,
    metalness: 0.88,
    roughness: 0.18,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    flatShading: true,
  });

  // Carroceria esportiva geométrica afiada em cunha
  const bodyPts = [[-2.24, 0.28], [2.28, 0.25], [2.20, 0.52], [1.18, 0.78], [0.36, 1.18], [-0.88, 1.18], [-1.80, 0.84], [-2.24, 0.80]];
  g.add(criarPerfilExtrudado(bodyPts, 1.88, bodyMat, 0.05));

  const cabPts = [[-1.56, 0.82], [0.96, 0.80], [0.34, 1.16], [-0.86, 1.16]];
  g.add(criarPerfilExtrudado(cabPts, 1.46, rivalGlassMat, 0.02));

  adicionarParaLamasGeometricos(g, bodyMat, 0.94, 0.54, 1.38, -1.38, 0.14);

  // Splitter angular + Difusor com aletas
  const split = new THREE.Mesh(new THREE.BoxGeometry(2.08, 0.07, 0.46), rivalCarbonMat);
  split.position.set(0, 0.25, 2.18);
  g.add(split);
  adicionarDifusorGeometrico(g, rivalCarbonMat, 1.94, 0.34, -2.14);

  // Aerofólio GT geométrico
  const wing = new THREE.Mesh(new THREE.BoxGeometry(2.08, 0.06, 0.36), rivalCarbonMat);
  wing.position.set(0, 1.22, -2.06);
  g.add(wing);
  [-0.58, 0.58].forEach((x) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.38, 0.2), rivalCarbonMat);
    leg.position.set(x, 1.00, -2.04);
    g.add(leg);
  });

  // Faróis LED angulares e Barra Traseira LED
  [-0.70, 0.70].forEach((x) => {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.08, 0.09), rivalHeadMat);
    hl.position.set(x, 0.56, 2.27);
    hl.rotation.z = x > 0 ? 0.12 : -0.12;
    g.add(hl);
  });
  const tl = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.09, 0.08), rivalTailMat);
  tl.position.set(0, 0.72, -2.28);
  g.add(tl);

  const neon = new THREE.Mesh(
    new THREE.PlaneGeometry(1.55, 3.4),
    new THREE.MeshBasicMaterial({ color: profile.neon, side: THREE.DoubleSide, transparent: true, opacity: 0.45 })
  );
  neon.rotation.x = Math.PI / 2;
  neon.position.set(0, 0.16, 0);
  g.add(neon);

  const flames = [];
  [-0.52, 0.52].forEach((x) => {
    const f = new THREE.Mesh(rivalFlameGeo, rivalFlameMat);
    f.position.set(x, 0.36, -2.6);
    f.visible = false;
    g.add(f);
    flames.push(f);
  });

  const wheels = [];
  [[-1.00, 0.36, 1.38], [1.00, 0.36, 1.38], [-1.00, 0.36, -1.38], [1.00, 0.36, -1.38]].forEach(([x, y, z]) => {
    const wg = new THREE.Group();
    wg.position.set(x, y, z);
    const t = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.28, 12), npcTireMat);
    t.rotation.z = Math.PI / 2;
    const r = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.3, 6), rivalRimMat);
    r.rotation.z = Math.PI / 2;
    wg.add(t, r);
    g.add(wg);
    wheels.push(wg);
  });

  return {
    nome: profile.nome,
    skill: profile.skill,
    mesh: g,
    wheels,
    flames,
    dist: 0,
    speed: 0,
    x: 0,
    targetX: 0,
    laneCooldown: 0,
    nosTimer: 0,
    nosCooldown: 2,
    finished: false,
    finishTime: null,
  };
}

RIVAL_PROFILES.forEach((p) => {
  const r = criarCarroRival(p);
  rivalsGroup.add(r.mesh);
  rivalCars.push(r);
});
rivalsGroup.visible = false;

// Faíscas de colisão
const sparkParticles = [];
const sparkGeo = new THREE.BoxGeometry(0.12, 0.12, 0.35);
const sparkMat = new THREE.MeshBasicMaterial({ color: 0xffcc22 });

function spawnSparks(x, z) {
  for (let i = 0; i < 18; i++) {
    const s = new THREE.Mesh(sparkGeo, sparkMat);
    s.position.set(x, 0.65, z);
    s.userData = {
      vx: (Math.random() - 0.5) * 14,
      vy: 3 + Math.random() * 7,
      vz: (Math.random() - 0.5) * 12,
      life: 0.45,
    };
    scene.add(s);
    sparkParticles.push(s);
  }
}

// ==========================================
// 9. CARROS DO JOGADOR GEOMÉTRICOS (6 MODELOS + GLB)
// ==========================================
const carRoot = new THREE.Group();
scene.add(carRoot);

const proceduralCarContainer = new THREE.Group();
carRoot.add(proceduralCarContainer);

const customModelContainer = new THREE.Group();
carRoot.add(customModelContainer);

// Pintura lisa para modelos .GLB importados
const paintMaterial = new THREE.MeshPhysicalMaterial({
  color: new THREE.Color(config.paintColor),
  metalness: 0.88, roughness: 0.16, clearcoat: 1.0, clearcoatRoughness: 0.04,
});
// Pintura facetada geométrica para os 6 carros internos
const geoPaintMaterial = new THREE.MeshPhysicalMaterial({
  color: new THREE.Color(config.paintColor),
  metalness: 0.88, roughness: 0.16, clearcoat: 1.0, clearcoatRoughness: 0.04,
  flatShading: true,
});
const carbonMat = new THREE.MeshStandardMaterial({ color: 0x13151c, metalness: 0.52, roughness: 0.30, flatShading: true });
const glassMat = new THREE.MeshPhysicalMaterial({ color: 0x050810, metalness: 0.15, roughness: 0.04, clearcoat: 1.0, clearcoatRoughness: 0.03, flatShading: true });
const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f4, metalness: 0.96, roughness: 0.1, flatShading: true });
const tireMat = new THREE.MeshStandardMaterial({ color: 0x111216, roughness: 0.88, metalness: 0.08, flatShading: true });
const discMat = new THREE.MeshStandardMaterial({ color: 0x8b93a2, metalness: 0.88, roughness: 0.25, flatShading: true });
const caliperMat = new THREE.MeshStandardMaterial({ color: 0xff1e38, metalness: 0.55, roughness: 0.3, flatShading: true });
const headlightMat = new THREE.MeshBasicMaterial({ color: 0xe6faff });
const taillightMat = new THREE.MeshBasicMaterial({ color: 0xff0033 });
const brakeGlowMat = new THREE.MeshBasicMaterial({ color: 0xff2244, transparent: true, opacity: 0.0 });

const rimMaterials = {
  stock: new THREE.MeshStandardMaterial({ color: 0xd8dee8, metalness: 0.92, roughness: 0.18, flatShading: true }),
  dourada: new THREE.MeshStandardMaterial({ color: 0xe6b83e, metalness: 0.94, roughness: 0.2, flatShading: true }),
  preta: new THREE.MeshStandardMaterial({ color: 0x161820, metalness: 0.7, roughness: 0.32, flatShading: true }),
};

// Underglow limpo e equilibrado (sem clarão branco estourado no asfalto)
const neonLight = new THREE.PointLight(config.neonColor, 3.0, 6.8, 1.8);
neonLight.position.set(0, 0.26, 0);
carRoot.add(neonLight);

const neonMat = new THREE.MeshBasicMaterial({ color: config.neonColor, side: THREE.DoubleSide, transparent: true, opacity: 0.45 });
const neonStrip = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 3.5), neonMat);
neonStrip.rotation.x = Math.PI / 2;
neonStrip.position.set(0, 0.15, 0);
carRoot.add(neonStrip);

// Chamas de Nitro + Flashes de Backfire
const nosFlames = [];
const backfireFlames = [];
const flameGeo = new THREE.ConeGeometry(0.12, 1.0, 6);
flameGeo.rotateX(-Math.PI / 2);
const flameMat = new THREE.MeshBasicMaterial({ color: 0x00f0ff, transparent: true, opacity: 0.94 });
const bfGeo = new THREE.ConeGeometry(0.14, 0.65, 6);
bfGeo.rotateX(-Math.PI / 2);
const bfMat = new THREE.MeshBasicMaterial({ color: 0xff6a00, transparent: true, opacity: 0.95 });

[-0.55, 0.55].forEach((x) => {
  const flame = new THREE.Mesh(flameGeo, flameMat);
  flame.position.set(x, 0.36, -2.62);
  flame.visible = false;
  carRoot.add(flame);
  nosFlames.push(flame);

  const bf = new THREE.Mesh(bfGeo, bfMat);
  bf.position.set(x, 0.36, -2.48);
  bf.visible = false;
  carRoot.add(bf);
  backfireFlames.push(bf);
});

let activeChassiGroup = null;
let spoilerDucktail = null;
let spoilerGT = null;
let wheelSpins = [];
let frontSteerPivots = [];
let rimMeshes = [];
let backfireTimer = 0;

function dispararBackfire() {
  backfireTimer = 0.14;
  sound.playBackfire();
}

function criarRodasDetalhadas(wheelLayout, radius = 0.38, width = 0.32) {
  wheelLayout.forEach(({ pos, front }) => {
    const steerPivot = new THREE.Group();
    steerPivot.position.set(...pos);

    const sideSign = pos[0] >= 0 ? 1 : -1;
    const caliper = new THREE.Mesh(new THREE.BoxGeometry(0.08, radius * 0.42, radius * 0.32), caliperMat);
    caliper.position.set(sideSign * 0.04, 0.05, front ? -radius * 0.34 : radius * 0.34);
    steerPivot.add(caliper);

    const spinGroup = new THREE.Group();
    // Pneu com facetas geométricas sutis (16 lados)
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, width, 16), tireMat);
    tire.rotation.z = Math.PI / 2;
    spinGroup.add(tire);

    // Disco de freio octogonal
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.56, radius * 0.56, width * 0.35, 12), discMat);
    disc.rotation.z = Math.PI / 2;
    spinGroup.add(disc);

    // Aro externo geométrico dodecagonal
    const rimRing = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.68, radius * 0.68, width + 0.015, 12, 1, true), rimMaterials[config.wheel]);
    rimRing.rotation.z = Math.PI / 2;
    spinGroup.add(rimRing);
    rimMeshes.push(rimRing);

    // Cubo central hexagonal + 6 raios geométricos em estrela
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.20, radius * 0.20, width + 0.032, 6), rimMaterials[config.wheel]);
    hub.rotation.z = Math.PI / 2;
    spinGroup.add(hub);
    rimMeshes.push(hub);

    for (let k = 0; k < 6; k++) {
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(width + 0.025, radius * 1.24, 0.05), rimMaterials[config.wheel]);
      spoke.rotation.x = (k / 6) * Math.PI;
      spinGroup.add(spoke);
      rimMeshes.push(spoke);
    }

    steerPivot.add(spinGroup);
    proceduralCarContainer.add(steerPivot);
    wheelSpins.push(spinGroup);
    if (front) frontSteerPivots.push(steerPivot);
  });
}

function construirCarroProcedural(type) {
  proceduralCarContainer.clear();
  wheelSpins = []; frontSteerPivots = []; rimMeshes = [];
  spoilerDucktail = null; spoilerGT = null;

  const chassi = new THREE.Group();
  proceduralCarContainer.add(chassi);
  activeChassiGroup = chassi;

  const addBox = (w, h, d, mat, x, y, z, rx = 0, ry = 0, rz = 0) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z); m.rotation.set(rx, ry, rz);
    chassi.add(m);
    return m;
  };

  let wheelLayout = [
    { pos: [-1.02, 0.38, 1.38], front: true },
    { pos: [1.02, 0.38, 1.38], front: true },
    { pos: [-1.02, 0.38, -1.38], front: false },
    { pos: [1.02, 0.38, -1.38], front: false },
  ];
  let wheelR = 0.38, wheelW = 0.32;
  let rearZ = -2.24, mirrorX = 1.04, mirrorY = 0.92;

  if (type === 'jdm' || type === 'drift') {
    const w = type === 'drift' ? 2.02 : 1.88;
    const bodyPts = [[-2.26, 0.28], [2.28, 0.26], [2.22, 0.56], [1.26, 0.82], [0.46, 1.24], [-0.88, 1.24], [-1.78, 0.88], [-2.26, 0.84]];
    chassi.add(criarPerfilExtrudado(bodyPts, w, geoPaintMaterial, 0.05));

    const cabPts = [[-1.56, 0.84], [1.02, 0.83], [0.42, 1.21], [-0.86, 1.21]];
    chassi.add(criarPerfilExtrudado(cabPts, 1.48, glassMat, 0.02));

    // Para-lamas alargados geométricos (widebody)
    adicionarParaLamasGeometricos(chassi, geoPaintMaterial, w / 2, 0.54, 1.38, -1.38, type === 'drift' ? 0.20 : 0.14);

    // Capô com vincos geométricos + entrada de ar
    addBox(w - 0.36, 0.08, 1.28, type === 'drift' ? carbonMat : geoPaintMaterial, 0, 0.80, 1.48, 0.16);
    addBox(0.62, 0.08, 0.42, carbonMat, 0, 0.85, 1.36, 0.14);

    // Splitter angular + Grade frontal + Entradas laterais + Difusor com aletas
    addBox(w + 0.26, 0.07, 0.50, carbonMat, 0, 0.24, 2.18);
    addBox(1.42, 0.18, 0.12, carbonMat, 0, 0.42, 2.28);
    [-1, 1].forEach((s) => {
      addBox(0.14, 0.13, 2.38, carbonMat, s * (w / 2 + 0.08), 0.28, 0);
      // Tomada de ar lateral geométrica
      addBox(0.10, 0.28, 0.58, carbonMat, s * (w / 2 + 0.03), 0.58, -0.45, 0, s * 0.12, 0);
    });
    adicionarDifusorGeometrico(chassi, carbonMat, w + 0.06, 0.34, -2.18);

    // Faróis angulares LED + Barra traseira geométrica
    [-0.70, 0.70].forEach((x) => addBox(0.48, 0.09, 0.09, headlightMat, x, 0.58, 2.29, 0, 0, x > 0 ? 0.10 : -0.10));
    addBox(1.78, 0.10, 0.09, taillightMat, 0, 0.75, -2.29);
    addBox(1.84, 0.16, 0.10, brakeGlowMat, 0, 0.75, -2.30);

    if (type === 'drift') {
      wheelLayout.forEach((wl) => (wl.pos[0] *= 1.07));
      mirrorX = 1.10;
    }
  } else if (type === 'muscle') {
    const bodyPts = [[-2.40, 0.32], [2.42, 0.32], [2.36, 0.74], [1.28, 0.88], [0.46, 1.30], [-0.96, 1.30], [-1.78, 0.90], [-2.40, 0.88]];
    chassi.add(criarPerfilExtrudado(bodyPts, 1.94, geoPaintMaterial, 0.05));
    const cabPts = [[-1.54, 0.88], [1.04, 0.88], [0.42, 1.27], [-0.94, 1.27]];
    chassi.add(criarPerfilExtrudado(cabPts, 1.56, glassMat, 0.02));
    adicionarParaLamasGeometricos(chassi, geoPaintMaterial, 0.97, 0.58, 1.40, -1.40, 0.15);

    // Blower V8 geométrico cromado + louvers traseiros
    addBox(0.58, 0.28, 0.88, chromeMat, 0, 1.00, 1.35);
    addBox(0.54, 0.13, 0.14, taillightMat, 0, 1.11, 1.79);
    for (let lv = 0; lv < 3; lv++) {
      addBox(1.24, 0.05, 0.16, carbonMat, 0, 1.20 - lv * 0.10, -1.10 - lv * 0.22, -0.45);
    }
    addBox(1.94, 0.24, 0.14, carbonMat, 0, 0.60, 2.41);
    adicionarDifusorGeometrico(chassi, carbonMat, 1.90, 0.36, -2.32);

    [-0.72, 0.72].forEach((x) => addBox(0.36, 0.14, 0.10, headlightMat, x, 0.62, 2.43));
    [-0.64, 0.64].forEach((x) => addBox(0.58, 0.13, 0.09, taillightMat, x, 0.73, -2.42));
    addBox(1.88, 0.18, 0.10, brakeGlowMat, 0, 0.73, -2.43);

    wheelR = 0.42; wheelW = 0.35;
    wheelLayout.forEach((wl) => { wl.pos[1] = 0.42; wl.pos[0] *= 1.04; });
    rearZ = -2.38; mirrorX = 1.08; mirrorY = 0.96;
  } else if (type === 'hyper') {
    // Estilo supercarro geométrico em cunha extrema (Lamborghini / Stealth)
    const bodyPts = [[-2.32, 0.24], [2.36, 0.22], [2.22, 0.46], [1.14, 0.70], [0.34, 1.06], [-0.70, 1.06], [-1.76, 0.78], [-2.32, 0.74]];
    chassi.add(criarPerfilExtrudado(bodyPts, 2.02, geoPaintMaterial, 0.05));
    const cabPts = [[-1.40, 0.72], [0.96, 0.70], [0.32, 1.04], [-0.68, 1.04]];
    chassi.add(criarPerfilExtrudado(cabPts, 1.34, glassMat, 0.02));
    adicionarParaLamasGeometricos(chassi, geoPaintMaterial, 1.01, 0.50, 1.38, -1.38, 0.16);

    // Tampa de motor traseira com louvers geométricos + tomadas laterais agressivas
    for (let lv = 0; lv < 4; lv++) {
      addBox(1.16, 0.05, 0.20, carbonMat, 0, 0.94 - lv * 0.06, -0.96 - lv * 0.28, -0.18);
    }
    [-1, 1].forEach((s) => {
      addBox(0.20, 0.34, 0.85, carbonMat, s * 1.04, 0.52, -0.35, 0, s * 0.18, 0);
    });
    addBox(2.24, 0.07, 0.58, carbonMat, 0, 0.22, 2.24);
    adicionarDifusorGeometrico(chassi, carbonMat, 2.08, 0.30, -2.24);

    [-0.76, 0.76].forEach((x) => addBox(0.50, 0.06, 0.26, headlightMat, x, 0.54, 2.22, 0.20, 0, x > 0 ? 0.16 : -0.16));
    addBox(1.96, 0.07, 0.08, taillightMat, 0, 0.66, -2.35);
    addBox(2.00, 0.12, 0.10, brakeGlowMat, 0, 0.66, -2.36);

    wheelLayout.forEach((wl) => (wl.pos[0] *= 1.08));
    rearZ = -2.30; mirrorX = 1.12; mirrorY = 0.78;
  } else if (type === 'cyber') {
    // SUV/Picape Poligonal Extrema (linhas retas afiadas)
    const bodyPts = [[-2.44, 0.40], [2.44, 0.40], [2.42, 0.96], [0.55, 1.66], [-0.85, 1.66], [-2.44, 1.18]];
    chassi.add(criarPerfilExtrudado(bodyPts, 2.02, geoPaintMaterial, 0.03));
    const cabPts = [[-1.58, 1.14], [1.26, 1.06], [0.52, 1.60], [-0.82, 1.60]];
    chassi.add(criarPerfilExtrudado(cabPts, 1.86, glassMat, 0.015));
    adicionarParaLamasGeometricos(chassi, carbonMat, 1.02, 0.66, 1.52, -1.52, 0.18);

    // Barra de LED frontal e traseira de ponta a ponta
    addBox(2.06, 0.09, 0.10, headlightMat, 0, 0.98, 2.47);
    addBox(2.06, 0.09, 0.10, taillightMat, 0, 1.16, -2.47);
    addBox(2.08, 0.15, 0.11, brakeGlowMat, 0, 1.16, -2.48);
    adicionarDifusorGeometrico(chassi, carbonMat, 1.98, 0.44, -2.36);

    wheelR = 0.48; wheelW = 0.38;
    wheelLayout = [
      { pos: [-1.10, 0.48, 1.52], front: true },
      { pos: [1.10, 0.48, 1.52], front: true },
      { pos: [-1.10, 0.48, -1.52], front: false },
      { pos: [1.10, 0.48, -1.52], front: false },
    ];
    rearZ = -2.42; mirrorX = 1.12; mirrorY = 1.18;
  } else if (type === 'f1') {
    const nosePts = [[-2.36, 0.24], [2.48, 0.22], [2.42, 0.42], [0.68, 0.62], [-0.46, 0.98], [-1.82, 0.66], [-2.36, 0.54]];
    chassi.add(criarPerfilExtrudado(nosePts, 0.78, geoPaintMaterial, 0.03));
    // Sidepods geométricos chanfrados
    [-1, 1].forEach((s) => {
      const podPts = [[-1.25, 0.26], [0.75, 0.26], [0.55, 0.62], [-1.05, 0.58]];
      const pod = criarPerfilExtrudado(podPts, 0.44, geoPaintMaterial, 0.02);
      pod.position.set(s * 0.62, 0, -0.20);
      chassi.add(pod);
      addBox(0.36, 0.24, 0.10, carbonMat, s * 0.62, 0.44, 0.45);
    });
    // Asa dianteira dupla com endplates geométricos
    addBox(2.18, 0.06, 0.52, carbonMat, 0, 0.21, 2.40);
    [-1.09, 1.09].forEach((x) => addBox(0.05, 0.24, 0.56, geoPaintMaterial, x, 0.30, 2.40));
    // Cockpit / Halo geométrico
    addBox(0.56, 0.22, 0.84, glassMat, 0, 0.70, -0.10);
    addBox(0.08, 0.24, 0.08, carbonMat, 0, 0.78, 0.32, 0.35);
    adicionarDifusorGeometrico(chassi, carbonMat, 1.24, 0.28, -2.30);

    addBox(0.22, 0.14, 0.08, taillightMat, 0, 0.46, -2.39);
    addBox(0.26, 0.18, 0.10, brakeGlowMat, 0, 0.46, -2.40);
    wheelR = 0.40; wheelW = 0.42;
    wheelLayout = [
      { pos: [-1.08, 0.40, 1.65], front: true },
      { pos: [1.08, 0.40, 1.65], front: true },
      { pos: [-1.12, 0.40, -1.55], front: false },
      { pos: [1.12, 0.40, -1.55], front: false },
    ];
    rearZ = -2.35; mirrorX = 0.72; mirrorY = 0.74;
  }

  // Retrovisores geométricos angulares
  if (type !== 'f1') {
    [-1, 1].forEach((s) => {
      addBox(0.26, 0.09, 0.15, geoPaintMaterial, s * mirrorX, mirrorY, 0.55, 0, s * -0.18, 0);
    });
  }

  // Escapamentos duplos hexagonais cromados
  [-0.55, 0.55].forEach((x) => {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.088, 0.34, 6), chromeMat);
    pipe.rotation.x = Math.PI / 2;
    pipe.position.set(x, 0.34, rearZ - 0.02);
    chassi.add(pipe);
  });

  // Aerofólios geométricos
  const spoilerY = type === 'cyber' ? 1.44 : type === 'hyper' ? 0.80 : type === 'f1' ? 0.84 : 0.94;
  const spoilerZ = rearZ + 0.14;
  spoilerDucktail = addBox(1.88, 0.16, 0.28, geoPaintMaterial, 0, spoilerY, spoilerZ, 0.45);

  spoilerGT = new THREE.Group();
  const wingBlade = new THREE.Mesh(new THREE.BoxGeometry(2.08, 0.06, 0.38), carbonMat);
  wingBlade.position.set(0, spoilerY + 0.34, spoilerZ);
  wingBlade.rotation.x = 0.12;
  spoilerGT.add(wingBlade);
  [-0.58, 0.58].forEach((x) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.42, 0.22), carbonMat);
    leg.position.set(x, spoilerY + 0.12, spoilerZ + 0.05);
    spoilerGT.add(leg);
  });
  [-1.04, 1.04].forEach((x) => {
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.26, 0.48), carbonMat);
    plate.position.set(x, spoilerY + 0.34, spoilerZ);
    spoilerGT.add(plate);
  });
  chassi.add(spoilerGT);

  criarRodasDetalhadas(wheelLayout, wheelR, wheelW);
}

const smokeParticles = [];
const smokeGeo = new THREE.SphereGeometry(0.22, 6, 6);
const smokeMat = new THREE.MeshBasicMaterial({ color: 0xcfd6e6, transparent: true, opacity: 0.45 });

function spawnDriftSmoke(worldX, worldZ) {
  const p = new THREE.Mesh(smokeGeo, smokeMat.clone());
  p.position.set(worldX + (Math.random() - 0.5) * 0.2, 0.22, worldZ);
  p.userData = { life: 0.52, maxLife: 0.52 };
  scene.add(p);
  smokeParticles.push(p);
}

// ==========================================
// 10. CARREGADOR .GLB 100% OFFLINE E TUNAGEM
// ==========================================
const gltfLoader = new GLTFLoader();
const dracoLoader = new DRACOLoader();
dracoLoader.setDecoderPath('./draco/');
gltfLoader.setDRACOLoader(dracoLoader);

let customPaintMeshes = [];
const modelNameEl = document.getElementById('modelName');

function selecionarCarro(carId) {
  config.carId = carId;
  sound.applyCarTimbre(carId);
  if (GLB_SLOTS[carId]) {
    carregarModeloGLB(GLB_SLOTS[carId].url, GLB_SLOTS[carId].nome, carId);
    return;
  }
  customModelContainer.clear();
  customPaintMeshes = [];
  proceduralCarContainer.visible = true;
  construirCarroProcedural(CAR_NAMES[carId] ? carId : 'jdm');
  modelNameEl.textContent = CAR_NAMES[carId] || 'JDM Coupé';
  atualizarBotoesCarros();
  aplicarTunagem();
}

function carregarModeloGLB(url, nomeExibicao, carId = 'custom') {
  modelNameEl.textContent = 'Carregando...';
  gltfLoader.load(
    url,
    (gltf) => {
      customModelContainer.clear();
      customPaintMeshes = [];
      const model = gltf.scene;
      const box = new THREE.Box3().setFromObject(model);
      const size = box.getSize(new THREE.Vector3());
      const maxDim = Math.max(size.x, size.z) || 1;
      model.scale.setScalar(4.4 / maxDim);

      const scaledBox = new THREE.Box3().setFromObject(model);
      const center = scaledBox.getCenter(new THREE.Vector3());
      model.position.x -= center.x;
      model.position.z -= center.z;
      model.position.y -= scaledBox.min.y;

      model.traverse((obj) => {
        if (obj.isMesh) {
          const n = obj.name.toLowerCase();
          if (n.includes('body') || n.includes('paint') || n.includes('lataria') || n.includes('carpaint')) {
            customPaintMeshes.push(obj);
          }
        }
      });

      customModelContainer.add(model);
      customModelContainer.rotation.y = config.modelRotY || 0;
      proceduralCarContainer.visible = false;
      config.carId = carId;
      modelNameEl.textContent = nomeExibicao;
      atualizarBotoesCarros();
      aplicarTunagem();
    },
    undefined,
    () => {
      modelNameEl.textContent = 'Arquivo não achado';
      setTimeout(() => {
        if (customModelContainer.children.length === 0) selecionarCarro('jdm');
      }, 1300);
    }
  );
}

function atualizarBotoesCarros() {
  document.querySelectorAll('#builtInCars .opt-btn, #glbCars .opt-btn').forEach((b) => {
    b.classList.toggle('selected', b.dataset.car === config.carId);
  });
}

function aplicarQualidadeGrafica() {
  const gfx = GFX_PRESETS[config.graphics] || GFX_PRESETS.ultra;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, gfx.maxDpr));
  renderer.setSize(window.innerWidth, window.innerHeight);
  composer.setSize(window.innerWidth, window.innerHeight);
  bloomPass.strength = gfx.bloom;
  if (roadMaterialRef) roadMaterialRef.bumpScale = gfx.bump;
  document.getElementById('gfxSub').textContent = gfx.label;
  document.querySelectorAll('#gfxGroup .opt-btn').forEach((b) => {
    b.classList.toggle('selected', b.dataset.gfx === config.graphics);
  });
  salvarConfig();
}

function aplicarTunagem() {
  [paintMaterial, geoPaintMaterial].forEach((mat) => {
    mat.color.set(config.paintColor);
    if (config.finish === 'metalico') {
      mat.metalness = 0.88; mat.roughness = 0.16; mat.clearcoat = 1.0;
    } else if (config.finish === 'fosco') {
      mat.metalness = 0.25; mat.roughness = 0.68; mat.clearcoat = 0.05;
    } else if (config.finish === 'cromado') {
      mat.metalness = 1.0; mat.roughness = 0.04; mat.clearcoat = 1.0;
    }
  });
  customPaintMeshes.forEach((m) => (m.material = paintMaterial));

  neonLight.visible = config.neonOn;
  neonStrip.visible = config.neonOn;
  neonLight.color.set(config.neonColor);
  neonMat.color.set(config.neonColor);

  if (spoilerDucktail) spoilerDucktail.visible = config.spoiler === 'ducktail';
  if (spoilerGT) spoilerGT.visible = config.spoiler === 'gt';

  const chosenRimMat = rimMaterials[config.wheel] || rimMaterials.dourada;
  rimMeshes.forEach((m) => (m.material = chosenRimMat));

  if (activeChassiGroup) activeChassiGroup.position.y = config.suspension;
  customModelContainer.position.y = config.suspension;
  customModelContainer.rotation.y = config.modelRotY || 0;

  salvarConfig();
}

// ==========================================
// 11. ECONOMIA, LOJA, PEÇAS E CÓDIGO 33554466
// ==========================================
function formatMoney(v) {
  return `$${Math.round(v).toLocaleString('pt-BR')}`;
}

function getUpgradeStats() {
  const u = config.upgrades;
  return {
    maxSpeedMult: 1 + (u.engine - 1) * 0.065,
    accelMult: 1 + (u.turbo - 1) * 0.095,
    nosBoostAdd: (u.nitro - 1) * 3.5,
    nosDrainRate: Math.max(14, 26 - (u.nitro - 1) * 2.5),
    nosRegenBonus: 1 + (u.nitro - 1) * 0.18,
    steerMult: 1 + (u.tires - 1) * 0.075,
    curveGripMult: Math.max(0.42, 1 - (u.tires - 1) * 0.14),
    powerCV: 320 + (u.engine - 1) * 85 + (u.turbo - 1) * 65 + (u.nitro - 1) * 35 + (u.tires - 1) * 15,
  };
}

function atualizarDinheiroUI() {
  const txt = formatMoney(config.money);
  document.getElementById('moneyBadge').textContent = `💰 ${txt}`;
  document.getElementById('shopMoneyVal').textContent = txt;
  document.getElementById('powerRatingVal').textContent = `${getUpgradeStats().powerCV} cv`;
}

function renderizarLojaUpgrades() {
  const listEl = document.getElementById('upgradesList');
  listEl.innerHTML = UPGRADE_CATALOG.map((item) => {
    const lvl = config.upgrades[item.key] || 1;
    const isMax = lvl >= 5;
    const cost = isMax ? 0 : item.costs[lvl];
    const canAfford = config.money >= cost;
    const pips = [1, 2, 3, 4, 5].map((n) => `<div class="upg-pip ${n <= lvl ? 'filled' : ''}"></div>`).join('');
    const btnClass = isMax ? 'upg-btn maxed' : (canAfford ? 'upg-btn' : 'upg-btn cant-afford');
    const btnText = isMax ? 'MÁXIMO' : `${formatMoney(cost)}`;
    return `
      <div class="upgrade-card">
        <div class="upg-info">
          <div class="upg-title"><span>${item.icon}</span><span>${item.nome}</span><span style="color:#00f0ff;font-size:10px">Nv.${lvl}</span></div>
          <div class="upg-desc">${item.desc}</div>
          <div class="upg-bars">${pips}</div>
        </div>
        <button class="${btnClass}" data-upgrade="${item.key}">${btnText}</button>
      </div>
    `;
  }).join('');

  listEl.querySelectorAll('[data-upgrade]').forEach((btn) => {
    btn.addEventListener('click', () => {
      sound.init();
      const key = btn.dataset.upgrade;
      const item = UPGRADE_CATALOG.find((x) => x.key === key);
      if (!item) return;
      const lvl = config.upgrades[key] || 1;
      if (lvl >= 5) return;
      const cost = item.costs[lvl];
      if (config.money < cost) {
        mostrarToast('SALDO INSUFICIENTE!', 'crash');
        return;
      }
      config.money -= cost;
      config.upgrades[key] = lvl + 1;
      salvarConfig();
      sound.playCoin();
      mostrarToast(`${item.nome.toUpperCase()} NV.${lvl + 1}!`, 'gold');
      atualizarDinheiroUI();
      renderizarLojaUpgrades();
    });
  });
}

function resgatarCodigo() {
  sound.init();
  const inp = document.getElementById('redeemInput');
  const code = (inp.value || '').trim();
  if (code === VIP_CODE) {
    config.money += VIP_AMOUNT;
    salvarConfig();
    atualizarDinheiroUI();
    renderizarLojaUpgrades();
    sound.playCoin();
    mostrarToast(`CÓDIGO VIP: +${formatMoney(VIP_AMOUNT)}!`, 'gold');
    inp.value = '';
  } else {
    mostrarToast('CÓDIGO INVÁLIDO!', 'crash');
  }
}

// ==========================================
// 12. ESTADO DE DIREÇÃO E CORRIDA
// ==========================================
const input = { left: false, right: false, gas: false, drift: false, nos: false };
let driving = false;
let camMode = 'chase';

const driveState = {
  speed: 0, x: 0, yaw: 0, nos: 100, smokeTimer: 0,
  gear: 1, prevGas: false, crashCooldown: 0, crashShake: 0,
};

const raceState = {
  active: false,
  phase: 'idle',
  countdown: 3.4,
  lastBeep: 4,
  playerDist: 0,
  totalDist: 4000,
  elapsed: 0,
  topSpeed: 0,
  nearMisses: 0,
  position: 6,
};

const panel = document.getElementById('panel');
const driveHud = document.getElementById('driveHud');
const warpOverlay = document.getElementById('warpOverlay');
const raceBox = document.getElementById('raceBox');
const sideNotifyStack = document.getElementById('sideNotifyStack');
const curveBadge = document.getElementById('curveBadge');
const countdownOverlay = document.getElementById('countdownOverlay');
const countdownText = document.getElementById('countdownText');
const countdownSub = document.getElementById('countdownSub');
const cLight1 = document.getElementById('cLight1');
const cLight2 = document.getElementById('cLight2');
const cLight3 = document.getElementById('cLight3');
const resultModal = document.getElementById('resultModal');

const btnMenu = document.getElementById('btnMenu');
const btnDrive = document.getElementById('btnDrive');
const btnCam = document.getElementById('btnCam');
const speedValEl = document.getElementById('speedVal');
const gearBadgeEl = document.getElementById('gearBadge');
const nosFillEl = document.getElementById('nosFill');
const posValEl = document.getElementById('posVal');
const diffPillEl = document.getElementById('diffPill');
const raceDistLeftEl = document.getElementById('raceDistLeft');
const raceTimerEl = document.getElementById('raceTimer');
const raceProgFillEl = document.getElementById('raceProgFill');
const gapLineEl = document.getElementById('gapLine');
const hudToast = document.getElementById('hudToast');

let toastTimer = null;
function atualizarPosicaoLateralNotificacoes() {
  sideNotifyStack.classList.toggle('free-pos', !(driving && raceBox.classList.contains('active')));
}

function mostrarToast(texto, tipo = 'info') {
  atualizarPosicaoLateralNotificacoes();
  hudToast.textContent = texto;
  hudToast.classList.remove('crash', 'gold');
  if (tipo === 'crash') hudToast.classList.add('crash');
  if (tipo === 'gold') hudToast.classList.add('gold');
  hudToast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => hudToast.classList.remove('show'), 1100);
}

function formatarTempo(sec) {
  if (sec == null || !isFinite(sec)) return '--:--.-';
  const mins = Math.floor(sec / 60);
  const rem = sec % 60;
  const whole = Math.floor(rem);
  const tenths = Math.floor((rem - whole) * 10);
  return `${String(mins).padStart(2, '0')}:${String(whole).padStart(2, '0')}.${tenths}`;
}

function getRecordKey() {
  return `${config.city}_${config.track}_${config.raceDist}_${config.difficulty}`;
}

function atualizarEstatisticasUI() {
  document.getElementById('winsCount').textContent = config.wins || 0;
  const best = config.bestTimes[getRecordKey()];
  document.getElementById('bestTrackTime').textContent = best ? formatarTempo(best) : '--:--';
}

function prepararCorrida() {
  const diff = DIFFICULTIES[config.difficulty] || DIFFICULTIES.medio;
  raceState.active = true;
  raceState.phase = 'countdown';
  raceState.countdown = 3.2;
  raceState.lastBeep = 4;
  raceState.playerDist = 0;
  raceState.totalDist = Number(config.raceDist) || 4000;
  raceState.elapsed = 0;
  raceState.topSpeed = 0;
  raceState.nearMisses = 0;
  raceState.position = 6;

  currentCurve = 0;
  trackScrollDist = 0;
  aplicarCurvaturaMalhas();
  curveBadge.classList.remove('show');

  driveState.speed = 0;
  driveState.x = currentLanes[currentLanes.length - 1] * 0.35;
  driveState.yaw = 0;
  driveState.nos = 60;
  driveState.gear = 1;
  driveState.crashCooldown = 0;
  driveState.crashShake = 0;
  carRoot.position.set(driveState.x, 0, 0);
  carRoot.rotation.set(0, 0, 0);

  rivalCars.forEach((r, idx) => {
    const lane = currentLanes[idx % currentLanes.length];
    r.dist = 10 + (4 - idx) * 8;
    r.x = lane;
    r.targetX = lane;
    r.speed = 0;
    r.laneCooldown = 1.0 + Math.random() * 1.5;
    r.nosTimer = 0;
    r.nosCooldown = 3 + Math.random() * 4;
    r.finished = false;
    r.finishTime = null;
    r.mesh.position.set(r.x, 0, r.dist);
    r.mesh.rotation.set(0, 0, 0);
    r.mesh.visible = true;
    r.flames.forEach((f) => (f.visible = false));
  });

  rivalsGroup.visible = true;
  if (startGantry) {
    startGantry.visible = true;
    startGantry.position.set(0, 0, 50);
    startGantry.rotation.y = 0;
  }
  if (finishGantry) {
    finishGantry.visible = false;
    finishGantry.position.set(0, 0, raceState.totalDist);
  }

  diffPillEl.textContent = diff.nome.toUpperCase();
  diffPillEl.style.borderColor = diff.color;
  diffPillEl.style.color = diff.color;
  raceBox.classList.add('active');
  atualizarPosicaoLateralNotificacoes();
  resultModal.classList.remove('show');
  countdownOverlay.classList.add('show');
  cLight1.className = 'c-light';
  cLight2.className = 'c-light';
  cLight3.className = 'c-light';
  countdownText.textContent = '3';
  countdownText.style.color = '#ffffff';
  countdownSub.textContent = 'SEGURE ACELERAR PARA LARGADA PERFEITA';
  resetarTrafego();
}

function finalizarCorrida() {
  raceState.phase = 'finished';
  const cityCfg = CITIES[config.city] || CITIES.tokyo;
  const trackCfg = TRACK_TYPES[config.track] || TRACK_TYPES.expressa;
  const diff = DIFFICULTIES[config.difficulty] || DIFFICULTIES.medio;

  const standings = [
    { nome: 'VOCÊ', isMe: true, dist: raceState.totalDist, time: raceState.elapsed },
    ...rivalCars.map((r) => {
      const estTime = r.finished
        ? r.finishTime
        : raceState.elapsed + Math.max(0.2, (raceState.totalDist - r.dist) / Math.max(r.speed, 45));
      return { nome: r.nome, isMe: false, dist: r.dist, time: estTime };
    }),
  ];
  standings.sort((a, b) => a.time - b.time);

  const finalPos = standings.findIndex((s) => s.isMe) + 1;
  raceState.position = finalPos;

  const recKey = getRecordKey();
  const prevBest = config.bestTimes[recKey];
  let isNewRecord = false;
  if (!prevBest || raceState.elapsed < prevBest) {
    config.bestTimes[recKey] = raceState.elapsed;
    isNewRecord = true;
  }
  if (finalPos === 1) config.wins = (config.wins || 0) + 1;

  // Prêmio em dinheiro baseado na colocação, dificuldade, distância e bônus
  const basePrizes = [1500, 950, 600, 350, 250, 200];
  const distMult = raceState.totalDist >= 7000 ? 1.55 : raceState.totalDist >= 3500 ? 1.15 : 0.85;
  const reward = Math.round(
    (basePrizes[finalPos - 1] || 200) * diff.rewardMult * distMult +
    raceState.nearMisses * 50 +
    (isNewRecord ? 400 : 0)
  );
  config.money += reward;

  salvarConfig();
  atualizarDinheiroUI();
  renderizarLojaUpgrades();
  atualizarEstatisticasUI();
  sound.playVictory(finalPos <= 3);

  const trophies = ['🏆', '🥈', '🥉', '🏁', '🏁', '🏁'];
  const titles = [
    '1º LUGAR — VITÓRIA!',
    '2º LUGAR — PÓDIO!',
    '3º LUGAR — PÓDIO!',
    '4º LUGAR',
    '5º LUGAR',
    '6º LUGAR',
  ];
  document.getElementById('resTrophy').textContent = trophies[finalPos - 1] || '🏁';
  const titleEl = document.getElementById('resTitle');
  titleEl.textContent = titles[finalPos - 1] || `${finalPos}º LUGAR`;
  titleEl.style.color = finalPos === 1 ? '#ffcc00' : finalPos <= 3 ? '#00ff8c' : '#ff6688';
  document.getElementById('resSub').textContent = `${cityCfg.nome} • ${trackCfg.nome} • ${diff.nome}`;
  document.getElementById('resReward').textContent = `💰 +${formatMoney(reward)}${isNewRecord ? ' (RECORDE!)' : ''}`;
  document.getElementById('resTime').textContent = formatarTempo(raceState.elapsed) + (isNewRecord ? ' ★' : '');
  document.getElementById('resTopSpeed').textContent = `${Math.round(raceState.topSpeed)} km/h`;
  document.getElementById('resNearMiss').textContent = String(raceState.nearMisses);
  document.getElementById('resBestTime').textContent = formatarTempo(config.bestTimes[recKey]);

  const standingsEl = document.getElementById('resultStandings');
  standingsEl.innerHTML = standings
    .map((s, idx) => `
      <div class="standing-row ${s.isMe ? 'me' : ''}">
        <span>${idx + 1}º ${s.nome}</span>
        <span>${formatarTempo(s.time)}</span>
      </div>
    `)
    .join('');

  resultModal.classList.add('show');
}

function entrarNaPista() {
  sound.init();
  driving = true;
  btnDrive.classList.add('active');
  btnDrive.classList.remove('race-btn');
  btnDrive.textContent = 'Garagem';
  driveHud.classList.add('active');
  btnCam.style.display = 'inline-block';
  controls.enabled = false;
  panel.classList.add('hidden');
  btnMenu.classList.remove('active');
  resultModal.classList.remove('show');

  if (config.gameMode === 'race') {
    prepararCorrida();
  } else {
    raceState.active = false;
    raceState.phase = 'idle';
    raceBox.classList.remove('active');
    atualizarPosicaoLateralNotificacoes();
    countdownOverlay.classList.remove('show');
    rivalsGroup.visible = false;
    if (startGantry) startGantry.visible = false;
    if (finishGantry) finishGantry.visible = false;
    driveState.speed = 0;
    driveState.x = 0;
    driveState.yaw = 0;
    driveState.nos = 100;
    currentCurve = 0;
    trackScrollDist = 0;
    aplicarCurvaturaMalhas();
    carRoot.position.set(0, 0, 0);
    carRoot.rotation.set(0, 0, 0);
    resetarTrafego();
  }
  atualizarUIInfinita();
}

function voltarParaGaragem() {
  driving = false;
  raceState.active = false;
  raceState.phase = 'idle';
  btnDrive.classList.remove('active');
  btnDrive.classList.add('race-btn');
  btnDrive.textContent = config.gameMode === 'race' ? '🏁 Correr' : '🛣️ Pista';
  driveHud.classList.remove('active');
  raceBox.classList.remove('active');
  curveBadge.classList.remove('show');
  atualizarPosicaoLateralNotificacoes();
  countdownOverlay.classList.remove('show');
  resultModal.classList.remove('show');
  btnCam.style.display = 'none';
  controls.enabled = true;
  trafficGroup.visible = false;
  rivalsGroup.visible = false;
  if (startGantry) startGantry.visible = false;
  if (finishGantry) finishGantry.visible = false;

  currentCurve = 0;
  aplicarCurvaturaMalhas();
  for (let i = 0; i < movingProps.length; i++) {
    movingProps[i].position.x = 0;
    movingProps[i].rotation.y = 0;
  }

  driveState.speed = 0; driveState.x = 0; driveState.yaw = 0;
  carRoot.position.set(0, 0, 0);
  carRoot.rotation.set(0, 0, 0);
  brakeGlowMat.opacity = 0;
  camera.fov = 48;
  camera.updateProjectionMatrix();
  camera.position.set(4.5, 1.9, 5.3);
  controls.target.set(0, 0.65, 0);
  nosFlames.forEach((f) => (f.visible = false));
  backfireFlames.forEach((f) => (f.visible = false));
  warpOverlay.style.opacity = 0;
  panel.classList.remove('hidden');
  btnMenu.classList.add('active');
}

// ==========================================
// 13. CONTROLES E EVENTOS DE UI
// ==========================================
function abrirAba(tabId) {
  document.querySelectorAll('.tab-btn').forEach((t) => t.classList.toggle('active', t.dataset.tab === tabId));
  document.querySelectorAll('.tab-content').forEach((c) => c.classList.toggle('active', c.id === tabId));
}

function atualizarUISom() {
  const btn = document.getElementById('btnSound');
  btn.textContent = config.soundOn ? '🔊' : '🔇';
  btn.classList.toggle('snd-on', config.soundOn);
  sound.setEnabled(config.soundOn);
  salvarConfig();
}

function atualizarUITrafego() {
  const btn = document.getElementById('btnTrafficPanel');
  const desc = document.getElementById('trafficDesc');
  btn.classList.toggle('selected', config.trafficOn);
  btn.textContent = config.trafficOn
    ? '🚗 Tráfego: LIGADO (Raspão +Nitro & +$50)'
    : '🚗 Tráfego: DESLIGADO (Pista Livre)';
  desc.textContent = config.trafficOn ? 'Ativado' : 'Pista Livre';
  trafficGroup.visible = driving && config.trafficOn;
  salvarConfig();
}

function atualizarUICurvas() {
  const labels = { off: 'Somente Retas', normal: 'Curvas Pro', intenso: 'Curvas Extremas' };
  document.getElementById('curvesDesc').textContent = labels[config.curves] || 'Curvas Pro';
  document.querySelectorAll('#curvesGroup .opt-btn').forEach((b) => {
    b.classList.toggle('selected', b.dataset.curves === config.curves);
  });
  if (config.curves === 'off') {
    currentCurve = 0;
    aplicarCurvaturaMalhas();
    curveBadge.classList.remove('show');
  }
  salvarConfig();
}

function atualizarUIInfinita() {
  const on = !!config.infiniteSpeed;
  const inOfficialRace = driving && config.gameMode === 'race';
  const effectiveOn = on && !inOfficialRace;
  const btnTop = document.getElementById('btnInfTop');
  const btnPanel = document.getElementById('btnInfPanel');
  const infDesc = document.getElementById('infDesc');
  const machBadge = document.getElementById('machBadge');

  btnTop.textContent = on ? '∞ ON' : '∞';
  btnTop.classList.toggle('inf-on', on);
  btnPanel.textContent = on
    ? '⚡ Velocidade Infinita ATIVADA (Passeio Livre)'
    : 'Ativar Velocidade Infinita (Sem Limite + Nitro ∞)';
  btnPanel.classList.toggle('gold-selected', on);
  infDesc.textContent = on ? 'Sem Limite + Nitro ∞' : 'Limite Normal';
  machBadge.style.display = effectiveOn ? 'block' : 'none';
  salvarConfig();
}

function atualizarUICorrida() {
  const isRace = config.gameMode === 'race';
  document.querySelectorAll('#gameModeGroup .opt-btn').forEach((b) => {
    b.classList.toggle('selected', b.dataset.mode === config.gameMode);
  });
  document.getElementById('modeSub').textContent = isRace ? 'Contra 5 Rivais IA' : 'Direção Livre & Infinita';
  document.getElementById('raceDistSection').style.display = isRace ? 'block' : 'none';
  document.getElementById('btnStartFromMenu').textContent = isRace
    ? '🏁 Iniciar Corrida Agora'
    : '🛣️ Entrar na Pista Livre';
  if (!driving) {
    btnDrive.textContent = isRace ? '🏁 Correr' : '🛣️ Pista';
  }

  const diff = DIFFICULTIES[config.difficulty] || DIFFICULTIES.medio;
  document.querySelectorAll('#difficultyGroup .opt-btn').forEach((b) => {
    b.classList.toggle('selected', b.dataset.diff === config.difficulty);
  });
  document.getElementById('diffSub').textContent = `${diff.nome} (${diff.titulo})`;
  document.getElementById('diffInfoBox').textContent = diff.desc;

  document.querySelectorAll('#raceDistGroup .opt-btn').forEach((b) => {
    b.classList.toggle('selected', Number(b.dataset.dist) === Number(config.raceDist));
  });
  const distLabels = { 2000: 'Rápida (2 km)', 4000: 'Padrão (4 km)', 7500: 'Longa (7.5 km)' };
  document.getElementById('distSub').textContent = distLabels[config.raceDist] || '4 km';

  atualizarEstatisticasUI();
  salvarConfig();
}

function bindTouchBtn(id, key) {
  const el = document.getElementById(id);
  const down = (e) => { e.preventDefault(); sound.init(); input[key] = true; el.classList.add('pressed'); };
  const up = (e) => { e.preventDefault(); input[key] = false; el.classList.remove('pressed'); };
  el.addEventListener('pointerdown', down);
  el.addEventListener('pointerup', up);
  el.addEventListener('pointerleave', up);
  el.addEventListener('pointercancel', up);
}
bindTouchBtn('btnLeft', 'left');
bindTouchBtn('btnRight', 'right');
bindTouchBtn('btnGas', 'gas');
bindTouchBtn('btnDrift', 'drift');
bindTouchBtn('btnNos', 'nos');

window.addEventListener('keydown', (e) => {
  if (document.activeElement && document.activeElement.tagName === 'INPUT') return;
  if (e.code === 'ArrowLeft' || e.code === 'KeyA') input.left = true;
  if (e.code === 'ArrowRight' || e.code === 'KeyD') input.right = true;
  if (e.code === 'ArrowUp' || e.code === 'KeyW') input.gas = true;
  if (e.code === 'Space' || e.code === 'ArrowDown' || e.code === 'KeyS') input.drift = true;
  if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') input.nos = true;
});
window.addEventListener('keyup', (e) => {
  if (e.code === 'ArrowLeft' || e.code === 'KeyA') input.left = false;
  if (e.code === 'ArrowRight' || e.code === 'KeyD') input.right = false;
  if (e.code === 'ArrowUp' || e.code === 'KeyW') input.gas = false;
  if (e.code === 'Space' || e.code === 'ArrowDown' || e.code === 'KeyS') input.drift = false;
  if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') input.nos = false;
});

document.querySelectorAll('.tab-btn').forEach((tab) => {
  tab.addEventListener('click', () => abrirAba(tab.dataset.tab));
});

document.getElementById('moneyBadge').addEventListener('click', () => {
  if (!driving) {
    panel.classList.remove('hidden');
    btnMenu.classList.add('active');
    abrirAba('tabLoja');
  }
});

btnMenu.addEventListener('click', () => {
  panel.classList.toggle('hidden');
  btnMenu.classList.toggle('active');
});

document.getElementById('btnSound').addEventListener('click', () => {
  sound.init();
  config.soundOn = !config.soundOn;
  atualizarUISom();
});

document.getElementById('btnTrafficPanel').addEventListener('click', () => {
  config.trafficOn = !config.trafficOn;
  atualizarUITrafego();
});

document.querySelectorAll('#curvesGroup .opt-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    config.curves = btn.dataset.curves;
    atualizarUICurvas();
  });
});

document.querySelectorAll('#gfxGroup .opt-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    config.graphics = btn.dataset.gfx;
    aplicarQualidadeGrafica();
    construirMundo();
  });
});

const btnFullscreen = document.getElementById('btnFullscreen');
const isCapacitorNative = !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
if (isCapacitorNative || !document.documentElement.requestFullscreen) {
  btnFullscreen.style.display = 'none';
} else {
  const toggleFs = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
    } else {
      document.exitFullscreen().catch(() => {});
    }
  };
  btnFullscreen.addEventListener('click', toggleFs);
  document.addEventListener('fullscreenchange', () => {
    btnFullscreen.classList.toggle('snd-on', !!document.fullscreenElement);
  });
}

document.getElementById('btnRedeem').addEventListener('click', resgatarCodigo);
document.getElementById('redeemInput').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') resgatarCodigo();
});

const toggleInfinite = () => {
  config.infiniteSpeed = !config.infiniteSpeed;
  atualizarUIInfinita();
  if (driving && config.gameMode === 'race' && config.infiniteSpeed) {
    mostrarToast('∞ DISPONÍVEL NO PASSEIO LIVRE', 'gold');
  }
};
document.getElementById('btnInfTop').addEventListener('click', toggleInfinite);
document.getElementById('btnInfPanel').addEventListener('click', toggleInfinite);

btnDrive.addEventListener('click', () => {
  if (driving) voltarParaGaragem();
  else entrarNaPista();
});

document.getElementById('btnStartFromMenu').addEventListener('click', () => entrarNaPista());

document.getElementById('btnRaceAgain').addEventListener('click', () => {
  sound.init();
  prepararCorrida();
});

document.getElementById('btnNextTrack').addEventListener('click', () => {
  sound.init();
  const idx = CITY_ORDER.indexOf(config.city);
  config.city = CITY_ORDER[(idx + 1) % CITY_ORDER.length];
  document.querySelectorAll('#cityGroup .opt-btn').forEach((b) => b.classList.toggle('selected', b.dataset.city === config.city));
  construirMundo();
  salvarConfig();
  prepararCorrida();
});

document.getElementById('btnBackGarage').addEventListener('click', () => voltarParaGaragem());

btnCam.addEventListener('click', () => {
  camMode = camMode === 'chase' ? 'hood' : 'chase';
  btnCam.textContent = camMode === 'chase' ? 'Câm: 3ª' : 'Câm: Capô';
});

document.querySelectorAll('#gameModeGroup .opt-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    config.gameMode = btn.dataset.mode;
    atualizarUICorrida();
  });
});

document.querySelectorAll('#difficultyGroup .opt-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    config.difficulty = btn.dataset.diff;
    atualizarUICorrida();
    resetarTrafego();
  });
});

document.querySelectorAll('#raceDistGroup .opt-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    config.raceDist = Number(btn.dataset.dist);
    atualizarUICorrida();
  });
});

document.querySelectorAll('#builtInCars .opt-btn, #glbCars .opt-btn').forEach((btn) => {
  btn.addEventListener('click', () => selecionarCarro(btn.dataset.car));
});

document.getElementById('btnRotateModel').addEventListener('click', () => {
  config.modelRotY = ((config.modelRotY || 0) + Math.PI / 2) % (Math.PI * 2);
  aplicarTunagem();
});

document.getElementById('glbInput').addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (!file) return;
  carregarModeloGLB(URL.createObjectURL(file), file.name.slice(0, 14), 'custom');
});

document.querySelectorAll('#cityGroup .opt-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#cityGroup .opt-btn').forEach((b) => b.classList.remove('selected'));
    btn.classList.add('selected');
    config.city = btn.dataset.city;
    construirMundo();
    salvarConfig();
    if (driving && raceState.active) prepararCorrida();
  });
});

document.querySelectorAll('#trackGroup .opt-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#trackGroup .opt-btn').forEach((b) => b.classList.remove('selected'));
    btn.classList.add('selected');
    config.track = btn.dataset.track;
    construirMundo();
    salvarConfig();
    if (driving && raceState.active) prepararCorrida();
  });
});

const paintPicker = document.getElementById('paintPicker');
const corHex = document.getElementById('corHex');
const neonPicker = document.getElementById('neonPicker');
const btnNeon = document.getElementById('btnNeon');
const suspSlider = document.getElementById('suspSlider');
const suspVal = document.getElementById('suspVal');

document.querySelectorAll('[data-paint]').forEach((btn) => {
  btn.addEventListener('click', () => {
    config.paintColor = btn.dataset.paint;
    paintPicker.value = config.paintColor;
    corHex.textContent = config.paintColor;
    aplicarTunagem();
  });
});
paintPicker.addEventListener('input', (e) => {
  config.paintColor = e.target.value;
  corHex.textContent = config.paintColor;
  aplicarTunagem();
});

document.querySelectorAll('#finishGroup .opt-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#finishGroup .opt-btn').forEach((b) => b.classList.remove('selected'));
    btn.classList.add('selected');
    config.finish = btn.dataset.finish;
    aplicarTunagem();
  });
});

btnNeon.addEventListener('click', () => {
  config.neonOn = !config.neonOn;
  btnNeon.classList.toggle('selected', config.neonOn);
  btnNeon.textContent = config.neonOn ? 'Ligado' : 'Desligado';
  aplicarTunagem();
});
document.querySelectorAll('[data-neon]').forEach((btn) => {
  btn.addEventListener('click', () => {
    config.neonColor = btn.dataset.neon;
    neonPicker.value = config.neonColor;
    aplicarTunagem();
  });
});
neonPicker.addEventListener('input', (e) => {
  config.neonColor = e.target.value;
  aplicarTunagem();
});

document.querySelectorAll('#spoilerGroup .opt-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#spoilerGroup .opt-btn').forEach((b) => b.classList.remove('selected'));
    btn.classList.add('selected');
    config.spoiler = btn.dataset.spoiler;
    aplicarTunagem();
  });
});

document.querySelectorAll('#wheelGroup .opt-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#wheelGroup .opt-btn').forEach((b) => b.classList.remove('selected'));
    btn.classList.add('selected');
    config.wheel = btn.dataset.wheel;
    aplicarTunagem();
  });
});

suspSlider.addEventListener('input', (e) => {
  config.suspension = parseFloat(e.target.value);
  suspVal.textContent = config.suspension <= -0.1 ? 'Socado' : config.suspension >= 0.02 ? 'Alto' : 'Médio';
  aplicarTunagem();
});

// Sincronização inicial
paintPicker.value = config.paintColor;
corHex.textContent = config.paintColor;
neonPicker.value = config.neonColor;
suspSlider.value = config.suspension;
btnNeon.classList.toggle('selected', config.neonOn);
btnNeon.textContent = config.neonOn ? 'Ligado' : 'Desligado';
document.querySelectorAll('#cityGroup .opt-btn').forEach((b) => b.classList.toggle('selected', b.dataset.city === config.city));
document.querySelectorAll('#trackGroup .opt-btn').forEach((b) => b.classList.toggle('selected', b.dataset.track === config.track));
document.querySelectorAll('#finishGroup .opt-btn').forEach((b) => b.classList.toggle('selected', b.dataset.finish === config.finish));
document.querySelectorAll('#spoilerGroup .opt-btn').forEach((b) => b.classList.toggle('selected', b.dataset.spoiler === config.spoiler));
document.querySelectorAll('#wheelGroup .opt-btn').forEach((b) => b.classList.toggle('selected', b.dataset.wheel === config.wheel));

aplicarQualidadeGrafica();
construirMundo();
selecionarCarro(config.carId || 'jdm');
atualizarUICorrida();
atualizarUICurvas();
atualizarUIInfinita();
atualizarUITrafego();
atualizarUISom();
atualizarDinheiroUI();
renderizarLojaUpgrades();

// ==========================================
// 14. ATUALIZAÇÃO DOS RIVAIS DE IA (COM CURVAS)
// ==========================================
function atualizarRivaisIA(dt) {
  const diff = DIFFICULTIES[config.difficulty] || DIFFICULTIES.medio;
  const activeTraffic = config.trafficOn ? diff.trafficCount : 0;

  for (let i = 0; i < rivalCars.length; i++) {
    const r = rivalCars[i];

    let baseTarget = diff.aiSpeedMin + (diff.aiSpeedMax - diff.aiSpeedMin) * r.skill;
    const gap = raceState.playerDist - r.dist;
    const rubberAdj = THREE.MathUtils.clamp(gap * 0.045, -7, 9) * diff.rubberBand * 4.5;

    r.nosCooldown -= dt;
    if (r.nosTimer > 0) {
      r.nosTimer -= dt;
    } else if (r.nosCooldown <= 0 && diff.aiNosChance > 0) {
      r.nosCooldown = 3.2 + Math.random() * 4.0;
      if (Math.random() < diff.aiNosChance) {
        r.nosTimer = 1.6 + Math.random() * 1.4;
      }
    }
    const rivalUsingNos = r.nosTimer > 0 && !r.finished;
    let targetSpeed = baseTarget + rubberAdj + (rivalUsingNos ? diff.aiNosBoost : 0);
    if (r.finished) targetSpeed = 48;

    const accelRate = r.speed < targetSpeed ? diff.aiAccel * (rivalUsingNos ? 1.45 : 1.0) : 16;
    if (r.speed < targetSpeed) r.speed = Math.min(targetSpeed, r.speed + accelRate * dt);
    else r.speed = Math.max(targetSpeed, r.speed - accelRate * dt);

    r.dist += r.speed * dt;
    if (!r.finished && r.dist >= raceState.totalDist) {
      r.finished = true;
      r.finishTime = raceState.elapsed;
    }

    const relZ = r.dist - raceState.playerDist;

    // Desvio de tráfego NPC em coordenadas lógicas
    r.laneCooldown -= dt;
    if (r.laneCooldown <= 0 && relZ > -35 && relZ < 170) {
      let blocked = false;
      for (let t = 0; t < activeTraffic; t++) {
        const npc = trafficCars[t];
        const dz = npc.z - relZ;
        if (dz > 2 && dz < 36 && Math.abs(npc.laneX - r.x) < 2.2) {
          blocked = true;
          break;
        }
      }
      if (!blocked && relZ < -2 && relZ > -22 && Math.abs(driveState.x - r.x) < 2.1) {
        blocked = true;
      }

      if (blocked) {
        const freeLanes = currentLanes.filter((lx) => {
          if (Math.abs(lx - r.x) < 0.8) return false;
          for (let t = 0; t < activeTraffic; t++) {
            const npc = trafficCars[t];
            const dz = npc.z - relZ;
            if (dz > -6 && dz < 30 && Math.abs(npc.laneX - lx) < 2.2) return false;
          }
          return true;
        });
        if (freeLanes.length > 0) {
          freeLanes.sort((a, b) => Math.abs(a - r.x) - Math.abs(b - r.x));
          r.targetX = freeLanes[0];
          r.laneCooldown = 0.7;
        } else {
          r.speed *= 0.88;
          r.laneCooldown = 0.35;
        }
      } else if (Math.random() < 0.015) {
        r.targetX = currentLanes[Math.floor(Math.random() * currentLanes.length)];
        r.laneCooldown = 2.0;
      }
    }

    const prevX = r.x;
    r.x = THREE.MathUtils.lerp(r.x, r.targetX, Math.min(1, dt * diff.aiLaneSpeed * 0.65));
    const lateralVel = (r.x - prevX) / Math.max(dt, 0.001);

    // Aplica curvatura visual da pista
    r.mesh.position.x = r.x + curveOffsetAt(relZ);
    r.mesh.position.z = relZ;
    r.mesh.rotation.y = THREE.MathUtils.clamp(lateralVel * 0.035, -0.22, 0.22) + curveSlopeAt(relZ);
    r.mesh.visible = relZ > -45 && relZ < 220;

    if (r.mesh.visible) {
      r.wheels.forEach((w) => (w.rotation.x += r.speed * dt * 0.72));
      r.flames.forEach((f) => {
        f.visible = rivalUsingNos;
        if (rivalUsingNos) f.scale.set(1, 1, 0.75 + Math.random() * 0.85);
      });
    }

    // Colisão jogador vs rival (em coordenadas lógicas)
    if (raceState.phase === 'racing' && driveState.crashCooldown <= 0) {
      const dx = Math.abs(r.x - driveState.x);
      const dz = Math.abs(relZ);
      if (dx < 1.85 && dz < 4.1) {
        driveState.crashCooldown = 0.55;
        driveState.crashShake = 0.32;
        const pushDir = driveState.x >= r.x ? 1 : -1;
        driveState.x = THREE.MathUtils.clamp(driveState.x + pushDir * 0.85, -roadLimitX, roadLimitX);
        r.x = THREE.MathUtils.clamp(r.x - pushDir * 0.65, -roadLimitX, roadLimitX);
        r.targetX = r.x;
        driveState.speed *= 0.82;
        r.speed *= 0.86;
        spawnSparks((driveState.x + r.x) * 0.5, relZ * 0.5);
        sound.playCrash();
        mostrarToast('TOQUE NO RIVAL!', 'crash');
      }
    }
  }

  let pos = 1;
  let nearestAhead = Infinity;
  let nearestBehind = Infinity;
  for (let i = 0; i < rivalCars.length; i++) {
    const diffDist = rivalCars[i].dist - raceState.playerDist;
    if (diffDist > 0) {
      pos++;
      if (diffDist < nearestAhead) nearestAhead = diffDist;
    } else {
      if (-diffDist < nearestBehind) nearestBehind = -diffDist;
    }
  }
  raceState.position = pos;
  posValEl.textContent = `${pos}º`;
  posValEl.style.color = pos === 1 ? '#ffcc00' : pos === 2 ? '#e0e6f5' : pos === 3 ? '#ff9955' : '#ff5577';

  if (pos === 1) {
    gapLineEl.textContent = isFinite(nearestBehind)
      ? `LÍDER • +${Math.round(nearestBehind)}m de vantagem`
      : 'LÍDER ISOLADO';
  } else {
    gapLineEl.textContent = `Próximo rival: ${Math.round(nearestAhead)}m à frente`;
  }
}

// ==========================================
// 15. LOOP PRINCIPAL
// ==========================================
const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);

  if (backfireTimer > 0) {
    backfireTimer -= dt;
    backfireFlames.forEach((f) => {
      f.visible = backfireTimer > 0;
      if (f.visible) f.scale.set(1, 1, 0.6 + Math.random() * 1.0);
    });
  }

  if (driving) {
    const isRace = raceState.active;
    const diff = DIFFICULTIES[config.difficulty] || DIFFICULTIES.medio;
    const upg = getUpgradeStats();

    if (isRace && raceState.phase === 'countdown') {
      raceState.countdown -= dt;
      const sec = Math.ceil(raceState.countdown);

      if (sec === 3 && raceState.lastBeep > 3) {
        raceState.lastBeep = 3;
        cLight1.classList.add('red');
        countdownText.textContent = '3';
        sound.playBeep(false);
      } else if (sec === 2 && raceState.lastBeep > 2) {
        raceState.lastBeep = 2;
        cLight2.classList.add('red');
        countdownText.textContent = '2';
        sound.playBeep(false);
      } else if (sec === 1 && raceState.lastBeep > 1) {
        raceState.lastBeep = 1;
        cLight3.classList.add('red');
        countdownText.textContent = '1';
        sound.playBeep(false);
      } else if (raceState.countdown <= 0) {
        raceState.phase = 'racing';
        cLight1.className = 'c-light green';
        cLight2.className = 'c-light green';
        cLight3.className = 'c-light green';
        countdownText.textContent = 'VAI!';
        countdownText.style.color = '#00ff8c';
        countdownSub.textContent = 'ACELERE!';
        sound.playBeep(true);

        if (input.gas) {
          driveState.speed = 25 * upg.accelMult;
          driveState.nos = Math.min(100, driveState.nos + 22);
          dispararBackfire();
          mostrarToast('LARGADA PERFEITA! +NITRO', 'gold');
        }
        setTimeout(() => countdownOverlay.classList.remove('show'), 650);
      }

      const revRpm = input.gas ? 0.72 + Math.sin(performance.now() * 0.03) * 0.12 : 0.14;
      sound.update(true, revRpm, input.gas, false, false, false, 0);

      camera.position.x = THREE.MathUtils.lerp(camera.position.x, carRoot.position.x * 0.85, dt * 6);
      camera.position.y = THREE.MathUtils.lerp(camera.position.y, 2.25, dt * 6);
      camera.position.z = THREE.MathUtils.lerp(camera.position.z, -5.9, dt * 6);
      camera.lookAt(carRoot.position.x * 0.5, 0.95, 14);

      speedValEl.textContent = '0';
      gearBadgeEl.textContent = 'N';
      nosFillEl.style.width = `${driveState.nos}%`;
      raceDistLeftEl.textContent = `${(raceState.totalDist / 1000).toFixed(2)} km`;
      raceTimerEl.textContent = '00:00.0';
      raceProgFillEl.style.width = '0%';
      posValEl.textContent = '6º';
    } else {
      const raceFinished = isRace && raceState.phase === 'finished';
      const inf = !!config.infiniteSpeed && !isRace;
      const throttle = !raceFinished && (input.gas || (input.nos && (inf || driveState.nos > 1)));
      const usingNos = !raceFinished && input.nos && (inf || driveState.nos > 1) && (driveState.speed > 4 || inf);
      const isBraking = !raceFinished && input.drift && !input.gas && driveState.speed > 4;

      let accel = 27 * upg.accelMult;
      if (inf) {
        accel = usingNos ? (78 + driveState.speed * 0.45) : (36 + driveState.speed * 0.14);
      } else {
        accel = (usingNos ? (52 + upg.nosBoostAdd) : 27) * upg.accelMult;
      }

      if (throttle) {
        driveState.speed += accel * dt;
      } else {
        driveState.speed -= (raceFinished ? 22 : (14 + driveState.speed * 0.08)) * dt;
      }

      if (isBraking) {
        driveState.speed -= (38 + driveState.speed * 0.35) * dt;
      }

      if (!inf) {
        const maxSpeed = (usingNos ? (96 + upg.nosBoostAdd) : 70) * upg.maxSpeedMult;
        driveState.speed = THREE.MathUtils.clamp(driveState.speed, 0, maxSpeed);
      } else {
        driveState.speed = Math.max(0, driveState.speed);
      }

      // Luz de freio dinâmica
      brakeGlowMat.opacity = (isBraking || (input.drift && driveState.speed > 10)) ? 0.85 : 0.0;

      const kmh = driveState.speed * 3.6;
      const roadStep = driveState.speed * dt;
      trackScrollDist += roadStep;

      // Atualiza Curvatura Dinâmica da Pista
      const targetCurve = getTargetCurveAtDist(trackScrollDist);
      const curveLerpSpeed = Math.min(1, dt * (0.8 + Math.min(driveState.speed / 70, 1.5)));
      currentCurve = THREE.MathUtils.lerp(currentCurve, targetCurve, curveLerpSpeed);
      aplicarCurvaturaMalhas();

      // Aviso lateral de curva à frente (nunca bloqueia a pista)
      const upcomingCurve = getTargetCurveAtDist(trackScrollDist + 110);
      if (config.curves !== 'off' && !raceFinished && Math.abs(upcomingCurve) > 0.25 && driveState.speed > 12) {
        curveBadge.textContent = upcomingCurve > 0 ? '↰ CURVA ESQUERDA' : '↱ CURVA DIREITA';
        curveBadge.classList.add('show');
      } else {
        curveBadge.classList.remove('show');
      }

      if (isRace && raceState.phase === 'racing') {
        raceState.elapsed += dt;
        raceState.playerDist += roadStep;
        if (kmh > raceState.topSpeed) raceState.topSpeed = kmh;

        const remaining = Math.max(0, raceState.totalDist - raceState.playerDist);
        const prog = THREE.MathUtils.clamp((raceState.playerDist / raceState.totalDist) * 100, 0, 100);
        raceDistLeftEl.textContent = remaining >= 1000
          ? `${(remaining / 1000).toFixed(2)} km`
          : `${Math.round(remaining)} m`;
        raceTimerEl.textContent = formatarTempo(raceState.elapsed);
        raceProgFillEl.style.width = `${prog.toFixed(1)}%`;

        if (startGantry) {
          const sZ = 50 - raceState.playerDist;
          startGantry.position.set(curveOffsetAt(sZ), 0, sZ);
          startGantry.rotation.y = curveSlopeAt(sZ);
          startGantry.visible = sZ > -40 && sZ < 220;
        }
        if (finishGantry) {
          const fZ = raceState.totalDist - raceState.playerDist;
          finishGantry.position.set(curveOffsetAt(fZ), 0, fZ);
          finishGantry.rotation.y = curveSlopeAt(fZ);
          finishGantry.visible = fZ > -40 && fZ < 230;
        }

        if (raceState.playerDist >= raceState.totalDist) {
          finalizarCorrida();
        }
      }

      // Marchas e RPM + Blow-off + Backfire
      const gearLimits = [55, 110, 168, 228, 295, 420];
      let newGear = 6;
      let rpmNorm = 0.85;
      if (inf && kmh > 420) {
        newGear = 7;
        rpmNorm = 0.95;
      } else {
        for (let g = 0; g < gearLimits.length; g++) {
          if (kmh <= gearLimits[g]) {
            newGear = g + 1;
            const prev = g === 0 ? 0 : gearLimits[g - 1] * 0.65;
            rpmNorm = THREE.MathUtils.clamp((kmh - prev) / (gearLimits[g] - prev), 0.1, 1.0);
            break;
          }
        }
      }
      if (newGear > driveState.gear && throttle && kmh > 50) {
        sound.playBlowOff();
        if (newGear >= 3) dispararBackfire();
      }
      if (driveState.prevGas && !throttle && kmh > 95) {
        sound.playBlowOff();
        dispararBackfire();
      }
      driveState.gear = newGear;
      driveState.prevGas = throttle;
      gearBadgeEl.textContent = newGear === 7 ? '∞' : `${newGear}ª`;

      // Direção, Drift e Força Centrífuga das Curvas
      const steerInput = raceFinished ? 0 : ((input.left ? 1 : 0) - (input.right ? 1 : 0));
      const speedFactor = Math.min(driveState.speed / 15, 1);
      const isDrifting = !raceFinished && input.drift && driveState.speed > 14 && (steerInput !== 0 || Math.abs(currentCurve) > 0.25);

      const lateralSpeed = (isDrifting ? 13.0 : 10.0) * upg.steerMult * steerInput * speedFactor;
      // Força centrífuga puxa para o lado externo da curva (reduzida pelo upgrade de Pneus)
      const curveSpeedRatio = Math.min(driveState.speed / 65, 1.45);
      const centrifugalPull = -currentCurve * (curveSpeedRatio * curveSpeedRatio) * 6.8 * upg.curveGripMult * (isDrifting ? 0.72 : 1.0);

      driveState.x = THREE.MathUtils.clamp(driveState.x + (lateralSpeed + centrifugalPull) * dt, -roadLimitX, roadLimitX);

      const targetYaw = steerInput * (isDrifting ? 0.36 : 0.13) * speedFactor + currentCurve * 0.06 * speedFactor;
      driveState.yaw = THREE.MathUtils.lerp(driveState.yaw, targetYaw, dt * 8);

      carRoot.position.x = driveState.x;
      carRoot.rotation.y = driveState.yaw;
      carRoot.rotation.z = THREE.MathUtils.lerp(
        carRoot.rotation.z,
        (-steerInput * 0.045 + currentCurve * 0.025) * speedFactor,
        dt * 8
      );

      frontSteerPivots.forEach((p) => (p.rotation.y = THREE.MathUtils.lerp(p.rotation.y, steerInput * 0.38, dt * 10)));
      const visualSpin = Math.min(driveState.speed, 220);
      wheelSpins.forEach((w) => (w.rotation.x += visualSpin * dt * 0.72));

      // Nitro com bônus de upgrade
      if (inf) {
        driveState.nos = 100;
      } else if (usingNos) {
        driveState.nos = Math.max(0, driveState.nos - upg.nosDrainRate * dt);
      } else if (isDrifting) {
        driveState.nos = Math.min(100, driveState.nos + 25 * upg.nosRegenBonus * dt);
      } else {
        driveState.nos = Math.min(100, driveState.nos + 4.5 * upg.nosRegenBonus * dt);
      }

      nosFlames.forEach((f) => {
        f.visible = usingNos;
        if (usingNos) f.scale.set(1, 1, 0.75 + Math.random() * 0.95);
      });

      if (isDrifting) {
        driveState.smokeTimer += dt;
        if (driveState.smokeTimer > 0.042) {
          driveState.smokeTimer = 0;
          spawnDriftSmoke(carRoot.position.x - 0.85, -1.6);
          spawnDriftSmoke(carRoot.position.x + 0.85, -1.6);
        }
      }

      sound.update(!raceFinished, rpmNorm, throttle, usingNos, isDrifting, inf, kmh);

      // Movimento de texturas da pista e cenários acompanhando a curva
      if (roadTextures.colorMap) {
        roadTextures.colorMap.offset.y = (roadTextures.colorMap.offset.y - roadStep * 0.1) % 1;
        roadTextures.roughnessMap.offset.y = (roadTextures.roughnessMap.offset.y - roadStep * 0.1) % 1;
        roadTextures.bumpMap.offset.y = (roadTextures.bumpMap.offset.y - roadStep * 0.185) % 1;
      }

      for (let i = 0; i < movingProps.length; i++) {
        const p = movingProps[i];
        const rel = ((p.position.z - roadStep - WORLD_MIN_Z) % WORLD_SPAN + WORLD_SPAN) % WORLD_SPAN;
        const nz = WORLD_MIN_Z + rel;
        p.position.z = nz;
        p.position.x = curveOffsetAt(nz);
        p.rotation.y = curveSlopeAt(nz);
      }

      // Tráfego NPC (acompanhando curvas)
      if (driveState.crashCooldown > 0) driveState.crashCooldown -= dt;
      if (driveState.crashShake > 0) driveState.crashShake = Math.max(0, driveState.crashShake - dt * 2.5);

      if (config.trafficOn) {
        const activeCount = diff.trafficCount;
        for (let i = 0; i < activeCount; i++) {
          const npc = trafficCars[i];
          const relStep = (driveState.speed - npc.speed) * dt;
          npc.z -= relStep;
          npc.mesh.position.z = npc.z;
          npc.mesh.position.x = npc.laneX + curveOffsetAt(npc.z);
          npc.mesh.rotation.y = curveSlopeAt(npc.z);

          const dx = Math.abs(npc.laneX - driveState.x);
          const dz = Math.abs(npc.z);

          if (!raceFinished && driveState.crashCooldown <= 0 && dx < 1.75 && dz < (npc.length * 0.5 + 1.85)) {
            driveState.crashCooldown = 0.85;
            driveState.crashShake = 0.45;
            driveState.speed *= diff.crashSlow;
            spawnSparks((driveState.x + npc.laneX) * 0.5, 1.8);
            sound.playCrash();
            mostrarToast('IMPACTO!', 'crash');
            npc.z += 12;
          } else if (!raceFinished && !npc.passed && npc.z < -2.5) {
            npc.passed = true;
            if (dx < 3.2 && kmh > 110) {
              driveState.nos = Math.min(100, driveState.nos + 18 * upg.nosRegenBonus);
              if (isRace) {
                raceState.nearMisses++;
              } else {
                config.money += 50;
                salvarConfig();
                atualizarDinheiroUI();
              }
              sound.playNearMiss();
              mostrarToast('RASPÃO! +NITRO +$50', 'info');
            }
          }

          if (npc.z < -30 || npc.z > 225) {
            reposicionarNPC(npc, 115, 205);
          }
        }
      }

      if (isRace) {
        atualizarRivaisIA(dt);
      }

      // Câmera Dinâmica + Curva LookAhead + Hipervelocidade + Tremor
      const speedNorm = Math.min(kmh / 320, 1.6);
      const targetFov = Math.min(100, 50 + speedNorm * 24 + (usingNos ? 8 : 0));
      camera.fov = THREE.MathUtils.lerp(camera.fov, targetFov, dt * 6);
      camera.updateProjectionMatrix();

      const warpIntensity = kmh > 320 ? Math.min((kmh - 320) / 500, 0.95) : 0;
      warpOverlay.style.opacity = warpIntensity.toFixed(2);
      const speedShake = kmh > 400 ? Math.min((kmh - 400) / 2500, 0.12) : 0;
      const totalShake = (Math.random() - 0.5) * (speedShake + driveState.crashShake);

      if (camMode === 'chase') {
        camera.position.x = THREE.MathUtils.lerp(camera.position.x, carRoot.position.x * 0.82 - currentCurve * 0.9, dt * 6.5) + totalShake;
        camera.position.y = THREE.MathUtils.lerp(camera.position.y, 2.08, dt * 6) + totalShake * 0.5;
        camera.position.z = THREE.MathUtils.lerp(camera.position.z, -5.6, dt * 6);
        camera.lookAt(carRoot.position.x * 0.6 + curveOffsetAt(16), 0.92, 10);
      } else {
        camera.position.set(carRoot.position.x + totalShake * 0.5, 1.32, 0.8);
        camera.lookAt(carRoot.position.x + driveState.yaw * 6 + curveOffsetAt(22), 1.05, 18);
      }

      const kmhRound = Math.round(kmh);
      speedValEl.textContent = kmhRound.toLocaleString('pt-BR');
      if (kmhRound >= 1235) {
        speedValEl.style.color = '#ffcc00';
        document.getElementById('machBadge').textContent = `⚡ MACH ${(kmhRound / 1235).toFixed(1)}`;
      } else if (kmhRound >= 500) {
        speedValEl.style.color = '#ff33aa';
        document.getElementById('machBadge').textContent = '⚡ HIPERVELOCIDADE';
      } else if (kmhRound >= 320) {
        speedValEl.style.color = '#00f0ff';
        if (inf) document.getElementById('machBadge').textContent = '⚡ VELOCIDADE INFINITA';
      } else {
        speedValEl.style.color = '#ffffff';
        if (inf) document.getElementById('machBadge').textContent = '⚡ VELOCIDADE INFINITA';
      }

      nosFillEl.style.width = `${driveState.nos}%`;
    }
  } else {
    sound.update(false, 0, false, false, false, false, 0);
    controls.update();
  }

  // Clima
  if (weatherPoints) {
    const pos = weatherPoints.geometry.attributes.position.array;
    const fallSpeed = weatherMode === 'rain' ? 28 : weatherMode === 'snow' ? 3.2 : 1.4;
    const zPull = driving ? Math.min(driveState.speed, 120) : 2;
    for (let i = 0; i < pos.length; i += 3) {
      pos[i + 1] -= fallSpeed * dt;
      pos[i + 2] -= zPull * dt;
      if (weatherMode === 'dust') pos[i] += Math.sin(pos[i + 2] * 0.1) * dt * 2.5;
      if (pos[i + 1] < 0) pos[i + 1] = 20;
      if (pos[i + 2] < -30) pos[i + 2] = 30;
    }
    weatherPoints.geometry.attributes.position.needsUpdate = true;
  }

  // Fumaça de Drift
  for (let i = smokeParticles.length - 1; i >= 0; i--) {
    const p = smokeParticles[i];
    p.userData.life -= dt;
    p.position.z -= (driving ? Math.min(driveState.speed, 90) : 4) * dt;
    p.position.y += dt * 0.9;
    p.scale.addScalar(dt * 2.2);
    p.material.opacity = Math.max(0, (p.userData.life / p.userData.maxLife) * 0.45);
    if (p.userData.life <= 0) {
      scene.remove(p);
      p.material.dispose();
      smokeParticles.splice(i, 1);
    }
  }

  // Faíscas de Colisão
  for (let i = sparkParticles.length - 1; i >= 0; i--) {
    const s = sparkParticles[i];
    s.userData.life -= dt;
    s.position.x += s.userData.vx * dt;
    s.position.y += s.userData.vy * dt;
    s.position.z += s.userData.vz * dt;
    s.userData.vy -= 18 * dt;
    if (s.userData.life <= 0) {
      scene.remove(s);
      sparkParticles.splice(i, 1);
    }
  }

  composer.render();
}
animate();

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  const gfx = GFX_PRESETS[config.graphics] || GFX_PRESETS.ultra;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, gfx.maxDpr));
  renderer.setSize(window.innerWidth, window.innerHeight);
  composer.setSize(window.innerWidth, window.innerHeight);
});
