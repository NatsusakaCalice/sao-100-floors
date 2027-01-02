// 第 27 層：共用 BGM + WebAudio HRTF 空間音效。
// 環境聲景與戰鬥音效全部以 Web Audio 即時合成（0 新增音檔）：
//   巨龍呼吸 240 秒四相位／隆貝爾廣場／測溫所／雪原與迴廊／雙材質腳步／磐瞳戰鬥。
//   規格：floors/floor-027/audio.md、floors/floor-027/environment.yaml
import * as THREE from 'three';
import { BgmCrossfader } from '../../../../shared/audio/bgm-player.js';
import { ZONE_BY_ID, zoneAt, BRIDGES, BOSS_ARENA, CORRIDOR, creekCenter } from './zones.js';

const url = p => new URL(p, import.meta.url).href;

export const BGM_TRACKS = Object.freeze({
  town: url('../../../floor-001/audio/floor-001-town-beginnings.ogg'),
  field: url('../../../floor-001/audio/floor-001-emerald-plains.ogg'),
  corridor: url('../../../floor-001/audio/bgm-guild-hall.ogg'),
  boss: url('../../../floor-001/audio/floor-001-boss-illfang.ogg'),
});

/** Procedural sound identifiers. Legacy streamed .ogg effects are no longer fetched. */
export const SFX = Object.freeze({
  stream: 'procedural:stream', bell: 'procedural:bell', boss: 'procedural:boss',
  dodge: 'procedural:dodge', hit: 'procedural:hit', parry: 'procedural:parry',
  swing: 'procedural:swing', lock: 'procedural:lock', ui: 'procedural:ui',
});

export const BREATH_AUDIO_CYCLE = 240;
export const AUDIO_PREFS_KEY = 'floor027-audio-prefs-v1';
const PHASE_ORDER = ['inhale', 'hold', 'exhale', 'stir'];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (a, b) => a + Math.random() * (b - a);
const finite = (v, fallback) => (typeof v === 'number' && Number.isFinite(v) ? v : fallback);
function smoothstep(a, b, x) {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}

// Each profile interpolates across the phase: [start, end].
export const BREATH_PROFILES = Object.freeze({
  inhale: Object.freeze({ band: [320, 720], low: [900, 2100], q: [0.8, 1.6], wind: [0.11, 0.19], sub: [0.045, 0.07], subFreq: [43, 47], warm: [0.02, 0.01] }),
  hold:   Object.freeze({ band: [720, 420], low: [1600, 620], q: [1.8, 4.2], wind: [0.13, 0.055], sub: [0.08, 0.135], subFreq: [47, 52] , warm: [0.01, 0.015] }),
  exhale: Object.freeze({ band: [1100, 780], low: [3200, 1800], q: [1.1, 0.65], wind: [0.30, 0.21], sub: [0.15, 0.10], subFreq: [49, 41], warm: [0.16, 0.10] }),
  stir:   Object.freeze({ band: [560, 320], low: [1200, 650], q: [0.9, 0.7], wind: [0.12, 0.045], sub: [0.10, 0.035], subFreq: [41, 39], warm: [0.06, 0.01] }),
});
const PHASE_ALIASES = {
  inhale: 'inhale', hold: 'hold', charge: 'hold', compress: 'hold', compression: 'hold',
  exhale: 'exhale', stir: 'stir', still: 'stir', stillness: 'stir', calm: 'stir',
  吸氣: 'inhale', 吸息: 'inhale', 蓄壓: 'hold', 屏息: 'hold', 吐息: 'exhale', 呼息: 'exhale', 靜止: 'stir', 餘震: 'stir',
};
function phaseId(v) {
  if (v && typeof v === 'object') v = v.phase ?? v.id;
  return typeof v === 'string' && Object.hasOwn(PHASE_ALIASES, v) ? PHASE_ALIASES[v] : null;
}

function segDist(x, z, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az;
  const t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1);
  return Math.hypot(x - ax - dx * t, z - az - dz * t);
}
// Matches f027TownMask() in js/visuals/snow-cobble-pbr.js (0.5 contour).
const STONE_DISCS = [[0, 20, 15], [34, 30, 10], [50, -26, 9.75], [14, -30, 11]];
const STONE_PATHS = [
  [0, 20, 34, 30, 3.9], [0, 20, 6, 1, 3.7], [6, 1, 14, -30, 3.7],
  [14, -30, 50, -26, 3.7], [34, 30, 74, 22, 3.6],
];
export function surfaceAt(x, z) {
  for (const [cx, cz, r] of STONE_DISCS) if (Math.hypot(x - cx, z - cz) <= r) return 'cobblestone';
  for (const [ax, az, bx, bz, w] of STONE_PATHS) if (segDist(x, z, ax, az, bx, bz) <= w) return 'cobblestone';
  for (const b of BRIDGES) if (Math.abs(x - b.x) <= b.halfW && Math.abs(z - creekCenter(b.x)) <= b.halfL) return 'cobblestone';
  if (x >= CORRIDOR.x0 && x <= CORRIDOR.x1 && Math.abs(z) <= CORRIDOR.halfZ) return 'cobblestone';
  if (Math.hypot(x - BOSS_ARENA.x, z - BOSS_ARENA.z) <= BOSS_ARENA.radius) return 'cobblestone';
  return 'snow';
}

export function zoneMixAt(x, z) {
  const near = (id, extra = 14) => {
    const q = ZONE_BY_ID[id];
    return 1 - smoothstep(q.r * 0.8, q.r + extra, Math.hypot(x - q.x, z - q.z));
  };
  const tower = near('thermo', 12);
  const plaza = near('plaza', 17);
  const townAll = Math.max(plaza, near('watchtower', 12) * 0.92, near('guild', 10) * 0.85);
  const corridor = (1 - smoothstep(CORRIDOR.halfZ + 2, CORRIDOR.halfZ + 16, Math.abs(z)))
    * smoothstep(CORRIDOR.x0 - 16, CORRIDOR.x0, x) * (1 - smoothstep(CORRIDOR.x1, CORRIDOR.x1 + 12, x));
  const canyonAll = Math.max(corridor, near('ravine', 10) * 0.45, near('boss', 10) * 0.7);
  const towerW = tower;
  const town = (1 - towerW) * townAll;
  const canyon = (1 - towerW - town) * canyonAll;
  return { town, tower: towerW, canyon, snow: Math.max(0, 1 - towerW - town - canyon) };
}

function readPos(p) {
  if (!p) return null;
  if (Array.isArray(p)) {
    const [x, y, z] = p;
    return Number.isFinite(x) && Number.isFinite(z) ? { x, y: finite(y, 0), z } : null;
  }
  const s = p.pos || p.position || p;
  if (!Number.isFinite(s.x) || !Number.isFinite(s.z)) return null;
  return { x: s.x, y: finite(s.y, 0), z: s.z };
}

const ALIASES = {
  amb_stream: 'stream', block: 'block', guard: 'block', parry: 'parry',
  step: 'footstep', footsteps: 'footstep', footstep: 'footstep',
  step_stone: 'stepStone', stepStone: 'stepStone', step_snow: 'stepSnow', stepSnow: 'stepSnow',
  ice: 'ice', iceImpact: 'ice', ice_impact: 'ice', frost: 'ice',
  flame: 'flame', fire: 'flame', flameImpact: 'flame', flame_impact: 'flame',
  bossPhase: 'bossPhase', boss_phase: 'bossPhase',
};

export function createAudio() {
  const bgm = new BgmCrossfader({
    tracks: { ...BGM_TRACKS },
    baseVolumes: { town: 0.42, field: 0.44, corridor: 0.4, boss: 0.52 },
    fadeInMs: 1800,
    fadeOutMs: 1500,
  });
  let ctx = null, master = null, limiter = null, sfxBus = null, ambientBus = null, sfxWet = null, ambientWet = null, reverb = null, reverbOut = null;
  let scape = null;
  const emitters = new Map();
  const voices = new Set();
  let unlocked = false, disposed = false;
  let muted = false, volume = 1, ambient = 0.5, effects = 0.7;
  let currentTrack = null;
  let white = null, pink = null, brown = null, grain = null, streamBuffer = null;
  let storageWarned = false;
  const counts = {};
  const recent = new Map();
  const env = {
    x: 0, y: 0, z: 14, hasPosition: false,
    phase: 'inhale', progress: 0, time: 0, period: BREATH_AUDIO_CYCLE,
    surface: 'cobblestone', zone: 'plaza', mix: zoneMixAt(0, 14),
    stepDist: 0, stepSide: 1, dodgeTime: 0, control: 0,
    windSub: 0, heat: 0, vibration: 0,
    bossActive: false, bossPhase: 0, listening: false,
    timers: { bell: 2.5, crackle: 0.2, tick: 0.3, tickSide: 0, windMotif: 0 },
    target: null,
  };

  function storageWarning(action, err) {
    if (!storageWarned) {
      storageWarned = true;
      console.warn('[floor027] audio preferences ' + action + ' failed', err);
    }
  }
  function loadPrefs() {
    if (typeof window === 'undefined') return false;
    try {
      const storage = window.localStorage;
      if (!storage) return false;
      const raw = storage.getItem(AUDIO_PREFS_KEY);
      if (!raw) return false;
      const p = JSON.parse(raw);
      if (!p || typeof p !== 'object') return false;
      if (typeof p.muted === 'boolean') muted = p.muted;
      volume = clamp(finite(p.volume, volume), 0, 1);
      ambient = clamp(finite(p.ambient, ambient), 0, 1);
      effects = clamp(finite(p.effects, effects), 0, 1);
      return true;
    } catch (err) {
      storageWarning('read', err);
      return false;
    }
  }
  function savePrefs() {
    if (typeof window === 'undefined') return;
    try {
      const storage = window.localStorage;
      if (storage) storage.setItem(AUDIO_PREFS_KEY, JSON.stringify({ muted, volume, ambient, effects }));
    } catch (err) {
      storageWarning('write', err);
    }
  }
  const hasSavedPrefs = loadPrefs();
  if (hasSavedPrefs) {
    bgm.setMuted(muted);
    bgm.setMasterVolume(ambient * volume);
  }

  function live() { return !!ctx && !disposed && ctx.state !== 'closed'; }
  function smooth(param, value, tc = 0.35) {
    if (!live() || !param) return;
    param.setTargetAtTime(finite(value, 0), ctx.currentTime, Math.max(0.005, tc));
  }
  function gainNode(value = 0) {
    const g = ctx.createGain();
    g.gain.value = value;
    return g;
  }
  function filter(type, freq, q = 0.7) {
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = clamp(freq, 20, ctx.sampleRate * 0.45);
    f.Q.value = q;
    return f;
  }
  function panNode(pan = 0) {
    if (typeof ctx.createStereoPanner === 'function') {
      const p = ctx.createStereoPanner();
      p.pan.value = clamp(pan, -1, 1);
      return p;
    }
    return gainNode(1);
  }
  function setPan(node, pan, tc = 0.5) {
    if (node && node.pan) smooth(node.pan, clamp(pan, -1, 1), tc);
  }

  function makeNoise(kind, seconds = 3) {
    const sr = ctx.sampleRate;
    const len = Math.floor(sr * seconds);
    const fade = Math.floor(sr * 0.08);
    const data = new Float32Array(len + fade);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, br = 0, g = 0;
    let peak = 0;
    for (let i = 0; i < data.length; i++) {
      const w = Math.random() * 2 - 1;
      let v = w;
      if (kind === 'pink') {
        b0 = 0.99886 * b0 + w * 0.0555179;
        b1 = 0.99332 * b1 + w * 0.0750759;
        b2 = 0.969 * b2 + w * 0.153852;
        b3 = 0.8665 * b3 + w * 0.3104856;
        b4 = 0.55 * b4 + w * 0.5329522;
        b5 = -0.7616 * b5 - w * 0.016898;
        v = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11;
        b6 = w * 0.115926;
      } else if (kind === 'brown') {
        br = (br + 0.025 * w) / 1.025;
        v = br * 3.5;
      } else if (kind === 'grain') {
        if (Math.random() < 0.0045) g = rand(0.35, 1);
        g *= 0.992;
        v = w * (0.12 + g * 0.88);
      } else if (kind === 'stream') {
        br = (br + 0.18 * w) / 1.18;
        const t = i / sr;
        const bubble = Math.sin(2 * Math.PI * (310 * t + 18 * Math.sin(2 * Math.PI * 1.5 * t)));
        v = br * 0.65 * (0.68 + 0.32 * Math.sin(2 * Math.PI * 2.25 * t + Math.sin(2 * Math.PI * 0.75 * t)))
          + bubble * 0.025 * Math.max(0, Math.sin(2 * Math.PI * 3.5 * t));
      }
      data[i] = v;
      peak = Math.max(peak, Math.abs(v));
    }
    const buf = ctx.createBuffer(1, len, sr);
    const out = buf.getChannelData(0);
    const target = kind === 'white' ? 0.9 : 0.75;
    const scale = peak > 0 ? target / peak : 1;
    for (let i = 0; i < len; i++) {
      let v = data[i];
      if (i < fade) {
        const k = i / fade;
        v = data[len + i] * Math.cos(k * Math.PI / 2) + data[i] * Math.sin(k * Math.PI / 2);
      }
      out[i] = clamp(v * scale, -1, 1);
    }
    return buf;
  }

  function ensureContext() {
    if (disposed) return null;
    if (ctx) return ctx.state === 'closed' ? null : ctx;
    if (typeof window === 'undefined') return null;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try {
      ctx = new AC();
    } catch (err) {
      console.warn('[floor027] Web Audio unavailable', err);
      ctx = null;
      return null;
    }
    master = gainNode(muted ? 0 : volume);
    limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -12;
    limiter.knee.value = 12;
    limiter.ratio.value = 6;
    limiter.attack.value = 0.004;
    limiter.release.value = 0.25;
    master.connect(limiter).connect(ctx.destination);
    sfxBus = gainNode(effects);
    sfxBus.connect(master);
    ambientBus = gainNode(ambient * 2);
    ambientBus.connect(master);

    white = makeNoise('white', 2.5);
    pink = makeNoise('pink', 3.1);
    brown = makeNoise('brown', 3.7);
    grain = makeNoise('grain', 1.7);

    // Generated valley reverb; no impulse-response file.
    const irLen = Math.floor(ctx.sampleRate * 2.8);
    const ir = ctx.createBuffer(2, irLen, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < irLen; i++) {
        lp += 0.32 * ((Math.random() * 2 - 1) - lp);
        d[i] = lp * Math.pow(1 - i / irLen, 3.2);
      }
    }
    reverb = ctx.createConvolver();
    reverb.buffer = ir;
    reverbOut = gainNode(0.8);
    reverb.connect(reverbOut).connect(master);
    sfxWet = gainNode(effects);
    ambientWet = gainNode(ambient * 2);
    sfxWet.connect(reverb);
    ambientWet.connect(reverb);
    return ctx;
  }

  // ------------------------------------------------------------------ voices
  function cleanupVoice(v) {
    if (v.done) return;
    v.done = true;
    clearTimeout(v.timer);
    v.timer = null;
    for (const s of v.allSources) s.onended = null;
    for (const n of v.nodes) n.disconnect();
    if (v.owner) v.owner.voices.delete(v);
    v.nodes.clear();
    v.sources.clear();
    voices.delete(v);
  }

  function stopVoice(v) {
    if (v.done) return;
    if (live()) {
      const now = ctx.currentTime;
      v.out.gain.cancelScheduledValues(now);
      v.out.gain.setTargetAtTime(0, now, 0.008);
      for (const s of v.sources) {
        if (!s._f27Stopped) {
          s._f27Stopped = true;
          s.stop(now + 0.04);
        }
      }
    }
  }

  function killVoice(v) {
    if (v.done) return;
    for (const s of v.sources) {
      if (ctx && ctx.state !== 'closed') s.stop();
    }
    cleanupVoice(v);
  }

  function setPannerPosition(p, v) {
    if (p.positionX) { p.positionX.value = v.x; p.positionY.value = v.y; p.positionZ.value = v.z; }
    else p.setPosition(v.x, v.y, v.z);
  }
  function makePanner(c, position, refDistance = 6, maxDistance = 90) {
    const p = c.createPanner();
    p.panningModel = 'HRTF';
    p.distanceModel = 'inverse';
    p.refDistance = Math.max(0.1, finite(refDistance, 6));
    p.maxDistance = Math.max(0.1, finite(maxDistance, 90));
    p.rolloffFactor = 1.1;
    setPannerPosition(p, readPos(position) || { x: env.x, y: env.y, z: env.z });
    return p;
  }

  function newVoice(dest, { volume: vol = 1, rate = 1, position = null, refDistance = 4, wet = 0, pan = 0, priority = 1 } = {}) {
    if (!live()) return null;
    if (voices.size >= 56) {
      let victim = null;
      for (const old of voices) {
        if (old.priority < priority && (!victim || old.priority < victim.priority)) victim = old;
      }
      if (!victim) return null;
      killVoice(victim);
    }
    const out = gainNode(Math.max(0, vol));
    const v = {
      out, nodes: new Set([out]), sources: new Set(), allSources: [],
      done: false, timer: null, priority, rate: clamp(finite(rate, 1), 0.25, 4),
      t0: ctx.currentTime + 0.008, end: 0,
    };
    if (position) {
      const p = makePanner(ctx, position, refDistance);
      v.nodes.add(p);
      out.connect(p).connect(dest);
      if (wet > 0) addWet(v, p, wet, dest);
    } else if (pan) {
      const p = panNode(pan);
      v.nodes.add(p);
      out.connect(p).connect(dest);
      if (wet > 0) addWet(v, p, wet, dest);
    } else {
      out.connect(dest);
      if (wet > 0) addWet(v, out, wet, dest);
    }
    voices.add(v);
    return v;
  }
  function addWet(v, from, wet, dest) {
    const isSfx = dest === sfxBus;
    let level = wet;
    if (!isSfx && dest !== ambientBus) level *= clamp(dest.gain.value, 0, 1);
    const send = gainNode(level);
    v.nodes.add(send);
    from.connect(send).connect(isSfx ? sfxWet : ambientWet);
  }

  function endSource(v, s) {
    if (v.done) return;
    v.sources.delete(s);
    if (v.sources.size === 0) cleanupVoice(v);
  }

  function envelope(g, t, dur, peak, attack, shape) {
    const p = Math.max(0.00002, peak);
    const a = clamp(attack, 0.001, dur * 0.85);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(p, t + a);
    if (shape === 'swell') {
      g.gain.linearRampToValueAtTime(p * 0.65, t + a + (dur - a) * 0.45);
      g.gain.linearRampToValueAtTime(0, t + dur);
    } else {
      g.gain.exponentialRampToValueAtTime(0.00001, t + dur);
      g.gain.linearRampToValueAtTime(0, t + dur + 0.005);
    }
  }

  function startInVoice(v, s, nodes, t, dur, offset) {
    v.nodes.add(s);
    for (const n of nodes) v.nodes.add(n);
    v.sources.add(s);
    v.allSources.push(s);
    s.onended = () => endSource(v, s);
    if (offset != null) s.start(t, offset);
    else s.start(t);
    s.stop(t + dur + 0.03);
    v.end = Math.max(v.end, t + dur + 0.03);
  }

  function noise(v, o = {}) {
    if (!v || v.done) return;
    const {
      at = 0, dur = 0.2, gain = 0.1, type = 'bandpass', freq = 1000, freqEnd = 0,
      q = 0.8, attack = 0.004, color = 'white', shape = 'decay',
    } = o;
    const t = v.t0 + at / v.rate;
    const d = Math.max(0.012, dur / v.rate);
    const s = ctx.createBufferSource();
    s.buffer = color === 'pink' ? pink : color === 'brown' ? brown : color === 'grain' ? grain : color === 'stream' ? streamLoop() : white;
    // Continuous noise can be longer than its buffer.
    s.loop = true;
    const f0 = clamp(freq * v.rate, 20, ctx.sampleRate * 0.45);
    const f = filter(type, f0, q);
    f.frequency.setValueAtTime(f0, t);
    if (freqEnd) f.frequency.exponentialRampToValueAtTime(clamp(freqEnd * v.rate, 20, ctx.sampleRate * 0.45), t + d);
    const g = gainNode(0);
    envelope(g, t, d, gain, attack / v.rate, shape);
    s.connect(f).connect(g).connect(v.out);
    const offset = Math.random() * s.buffer.duration * 0.8;
    startInVoice(v, s, [f, g], t, d, offset);
  }

  function tone(v, o = {}) {
    if (!v || v.done) return;
    const {
      at = 0, dur = 0.3, gain = 0.1, freq = 440, freqEnd = 0, type = 'sine',
      attack = 0.004, detune = 0, shape = 'decay', lowpass = 0, q = 0.7,
      mod = 0, modRatio = 1.414, modDecay = 0.5,
    } = o;
    const t = v.t0 + at / v.rate;
    const d = Math.max(0.012, dur / v.rate);
    const s = ctx.createOscillator();
    s.type = type;
    const f0 = clamp(freq * v.rate, 15, ctx.sampleRate * 0.45);
    s.frequency.setValueAtTime(f0, t);
    if (freqEnd) s.frequency.exponentialRampToValueAtTime(clamp(freqEnd * v.rate, 15, ctx.sampleRate * 0.45), t + d);
    s.detune.value = detune;
    const g = gainNode(0);
    envelope(g, t, d, gain, attack / v.rate, shape);
    const nodes = [g];
    if (lowpass) {
      const f = filter('lowpass', lowpass * v.rate, q);
      s.connect(f).connect(g);
      nodes.push(f);
    } else s.connect(g);
    g.connect(v.out);
    startInVoice(v, s, nodes, t, d, null);
    if (mod > 0) {
      const m = ctx.createOscillator();
      m.type = 'sine';
      m.frequency.setValueAtTime(clamp(f0 * modRatio, 15, ctx.sampleRate * 0.45), t);
      const depth = gainNode(0);
      depth.gain.setValueAtTime(mod * v.rate, t);
      depth.gain.exponentialRampToValueAtTime(0.01, t + Math.max(0.02, d * modDecay));
      m.connect(depth).connect(s.frequency);
      startInVoice(v, m, [depth], t, d, null);
    }
  }

  function finishVoice(v) {
    if (!v || v.done) return false;
    if (v.sources.size === 0) { cleanupVoice(v); return false; }
    // Safety net if the browser fails to deliver onended.
    const check = () => {
      if (v.done) return;
      if (!live()) { cleanupVoice(v); return; }
      if (ctx.state === 'running' && ctx.currentTime >= v.end + 0.2) {
        killVoice(v);
        return;
      }
      const remain = Math.max(0.5, v.end - ctx.currentTime + 0.4);
      v.timer = setTimeout(check, remain * 1000);
    };
    v.timer = setTimeout(check, Math.max(0.5, v.end - ctx.currentTime + 0.5) * 1000);
    return true;
  }

  function streamLoop() {
    if (!streamBuffer) streamBuffer = makeNoise('stream', 4);
    return streamBuffer;
  }

  // ------------------------------------------------------------------ recipes
  function bellRecipe(v, { base = 146.83, length = 4.6, level = 0.16, at = 0, bright = 1 } = {}) {
    // Bronze bell partials: hum, prime, tierce, quint, nominal and higher inharmonic modes.
    const partials = [
      [0.5, 0.55, 1.0], [1, 0.72, 0.82], [1.183, 0.48, 0.68], [1.506, 0.34, 0.55],
      [2, 0.42, 0.46], [2.514, 0.22, 0.32], [2.662, 0.17, 0.26], [3.011, 0.12, 0.2], [4.166, 0.07, 0.13],
    ];
    partials.forEach(([r, a, d], i) => {
      const amp = i >= 5 ? a * bright : a;
      tone(v, {
        at, freq: base * r, dur: length * d, gain: level * amp * 0.55,
        attack: i === 0 ? 0.018 : 0.006, detune: i % 2 ? 2.5 : -2.5,
        mod: i === 1 ? base * 0.8 : 0, modRatio: 1.414, modDecay: 0.35,
      });
    });
  }

  function footRecipe(v, surface, level = 1, at = 0) {
    const vary = rand(0.92, 1.08);
    if (surface === 'cobblestone') {
      noise(v, { at, dur: 0.045, gain: 0.13 * level, type: 'bandpass', freq: 2400 * vary, freqEnd: 1300, q: 1.1, attack: 0.0015 });
      noise(v, { at: at + 0.008, dur: 0.075, gain: 0.075 * level, type: 'bandpass', freq: 1150 * vary, freqEnd: 650, q: 1.8 });
      tone(v, { at, dur: 0.065, gain: 0.075 * level, freq: 185 * vary, freqEnd: 105, type: 'triangle' });
      // faint wet-stone tick from the toe
      noise(v, { at: at + 0.065, dur: 0.035, gain: 0.035 * level, type: 'highpass', freq: 3200, q: 0.7 });
    } else {
      // Heel compression followed by toe push: two granular envelopes.
      noise(v, { at, dur: 0.15, gain: 0.19 * level, type: 'bandpass', freq: 1050 * vary, freqEnd: 760, q: 0.65, attack: 0.018, color: 'grain', shape: 'swell' });
      noise(v, { at: at + 0.105, dur: 0.13, gain: 0.14 * level, type: 'bandpass', freq: 1750 * vary, freqEnd: 980, q: 0.8, attack: 0.012, color: 'grain', shape: 'swell' });
      noise(v, { at, dur: 0.12, gain: 0.07 * level, type: 'lowpass', freq: 320, color: 'brown', attack: 0.012 });
    }
  }

  const RECIPES = {
    swing(v) {
      const r = rand(0.92, 1.08);
      noise(v, { dur: 0.13, gain: 0.26, freq: 420 * r, freqEnd: 1900 * r, q: 1.3, attack: 0.09, color: 'pink', shape: 'swell' });
      noise(v, { at: 0.07, dur: 0.22, gain: 0.22, freq: 2300 * r, freqEnd: 520, q: 1.0, attack: 0.025, color: 'pink' });
      tone(v, { at: 0.06, dur: 0.19, gain: 0.018, freq: 1850 * r, freqEnd: 1250, attack: 0.03 });
    },
    parry(v) { metalRecipe(v, 1); },
    block(v) { metalRecipe(v, 0.86); },
    dodge(v) {
      noise(v, { dur: 0.32, gain: 0.20, freq: 1350, freqEnd: 300, q: 0.75, attack: 0.035, color: 'pink', shape: 'swell' });
      noise(v, { at: 0.02, dur: 0.18, gain: 0.07, type: 'highpass', freq: 1800, color: 'grain', attack: 0.02 });
      footRecipe(v, env.surface, 0.8, 0.015);
      footRecipe(v, env.surface, 0.65, 0.23);
    },
    hit(v) {
      tone(v, { dur: 0.18, gain: 0.23, freq: 150, freqEnd: 52 });
      noise(v, { dur: 0.12, gain: 0.25, type: 'lowpass', freq: 2600, freqEnd: 380 });
      noise(v, { dur: 0.05, gain: 0.09, type: 'highpass', freq: 2800 });
    },
    lock(v) {
      tone(v, { dur: 0.16, gain: 0.08, freq: 880, attack: 0.003 });
      tone(v, { at: 0.065, dur: 0.24, gain: 0.07, freq: 1320 });
    },
    ui(v) {
      tone(v, { dur: 0.075, gain: 0.08, freq: 660, freqEnd: 740 });
      tone(v, { at: 0.025, dur: 0.10, gain: 0.035, freq: 990 });
    },
    bell(v, o) {
      // Vigil motif: a bell and its answer a perfect fifth above.
      bellRecipe(v, { base: 392, length: 2.8, level: 0.15, bright: 0.7 });
      if (!o.soft) bellRecipe(v, { base: 588, length: 2.2, level: 0.065, at: 0.7, bright: 0.5 });
    },
    boss(v) {
      tone(v, { dur: 1.65, gain: 0.17, type: 'sawtooth', freq: 82, freqEnd: 46, attack: 0.18, shape: 'swell', lowpass: 380, q: 1.4 });
      tone(v, { dur: 1.55, gain: 0.11, type: 'sawtooth', freq: 86.7, freqEnd: 49, attack: 0.22, shape: 'swell', lowpass: 520, detune: 8 });
      noise(v, { dur: 1.6, gain: 0.25, freq: 300, freqEnd: 720, q: 0.9, attack: 0.2, color: 'brown', shape: 'swell' });
    },
    stream(v) {
      noise(v, { dur: 1.4, gain: 0.16, freq: 1200, freqEnd: 700, q: 0.5, attack: 0.2, color: 'stream', shape: 'swell' });
    },
    footstep(v, o) { footRecipe(v, normalizeSurface(o.surface) || env.surface, 1); },
    stepStone(v) { footRecipe(v, 'cobblestone', 1); },
    stepSnow(v) { footRecipe(v, 'snow', 1); },
    bossPhase(v, o) {
      const ph = clamp(Math.round(finite(o.phase, 1)), 1, 3);
      // Distinct descending roots; later phases gain a tritone / fifth tension.
      const root = [0, 55, 49, 43.65][ph];
      tone(v, { dur: 3.2, gain: 0.24, freq: root, freqEnd: root * 0.94, attack: 0.38, shape: 'swell' });
      tone(v, { dur: 3.0, gain: 0.10, type: 'sawtooth', freq: root * 2, attack: 0.5, shape: 'swell', lowpass: 240 + ph * 110, q: 2.2 });
      tone(v, { dur: 2.8, gain: 0.075, type: 'triangle', freq: root * 3, detune: -6, attack: 0.6, shape: 'swell' });
      if (ph >= 2) tone(v, { dur: 2.6, gain: 0.06, type: 'sawtooth', freq: root * (ph === 3 ? 2.828 : 4.01), attack: 0.7, shape: 'swell', lowpass: 480, q: 1.5 });
      noise(v, { dur: 2.8, gain: 0.22 + ph * 0.035, type: 'lowpass', freq: 180, freqEnd: 420 + ph * 120, color: 'brown', attack: 0.45, shape: 'swell' });
      bellRecipe(v, { base: root * 4 * 1.68, length: 2.4, level: 0.045, at: 0.12, bright: 0.4 });
    },
    ice(v) {
      noise(v, { dur: 0.35, gain: 0.23, type: 'highpass', freq: 1800, freqEnd: 4200, q: 0.8, attack: 0.002 });
      tone(v, { dur: 0.32, gain: 0.17, freq: 115, freqEnd: 43 });
      const shards = [1760, 2347, 2960, 3520, 4186, 2637];
      shards.forEach((f, i) => tone(v, {
        at: i * rand(0.025, 0.045), dur: rand(0.22, 0.65), gain: 0.045 / (1 + i * 0.18),
        freq: f * rand(0.96, 1.04), freqEnd: f * 0.97, attack: 0.002,
      }));
      noise(v, { at: 0.06, dur: 0.65, gain: 0.12, freq: 2800, freqEnd: 900, color: 'grain', q: 0.7 });
    },
    flame(v) {
      tone(v, { dur: 0.55, gain: 0.24, freq: 105, freqEnd: 36, attack: 0.008 });
      noise(v, { dur: 1.15, gain: 0.34, type: 'lowpass', freq: 2200, freqEnd: 320, q: 0.9, attack: 0.025, color: 'pink', shape: 'swell' });
      noise(v, { at: 0.03, dur: 0.95, gain: 0.13, type: 'highpass', freq: 1600, freqEnd: 3200, attack: 0.08, color: 'white', shape: 'swell' });
      for (let i = 0; i < 5; i++) {
        noise(v, { at: 0.12 + i * rand(0.09, 0.15), dur: 0.035, gain: rand(0.04, 0.09), freq: rand(1200, 3500), q: 1.2, color: 'grain' });
      }
    },
    stomp(v) {
      tone(v, { dur: 0.7, gain: 0.30, freq: 88, freqEnd: 30, attack: 0.003 });
      noise(v, { dur: 0.85, gain: 0.30, type: 'lowpass', freq: 900, freqEnd: 120, color: 'brown' });
    },
    shatter(v) {
      for (let i = 0; i < 8; i++) {
        tone(v, { at: i * 0.045, dur: rand(0.4, 1.1), gain: 0.045, freq: [587, 880, 1175, 1568][i % 4], mod: 80, modRatio: 2.76 });
      }
      noise(v, { dur: 1.2, gain: 0.15, freq: 3500, freqEnd: 600, color: 'grain', q: 0.6 });
    },
  };
  function metalRecipe(v, level) {
    const base = rand(510, 570);
    noise(v, { dur: 0.055, gain: 0.22 * level, type: 'highpass', freq: 2500, attack: 0.001 });
    tone(v, { dur: 0.12, gain: 0.12 * level, freq: 220, freqEnd: 110 });
    [[1, 0.11, 0.75], [1.47, 0.085, 0.58], [2.09, 0.065, 0.46], [2.76, 0.05, 0.34], [3.91, 0.032, 0.23]].forEach(([r, a, d], i) => {
      tone(v, { freq: base * r, dur: d, gain: a * level, attack: 0.0015, mod: i === 0 ? base * 1.8 : 0, modRatio: 2.41, modDecay: 0.25 });
    });
    for (let i = 0; i < 3; i++) {
      noise(v, { at: 0.035 + i * 0.035, dur: 0.045, gain: 0.065 * level, type: 'bandpass', freq: rand(4000, 7000), q: 1.5 });
    }
  }
  function normalizeSurface(s) {
    if (s == null) return null;
    if (typeof s !== 'string') return null;
    if (['cobble', 'cobblestone', 'stone', 'paved', 'road', 'bridge', 'wood', '石板', '石板路'].includes(s)) return 'cobblestone';
    if (['snow', 'ice', 'snowfield', '雪', '雪地'].includes(s)) return 'snow';
    return null;
  }
  function resolveName(name) {
    if (typeof name !== 'string') return null;
    if (Object.hasOwn(RECIPES, name)) return name;
    return Object.hasOwn(ALIASES, name) ? ALIASES[name] : null;
  }
  function count(name) { counts[name] = (counts[name] || 0) + 1; }

  function playSound(name, options = {}, position = null, emitter = null) {
    if (disposed) return false;
    const key = resolveName(name);
    if (!key) return false;
    const o = options || {};
    if (!unlocked || !live() || muted || volume <= 0) return false;
    const isAmbient = !!emitter;
    if (isAmbient ? ambient <= 0 : effects <= 0) return false;
    if (typeof document !== 'undefined' && document.hidden) return false;

    // Core and content both emit some combat sounds in the same frame; coalesce them.
    if (!emitter && ['swing', 'hit', 'dodge', 'parry', 'block'].includes(key)) {
      const now = performance.now();
      const prev = recent.get(key);
      if (prev !== undefined && now - prev < 35) return true;
      recent.set(key, now);
    }
    const vol = clamp(finite(o.volume, 1), 0, 4) * (o.soft ? 0.35 : 1);
    if (vol <= 0) return false;
    const dest = isAmbient ? emitter.node.input : sfxBus;
    const wet = isAmbient ? 0 : key === 'bell' ? 0.32 : ['bossPhase', 'boss', 'ice', 'shatter'].includes(key) ? 0.16 : ['parry', 'block'].includes(key) ? 0.08 : 0;
    const isStep = key === 'footstep' || key === 'stepStone' || key === 'stepSnow';
    const v = newVoice(dest, {
      volume: vol, rate: o.rate ?? 1, position,
      refDistance: o.refDistance ?? 4, wet, pan: finite(o.pan, 0),
      priority: isStep ? 0 : key === 'bossPhase' ? 3 : 2,
    });
    if (!v) return false;
    if (emitter) {
      v.owner = emitter;
      emitter.voices.add(v);
    }
    RECIPES[key](v, o);
    const ok = finishVoice(v);
    if (ok) {
      count(key);
      if (isStep) count(key === 'stepStone' ? 'footstepsCobblestone' : key === 'stepSnow' ? 'footstepsSnow' : (normalizeSurface(o.surface) || env.surface) === 'cobblestone' ? 'footstepsCobblestone' : 'footstepsSnow');
    }
    return ok;
  }

  // ------------------------------------------------------------------ ambient loops
  function buildSoundscape() {
    if (!live() || scape) return;
    const nodes = new Set(), sources = [];
    const keep = n => { nodes.add(n); return n; };
    const g = value => keep(gainNode(value));
    const f = (type, freq, q) => keep(filter(type, freq, q));
    const p = pan => keep(panNode(pan));

    function loop(buf, rate = 1) {
      const s = keep(ctx.createBufferSource());
      s.buffer = buf;
      s.loop = true;
      s.playbackRate.value = rate;
      sources.push(s);
      s._f27Offset = Math.random() * buf.duration * 0.8;
      return s;
    }
    function osc(type, freq, detune = 0) {
      const s = keep(ctx.createOscillator());
      s.type = type;
      s.frequency.value = freq;
      s.detune.value = detune;
      sources.push(s);
      return s;
    }

    const bus = g(0);
    bus.connect(ambientBus);

    // Global dragon-breath wind.
    const windSrc = loop(pink);
    const windBand = f('bandpass', 320, 0.8);
    const windLow = f('lowpass', 900, 0.6);
    const windGain = g(0);
    const windPan = p(0);
    windSrc.connect(windBand).connect(windLow).connect(windGain).connect(windPan).connect(bus);

    const warmSrc = loop(brown, 0.9);
    const warmFilter = f('bandpass', 380, 0.55);
    const warmGain = g(0);
    warmSrc.connect(warmFilter).connect(warmGain).connect(bus);

    // Deep ley-line rumble, with harmonics so small speakers still suggest the sub-bass.
    const leyGain = g(0);
    const leyLow = f('lowpass', 145, 0.8);
    leyLow.connect(leyGain).connect(bus);
    const sub = osc('sine', 43);
    const sub2 = osc('sine', 86.2);
    const subGain = g(0.65), sub2Gain = g(0.20);
    sub.connect(subGain).connect(leyLow);
    sub2.connect(sub2Gain).connect(leyLow);
    const rumble = loop(brown, 0.65);
    const rumbleGain = g(0.7);
    rumble.connect(rumbleGain).connect(leyLow);

    // Town zone bus.
    const town = g(0);
    town.connect(bus);
    const hearthSrc = loop(brown, 1.0);
    const hearthFilter = f('lowpass', 480, 0.5);
    const hearth = g(0.075);
    const hearthPan = p(-0.35);
    hearthSrc.connect(hearthFilter).connect(hearth).connect(hearthPan).connect(town);

    // Temperature tower: narrow resonant brass-pipe resonances.
    const tower = g(0);
    tower.connect(bus);
    const pipeSrc = loop(pink, 0.85);
    const pipeFilters = [];
    [[174.6, 16, 0.55], [349.2, 18, 0.30], [523.8, 14, 0.16], [698.4, 12, 0.08]].forEach(([freq, q, level], i) => {
      const pf = f('bandpass', freq, q);
      const pg = g(level);
      const pp = p(i % 2 ? 0.3 : -0.25);
      pipeSrc.connect(pf).connect(pg).connect(pp).connect(tower);
      pipeFilters.push({ f: pf, base: freq });
    });
    const hum = osc('triangle', 87.3);
    const humFilter = f('lowpass', 260, 2);
    const humGain = g(0.025);
    hum.connect(humFilter).connect(humGain).connect(tower);

    // Open snowfield: two decorrelated channels with independent motion.
    const snow = g(0);
    snow.connect(bus);
    const open = [];
    for (const side of [-1, 1]) {
      const src = loop(pink, side < 0 ? 0.93 : 1.06);
      const bp = f('bandpass', 650, 1.2);
      const lp = f('lowpass', 2400, 0.6);
      const og = g(0.22);
      const op = p(side * 0.75);
      src.connect(bp).connect(lp).connect(og).connect(op).connect(snow);
      open.push({ bp, lp, og, op, side });
    }

    // Canyon: darker, more resonant howl.
    const canyon = g(0);
    canyon.connect(bus);
    const canSrc = loop(pink, 0.72);
    const canBand = f('bandpass', 290, 3.2);
    const canGain = g(0.32);
    const canPan = p(0);
    canSrc.connect(canBand).connect(canGain).connect(canPan).connect(canyon);
    const canHowl = f('bandpass', 580, 5);
    const canHowlGain = g(0.12);
    canSrc.connect(canHowl).connect(canHowlGain).connect(canyon);

    scape = {
      nodes, sources, bus, windBand, windLow, windGain, windPan, warmGain,
      leyGain, leyLow, sub, sub2, town, tower, snow, canyon, hearth,
      pipeFilters, hum, open, canBand, canGain, canPan, canHowl,
    };
    const now = ctx.currentTime;
    for (const s of sources) {
      if (s.buffer) s.start(now, s._f27Offset);
      else s.start(now);
    }
    applySoundscape(true);
    smooth(bus.gain, 1, 0.8);
  }

  function applySoundscape(force = false) {
    if (!live() || !scape) return;
    const P = BREATH_PROFILES[env.phase] || BREATH_PROFILES.inhale;
    const k = env.progress * env.progress * (3 - 2 * env.progress);
    const val = key => lerp(P[key][0], P[key][1], k);
    const t = env.clock || 0;
    const gust = 0.5 + 0.28 * Math.sin(t * 0.37) + 0.22 * Math.sin(t * 0.83 + 1.7);
    const s = scape;
    const tc = 1.1;
    const shake = clamp(env.vibration / 100, 0, 1);
    const aftershock = env.phase === 'stir' ? 1 + 0.35 * Math.max(0, Math.sin(t * 3.1)) * (1 - env.progress) : 1;

    const band = val('band') * (0.9 + gust * 0.2);
    const target = {
      band, low: val('low'), q: val('q'), wind: val('wind') * (0.82 + gust * 0.3),
      sub: val('sub') * (1 + shake * 0.25) * aftershock * (env.bossActive ? 1.12 : 1),
      subFreq: val('subFreq'), warm: val('warm') * (1 + clamp(env.heat / 100, 0, 1) * 0.35),
    };
    env.target = target;

    smooth(s.windBand.frequency, band, tc);
    smooth(s.windBand.Q, target.q, tc);
    smooth(s.windLow.frequency, target.low, tc);
    smooth(s.windGain.gain, target.wind, tc);
    setPan(s.windPan, Math.sin(t * 0.19) * 0.35, 1.2);
    smooth(s.warmGain.gain, target.warm, tc);
    smooth(s.leyGain.gain, target.sub, tc);
    smooth(s.sub.frequency, target.subFreq, tc);
    smooth(s.sub2.frequency, target.subFreq * 2.005, tc);
    smooth(s.leyLow.frequency, 110 + target.sub * 350, tc);

    const m = env.mix;
    const ztc = force ? 0.05 : 0.65;
    // Equal-power crossfade between zone layers.
    const eq = w => Math.sqrt(clamp(w, 0, 1));
    smooth(s.town.gain, eq(m.town), ztc);
    smooth(s.tower.gain, eq(m.tower), ztc);
    smooth(s.snow.gain, eq(m.snow), ztc);
    smooth(s.canyon.gain, eq(m.canyon), ztc);
    smooth(s.bus.gain, env.listening ? 0.55 : 1, 0.6);

    smooth(s.hearth.gain, 0.065 + 0.02 * Math.sin(t * 2.3) * Math.sin(t * 0.71), 0.2);

    const breathRatio = target.wind / 0.18;
    for (const pf of s.pipeFilters) smooth(pf.f.frequency, pf.base * (1 + 0.012 * Math.sin(t * 0.45) + (env.phase === 'exhale' ? 0.015 : 0)), tc);
    smooth(s.hum.frequency, env.phase === 'hold' ? 88.5 : 87.3, tc);

    const strength = 0.45 + breathRatio * 0.55;
    for (const o of s.open) {
      const wave = Math.sin(t * (o.side < 0 ? 0.31 : 0.43) + o.side * 1.4);
      smooth(o.bp.frequency, clamp(target.band * (1.05 + 0.32 * wave), 120, 3000), tc);
      smooth(o.bp.Q, Math.max(0.7, target.q * 1.15), tc);
      smooth(o.lp.frequency, Math.max(450, target.low), tc);
      smooth(o.og.gain, (0.16 + 0.09 * (0.5 + 0.5 * wave)) * strength, tc);
      setPan(o.op, o.side * (0.62 + 0.2 * Math.sin(t * 0.23 + o.side)), 1.0);
    }
    smooth(s.canBand.frequency, 220 + target.band * 0.22 + 45 * Math.sin(t * 0.29), tc);
    smooth(s.canHowl.frequency, 430 + target.band * 0.35, tc);
    smooth(s.canGain.gain, 0.28 * strength, tc);
    setPan(s.canPan, Math.sin(t * 0.27) * 0.65, 1.0);
  }

  function ambientEvent(dest, weight, fn, { pan = 0, wet = 0, level = 1, name = '' } = {}) {
    if (!live() || !unlocked || muted || volume <= 0 || ambient <= 0 || weight < 0.03) return false;
    if (typeof document !== 'undefined' && document.hidden) return false;
    if (voices.size > 40 && name !== 'townBell') return false;
    const v = newVoice(dest, { volume: level, pan, wet, priority: 0 });
    if (!v) return false;
    fn(v);
    const ok = finishVoice(v);
    if (ok && name) count(name);
    return ok;
  }

  function updateAmbientEvents(dt) {
    if (!scape || dt <= 0) return;
    const T = env.timers;
    const m = env.mix;

    T.crackle -= dt;
    if (T.crackle <= 0) {
      T.crackle = rand(0.08, 0.42);
      ambientEvent(scape.town, m.town, v => {
        const n = Math.random() < 0.25 ? 2 : 1;
        for (let i = 0; i < n; i++) {
          noise(v, { at: i * rand(0.025, 0.07), dur: rand(0.012, 0.045), gain: rand(0.025, 0.085), freq: rand(900, 3200), q: rand(0.7, 1.8), color: 'grain', attack: 0.001 });
        }
      }, { pan: rand(-0.55, -0.15), name: 'hearthCrackle' });
    }

    T.bell -= dt;
    if (T.bell <= 0) {
      if (m.town > 0.15 && !env.listening) {
        const pan = listenerPan(8, 22);
        ambientEvent(scape.town, m.town, v => {
          bellRecipe(v, { base: 146.83, length: 5.5, level: 0.13, bright: 0.35 });
          if (Math.random() < 0.35) bellRecipe(v, { base: 220, length: 4.8, level: 0.075, at: 2.2, bright: 0.3 });
        }, { pan: pan * 0.7, wet: 0.75, name: 'townBell' });
        T.bell = rand(13, 23);
      } else T.bell = 1.5;
    }

    T.tick -= dt;
    if (T.tick <= 0) {
      if (T.tick < -1) T.tick = 0;
      T.tick += 1;
      T.tickSide ^= 1;
      const high = T.tickSide === 1;
      ambientEvent(scape.tower, m.tower, v => {
        tone(v, { dur: 0.045, gain: 0.045, freq: high ? 1850 : 1420, freqEnd: high ? 1500 : 1180, type: 'triangle', attack: 0.001 });
        noise(v, { dur: 0.025, gain: 0.055, freq: high ? 3200 : 2500, q: 2.2, attack: 0.001 });
        // faint escapement rebound
        noise(v, { at: 0.055, dur: 0.018, gain: 0.018, freq: 2100, q: 2 });
      }, { pan: high ? 0.18 : 0.08, wet: 0.15, name: 'towerTick' });
    }
  }

  let listenerForwardX = 0, listenerForwardZ = -1;
  function listenerPan(x, z) {
    const dx = x - env.x, dz = z - env.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.01) return 0;
    // right vector for forward (fx, fz) with Y up is (-fz, fx)
    return clamp((dx * -listenerForwardZ + dz * listenerForwardX) / d, -1, 1);
  }

  // ------------------------------------------------------------------ lifecycle
  function resumeContext() {
    if (live() && (ctx.state === 'suspended' || ctx.state === 'interrupted')) {
      const p = ctx.resume();
      if (p && typeof p.then === 'function') {
        p.then(undefined, err => console.warn('[floor027] AudioContext resume failed', err));
      }
    }
  }

  function unlock() {
    if (disposed) return;
    if (unlocked) { resumeContext(); return; }
    unlocked = true;
    bgm.unlock();
    const c = ensureContext();
    if (c) {
      resumeContext();
      buildSoundscape();
    }
    if (currentTrack) bgm.play(currentTrack);
    for (const e of emitters.values()) startEmitter(e);
  }

  function playBgm(track) {
    if (disposed || !Object.hasOwn(BGM_TRACKS, track) || track === currentTrack) return;
    currentTrack = track;
    if (unlocked) bgm.play(track);
  }

  /** Non-positional one-shot. */
  async function playSfx(name, options = {}) {
    return playSound(name, options || {});
  }
  /** Alias matching the content audio interface. */
  async function play(name, options = {}) {
    return playSound(name, options || {});
  }

  /** Positional one-shot through a PannerNode. */
  async function playAt(name, position, options = {}) {
    const o = options || {};
    return playSound(name, { ...o, refDistance: o.refDistance ?? 4 }, position || { x: env.x, y: env.y, z: env.z });
  }

  function startEmitter(e) {
    if (!live() || e.node || !unlocked || e.removed) return;
    const key = resolveName(e.sound);
    if (!key) {
      console.warn('[floor027] unknown audio emitter sound', e.id, e.sound);
      return;
    }
    const input = gainNode(1);
    const panner = makePanner(ctx, e.position, e.refDistance, e.maxDistance);
    const gain = gainNode(e.volume);
    input.connect(panner).connect(gain).connect(ambientBus);
    e.node = { src: null, input, panner, gain, wet: null };

    if (e.loop) {
      const src = ctx.createBufferSource();
      src.buffer = key === 'stream' ? streamLoop() : pink;
      src.loop = true;
      src.connect(input);
      e.node.src = src;
      src.onended = () => src.disconnect();
      src.start(ctx.currentTime, Math.random() * src.buffer.duration * 0.5);
    } else {
      const wet = gainNode(0.35);
      gain.connect(wet).connect(ambientWet);
      e.node.wet = wet;
      const interval = Math.max(0.25, finite(e.interval, 9));
      const tick = () => {
        if (e.removed || !live()) return;
        playSound(key, { volume: 1 }, null, e);
        e.timer = setTimeout(tick, interval * 1000);
      };
      e.timer = setTimeout(tick, interval * 1000 * Math.random());
    }
  }

  /**
   * Register a spatial emitter. loop=true streams synthesized audio; otherwise it retriggers
   * every interval seconds. Returns a handle { setPosition, setVolume, remove }.
   */
  function addEmitter(id, { sound, position, loop = true, volume: vol = 0.6, refDistance = 6, maxDistance = 90, interval = 9 }) {
    removeEmitter(id);
    const pos = readPos(position) || { x: 0, y: 0, z: 0 };
    const e = { id, sound, position: pos, loop, volume: finite(vol, 0.6), refDistance, maxDistance, interval, node: null, timer: null, removed: false, voices: new Set() };
    if (!disposed) emitters.set(id, e);
    else e.removed = true;
    if (unlocked) startEmitter(e);
    return {
      id,
      setPosition(p) {
        const next = readPos(p);
        if (!next || e.removed) return;
        e.position = next;
        if (e.node) setPannerPosition(e.node.panner, e.position);
      },
      setVolume(v) {
        e.volume = Math.max(0, finite(v, e.volume));
        if (e.node) smooth(e.node.gain.gain, e.volume, 0.03);
      },
      remove() { if (emitters.get(id) === e) removeEmitter(id); },
    };
  }

  function removeEmitter(id) {
    const e = emitters.get(id);
    if (!e) return;
    e.removed = true;
    clearTimeout(e.timer);
    e.timer = null;
    for (const v of e.voices) if (!v.done) killVoice(v);
    e.voices.clear();
    if (e.node) {
      const n = e.node;
      if (n.src && ctx && ctx.state !== 'closed') n.src.stop();
      for (const node of [n.src, n.input, n.panner, n.gain, n.wet]) if (node) node.disconnect();
      e.node = null;
    }
    emitters.delete(id);
  }

  /** Update the listener from the camera each frame. */
  function updateListener(camera) {
    if (!live() || !camera) return;
    const l = ctx.listener;
    const p = camera.position;
    const fwd = camera.getWorldDirection(TMP_F);
    const up = TMP_U.set(0, 1, 0).applyQuaternion(camera.quaternion);
    const h = Math.hypot(fwd.x, fwd.z);
    if (h > 0.001) { listenerForwardX = fwd.x / h; listenerForwardZ = fwd.z / h; }
    if (l.positionX) {
      l.positionX.value = p.x; l.positionY.value = p.y; l.positionZ.value = p.z;
      l.forwardX.value = fwd.x; l.forwardY.value = fwd.y; l.forwardZ.value = fwd.z;
      l.upX.value = up.x; l.upY.value = up.y; l.upZ.value = up.z;
    } else {
      l.setPosition(p.x, p.y, p.z);
      l.setOrientation(fwd.x, fwd.y, fwd.z, up.x, up.y, up.z);
    }
  }
  const TMP_F = new THREE.Vector3();
  const TMP_U = new THREE.Vector3();

  // ------------------------------------------------------------------ game state
  function bossTransition(phase) {
    const ph = clamp(Math.round(finite(phase, 1)), 1, 3);
    env.bossActive = true;
    env.bossPhase = ph;
    env.control = 0;
    return playSound('bossPhase', { phase: ph, volume: 0.9 });
  }

  function bossLand(d) {
    const skill = d.skill || '';
    let sound = null;
    if (skill === 'breath' || skill === 'valveBurst' || skill === 'dive') sound = 'flame';
    else if (['stomp', 'tripleStomp', 'gaze', 'sweep', 'charge'].includes(skill)) sound = 'ice';
    else if (skill === 'roar') sound = 'boss';
    else if (skill === 'bellChaos') sound = 'bell';
    else if (d.element) sound = resolveName(d.element);
    if (!sound) return false;

    const p = readPos(d.area) || readPos(d.pos);
    let vol = 0.8;
    let pan = 0;
    if (p) {
      const dist = Math.hypot(p.x - env.x, p.z - env.z);
      vol *= clamp(1.15 - dist / 65, 0.45, 1);
      pan = listenerPan(p.x, p.z) * 0.55;
    }
    const ok = playSound(sound, { volume: vol, pan });
    if (skill === 'stomp' || skill === 'tripleStomp' || skill === 'dive') {
      playSound('stomp', { volume: vol * 0.65, pan });
    }
    return ok;
  }

  /** Receives content events from main.js (ctx.onEvent). */
  function handleEvent(type, detail = {}) {
    if (disposed || typeof type !== 'string') return false;
    const d = detail || {};
    switch (type) {
      case 'boss:start':
        env.listening = false;
        return bossTransition(1);
      case 'boss:phase': {
        const ph = clamp(Math.round(finite(d.phase, 1)), 1, 3);
        if (env.bossActive && env.bossPhase === ph) return false;
        const ok = bossTransition(ph);
        if (ph === 2) playSound('flame', { volume: 0.4 });
        if (ph === 3) playSound('ice', { volume: 0.4 });
        return ok;
      }
      case 'boss:land': return bossLand(d);
      case 'boss:valve':
        return d.mode === 'blowback' ? playSound('flame', { volume: 0.55 }) : false;
      case 'boss:listen':
        env.listening = true;
        env.control = 0;
        return true;
      case 'boss:telegraph':
      case 'boss:switch':
        env.listening = false;
        return true;
      case 'boss:roarLanded':
        return playSound('stomp', { volume: 0.6 });
      case 'boss:shatter':
        env.listening = false;
        return playSound('shatter', { volume: 0.7 });
      case 'boss:wipe':
      case 'boss:complete':
        env.bossActive = false;
        env.bossPhase = 0;
        env.listening = false;
        return true;
      case 'breath:scaldDamage':
        return playSound('flame', { volume: 0.3 });
      default:
        return false;
    }
  }

  const ZONE_MIXES = {
    town: { town: 1, tower: 0, canyon: 0, snow: 0 },
    plaza: { town: 1, tower: 0, canyon: 0, snow: 0 },
    watchtower: { town: 1, tower: 0, canyon: 0, snow: 0 },
    guild: { town: 1, tower: 0, canyon: 0, snow: 0 },
    thermo: { town: 0, tower: 1, canyon: 0, snow: 0 },
    tower: { town: 0, tower: 1, canyon: 0, snow: 0 },
    ravine: { town: 0, tower: 0, canyon: 0.45, snow: 0.55 },
    corridor: { town: 0, tower: 0, canyon: 1, snow: 0 },
    canyon: { town: 0, tower: 0, canyon: 1, snow: 0 },
    boss: { town: 0, tower: 0, canyon: 0.7, snow: 0.3 },
    arena: { town: 0, tower: 0, canyon: 0.7, snow: 0.3 },
    snow: { town: 0, tower: 0, canyon: 0, snow: 1 },
    snowfield: { town: 0, tower: 0, canyon: 0, snow: 1 },
  };

  /**
   * Per-frame soundscape update.
   * state: position, zone, surface, breath (BreathSystem or snapshot), paused, dodging, boss.
   */
  function update(dt, state = {}) {
    if (disposed) return;
    const s = state || {};
    const step = clamp(finite(dt, 0), 0, 0.25);
    const paused = !!s.paused;
    env.clock = (env.clock || 0) + (paused ? 0 : step);

    const b = s.breath;
    let nextPhase = null;
    if (b && typeof b === 'object') {
      nextPhase = phaseId(b.phase);
      if (nextPhase) {
        const period = finite(b.effectivePeriod, finite(b.period, env.period));
        if (period > 0) env.period = period;
        if (typeof b.phaseProgress === 'function') {
          env.progress = clamp(finite(b.phaseProgress(), 0), 0, 1);
        } else if (Number.isFinite(b.phaseProgress)) {
          env.progress = clamp(b.phaseProgress, 0, 1);
        } else if (Number.isFinite(b.progress)) {
          env.progress = clamp(b.progress, 0, 1);
        } else if (Number.isFinite(b.time)) {
          const d = env.period / 4;
          env.progress = (((b.time % d) + d) % d) / d;
        }
        env.time = finite(b.time, env.time);
        env.heat = finite(b.heat, env.heat);
        env.vibration = finite(b.vibration, env.vibration);
      }
    } else if (typeof b === 'string') nextPhase = phaseId(b);
    if (!nextPhase) nextPhase = phaseId(s.phase);

    if (nextPhase) {
      if (!(b && typeof b === 'object')) {
        if (Number.isFinite(s.phaseProgress)) env.progress = clamp(s.phaseProgress, 0, 1);
        else if (nextPhase !== env.phase) env.progress = 0;
        else if (!paused) env.progress = clamp(env.progress + step / (env.period / 4), 0, 0.999);
      }
    } else if (!paused) {
      // Standalone fallback clock only when no game breath state is supplied.
      env.time = (env.time + step) % env.period;
      const q = env.time / (env.period / 4);
      nextPhase = PHASE_ORDER[Math.floor(q) % 4];
      env.progress = q - Math.floor(q);
    }
    if (nextPhase && nextPhase !== env.phase) {
      env.phase = nextPhase;
      env.control = 0;
    }

    const pos = readPos(s.position || s.player);
    if (pos) {
      const dist = env.hasPosition ? Math.hypot(pos.x - env.x, pos.z - env.z) : 0;
      env.x = pos.x; env.y = pos.y; env.z = pos.z;
      const had = env.hasPosition;
      env.hasPosition = true;
      env.surface = normalizeSurface(s.surface) || surfaceAt(pos.x, pos.z);
      const zid = typeof s.zone === 'object' && s.zone ? s.zone.id : s.zone;
      env.zone = zid || zoneAt(pos.x, pos.z).id;
      env.mix = zoneMixAt(pos.x, pos.z);

      // Teleports and respawns must not generate a burst of footsteps.
      if (!had || dist > Math.max(4, step * 30) || s.dodging) {
        env.stepDist = 0;
      } else if (!paused && dist > 0.0005) {
        const speed = step > 0 ? dist / step : finite(s.speed, 0);
        const running = speed > 5.2;
        const stride = running ? 2.6 : 2.1;
        env.stepDist += dist;
        if (env.stepDist >= stride) {
          env.stepDist %= stride;
          env.stepSide = -env.stepSide;
          if (s.footsteps !== false) {
            playSound(env.surface === 'cobblestone' ? 'stepStone' : 'stepSnow', {
              volume: (running ? 1 : 0.82) * rand(0.88, 1.05),
              rate: rand(0.94, 1.06), pan: env.stepSide * 0.08,
            });
          }
        }
      }
    } else {
      if (s.surface) env.surface = normalizeSurface(s.surface) || env.surface;
      const zid = typeof s.zone === 'object' && s.zone ? s.zone.id : s.zone;
      if (zid && Object.hasOwn(ZONE_MIXES, zid)) {
        env.zone = zid;
        env.mix = { ...ZONE_MIXES[zid] };
      }
    }

    // Polling covers the built-in fallback boss and transitions restored between frames.
    if (s.boss) {
      const active = !!s.boss.active;
      const ph = clamp(Math.round(finite(s.boss.phase, 1)), 1, 3);
      if (active && (!env.bossActive || env.bossPhase !== ph)) bossTransition(ph);
      else if (!active && env.bossActive) {
        env.bossActive = false;
        env.bossPhase = 0;
        env.listening = false;
      }
    }

    if (!live() || !unlocked || !scape) return;
    env.control -= step;
    if (env.control <= 0) {
      env.control = 0.1;
      applySoundscape(false);
    }
    if (!paused) updateAmbientEvents(step);
  }

  // ------------------------------------------------------------------ preferences
  let bgmBaseVolume = bgm.masterVolume;
  if (bgm.masterVolume !== 0.8 || hasSavedPrefs) {
    bgmBaseVolume = volume > 0 ? bgm.masterVolume / volume : ambient;
  }
  function applyVolumes() {
    if (!live()) return;
    smooth(master.gain, muted ? 0 : volume, 0.025);
    smooth(sfxBus.gain, effects, 0.025);
    smooth(ambientBus.gain, ambient * 2, 0.025);
    smooth(sfxWet.gain, effects, 0.025);
    smooth(ambientWet.gain, ambient * 2, 0.025);
  }

  function setMuted(v) {
    if (disposed) return;
    muted = !!v;
    bgm.setMuted(muted);
    applyVolumes();
    if (muted) for (const voice of [...voices]) stopVoice(voice);
    savePrefs();
  }

  function setVolumes(values = {}) {
    if (disposed) return;
    const { ambient: a, effects: f } = values || {};
    if (a != null && Number.isFinite(Number(a))) {
      ambient = clamp(Number(a), 0, 1);
      bgmBaseVolume = ambient;
      bgm.setMasterVolume(bgmBaseVolume * volume);
    }
    if (f != null && Number.isFinite(Number(f))) effects = clamp(Number(f), 0, 1);
    applyVolumes();
    savePrefs();
  }

  /** setVolume(master) or setVolume('ambient' | 'effects' | 'master', value), range 0–1. */
  function setVolume(kindOrValue, value) {
    if (disposed) return;
    if (typeof kindOrValue === 'string') {
      if (kindOrValue === 'ambient' || kindOrValue === 'effects') {
        setVolumes({ [kindOrValue]: value });
        return;
      }
      if (kindOrValue !== 'master' && kindOrValue !== 'volume') return;
      kindOrValue = value;
    }
    if (kindOrValue == null || !Number.isFinite(Number(kindOrValue))) return;
    volume = clamp(Number(kindOrValue), 0, 1);
    bgm.setMasterVolume(bgmBaseVolume * volume);
    applyVolumes();
    savePrefs();
  }

  function getPreferences() { return { muted, volume, ambient, effects }; }

  function onStorage(e) {
    if (disposed || (e.key !== AUDIO_PREFS_KEY && e.key !== null)) return;
    if (e.key === null || e.newValue === null) {
      muted = false; volume = 1; ambient = 0.5; effects = 0.7;
    } else loadPrefs();
    bgmBaseVolume = ambient;
    bgm.setMuted(muted);
    bgm.setMasterVolume(ambient * volume);
    applyVolumes();
  }
  if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
    window.addEventListener('storage', onStorage);
  }

  function getState() {
    return {
      ready: !!scape, unlocked, disposed, contextState: ctx ? ctx.state : null,
      muted, volume, ambient, effects,
      masterGain: live() ? master.gain.value : 0,
      phase: env.phase, phaseProgress: env.progress, period: env.period,
      position: { x: env.x, y: env.y, z: env.z }, zone: env.zone, surface: env.surface,
      mix: { ...env.mix }, bossActive: env.bossActive, bossPhase: env.bossPhase,
      parameters: scape && live() ? {
        windBand: scape.windBand.frequency.value, windQ: scape.windBand.Q.value,
        windLowpass: scape.windLow.frequency.value, windGain: scape.windGain.gain.value,
        leyGain: scape.leyGain.gain.value, leyFrequency: scape.sub.frequency.value,
        town: scape.town.gain.value, tower: scape.tower.gain.value,
        snow: scape.snow.gain.value, canyon: scape.canyon.gain.value,
      } : null,
      target: env.target ? { ...env.target } : null,
      activeVoices: voices.size,
      activeNodes: (scape ? scape.nodes.size : 0) + [...voices].reduce((n, v) => n + v.nodes.size, 0)
        + [...emitters.values()].reduce((n, e) => n + (e.node ? [e.node.src, e.node.input, e.node.panner, e.node.gain, e.node.wet].filter(Boolean).length : 0), 0),
      ambientSources: scape ? scape.sources.length : 0,
      counts: { ...counts },
    };
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    for (const id of [...emitters.keys()]) removeEmitter(id);
    for (const v of [...voices]) killVoice(v);
    if (scape) {
      for (const s of scape.sources) if (ctx && ctx.state !== 'closed') s.stop();
      for (const n of scape.nodes) n.disconnect();
      scape = null;
    }
    for (const n of [sfxBus, ambientBus, sfxWet, ambientWet, reverb, reverbOut, master, limiter]) if (n) n.disconnect();
    if (typeof window !== 'undefined' && typeof window.removeEventListener === 'function') {
      window.removeEventListener('storage', onStorage);
    }
    bgm.destroy();
    if (ctx && ctx.state !== 'closed') {
      const p = ctx.close();
      if (p && typeof p.then === 'function') p.then(undefined, err => console.warn('[floor027] AudioContext close failed', err));
    }
    white = pink = brown = grain = streamBuffer = null;
  }

  return {
    bgm, unlock, playBgm, playSfx, play, playAt, addEmitter, removeEmitter, updateListener,
    update, handleEvent, setMuted, setVolumes, setVolume, getPreferences,
    getState, getSoundscapeState: getState, dispose,
    get unlocked() { return unlocked; },
    get track() { return currentTrack; },
    get muted() { return muted; },
    emitters,
    context: () => ctx,
    destination: () => limiter,
  };
}

export default createAudio;
