// 第 10 層共用 BGM + WebAudio HRTF 空間音效（PannerNode）
// ＋ 和風動態聲景（全程序化合成，0 新增音檔）：
//   全層竹葉聲浪（同步 40 秒風向循環）／竹取町溪水與町內環境音／竹海深處遠處溪聲
//   區域中景：茶屋「霧笛」風鈴、鍛冶町水車與打鐵、道場木劍、竹海迷宮竹節爆裂
//   Boss 聽覺情報：拔刀／收刀鞘鳴、無聲步／一文字斬前搖的竹葉聲瞬間靜止
//   規格：floors/floor-010/audio.md、floors/floor-010/environment.yaml
import { BgmCrossfader } from '../../../../shared/audio/bgm-player.js';

const SFX_URLS = {
  swing: './audio/swing.ogg',
  hit: './audio/hit.ogg',
  parry: './audio/parry.ogg',
  dodge: './audio/dodge.ogg',
  burst: './audio/burst.ogg',
  taiko: './audio/taiko.ogg',
  boss: './audio/boss.ogg',
  ui: './audio/ui.ogg',
  amb_bamboo: './audio/amb_bamboo.ogg',
};

// ---- 聲景常數（對齊 content/npcs.js 的 NPC 座標與 content/env-rules.js 的風向循環）----
export const SOUNDSCAPE_LANDMARKS = Object.freeze({
  teahouse: { x: -15, z: 35, radius: 26, name: '茶屋「霧笛」' },
  forge: { x: -24, z: 31, radius: 26, name: '鍛冶町' },
  dojo: { x: 18, z: 36, radius: 26, name: '道場' },
  stream: { x: -24, z: 10, name: '溪流' },
  labyrinth: { x: 0, z: -32, name: '竹海迷宮' },
  arena: { x: 0, z: -72, name: '演武場' },
});
const WIND_PERIOD_S = 40; // environment.yaml gameplay_modifiers.wind_reading.period_s
const BOSS_WIND_CYCLE = ['south', 'north', 'calm'];
const WIND_VECTOR = { south: [0, 1], north: [0, -1], east: [1, 0], west: [-1, 0], calm: [0, 0] };
const ATTEN_DB_PER_10M = 3.5; // environment.yaml sound_attenuation_db_per_10m
const SILENCE_SKILLS = new Set(['silentStep', 'ichimonjiSlash', 'ougiFlash']);
const DRAW_SKILLS = new Set(['drawRush', 'ichimonjiSlash', 'kenpaIai', 'silentStep', 'ougiFlash', 'lureCounter', 'midThrust', 'kesaTriple', 'sandChase', 'zanshinCombo', 'leafWhirl']);

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
function smoothstep(e0, e1, x) {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
}
function attenGain(dist, ref = 6) {
  if (dist <= ref) return 1;
  return Math.pow(10, (-ATTEN_DB_PER_10M * (dist - ref)) / 10 / 20);
}

export function createFloorAudio() {
  const AC = window.AudioContext || window.webkitAudioContext;
  const buffers = new Map();
  let ctx = null;
  let master = null;
  let muted = false;
  let effectsVol = 0.8;
  let ambientVol = 0.7;
  let activeTrack = null;
  let unlocked = false;
  const sources = [];

  const bgm = new BgmCrossfader({
    tracks: {
      town: '../floor-001/audio/floor-001-town-beginnings.ogg',
      plains: '../floor-001/audio/floor-001-emerald-plains.ogg',
      combat: '../floor-001/audio/floor-001-field-combat.ogg',
      boss: '../floor-001/audio/floor-001-boss-illfang.ogg',
    },
    baseVolumes: { town: 0.42, plains: 0.46, combat: 0.5, boss: 0.56 },
  });

  function ensure() {
    if (!AC) return null;
    if (!ctx) {
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : effectsVol;
      master.connect(ctx.destination);
    }
    return ctx;
  }

  async function loadBuffer(url) {
    const c = ensure();
    if (!c) return null;
    if (buffers.has(url)) return buffers.get(url);
    const res = await fetch(url);
    if (!res.ok) throw new Error('audio HTTP ' + res.status + ' ' + url);
    const buf = await c.decodeAudioData(await res.arrayBuffer());
    buffers.set(url, buf);
    return buf;
  }

  async function playAt(urlOrName, position, { loop = false, gain = 0.55, refDistance = 3, maxDistance = 60 } = {}) {
    const c = ensure();
    if (!c || muted) return null;
    const url = SFX_URLS[urlOrName] || urlOrName;
    const buf = await loadBuffer(url);
    if (!buf) return null;
    const src = c.createBufferSource();
    src.buffer = buf;
    src.loop = loop;
    const panner = c.createPanner();
    panner.panningModel = 'HRTF';
    panner.distanceModel = 'inverse';
    panner.refDistance = refDistance;
    panner.maxDistance = maxDistance;
    panner.rolloffFactor = 1.1;
    if (panner.positionX) {
      panner.positionX.value = position[0];
      panner.positionY.value = position[1];
      panner.positionZ.value = position[2];
    } else {
      panner.setPosition(position[0], position[1], position[2]);
    }
    const g = c.createGain();
    g.gain.value = gain * (loop ? ambientVol : effectsVol);
    src.connect(panner).connect(g).connect(master);
    src.start();
    const handle = { src, panner, gain: g, loop, position: [...position] };
    sources.push(handle);
    src.onended = () => {
      const idx = sources.indexOf(handle);
      if (idx >= 0) sources.splice(idx, 1);
    };
    return handle;
  }

  function play(name, pos) {
    if (muted || !unlocked) return;
    const p = pos || [0, 1.6, 0];
    playAt(name, p, { loop: false, gain: 0.55 }).catch((err) => {
      console.error('[floor-010] spatial sfx play failed:', name, err);
    });
  }

  // =====================================================================
  // 和風動態聲景
  // =====================================================================
  const scape = {
    ready: false,
    bus: null,          // 環境總線（受 ambient 音量與靜音控制）
    sfxBus: null,       // Boss 情報音（受 effects 音量與靜音控制）
    white: null,
    pink: null,
    wind: null,         // { filter, hp, swell, duck, pan }
    streamTown: null,
    streamFar: null,
    town: null,
    lastT: 0,
    localClock: 0,
    player: { x: 0, z: 40 },
    yaw: 0,
    zone: 'town',
    timers: { chime: 4, wheel: 0.4, hammer: 1.2, bokken: 2.5, crack: 5, geta: 3, murmur: 1.5 },
    windSilenced: false,
    silenceSkill: null,
    silenceUntil: 0,
    prevBoss: { state: null, skill: null, active: false },
    counts: { chime: 0, wheel: 0, hammer: 0, bokken: 0, crack: 0, geta: 0, sayaDraw: 0, sayaSheathe: 0, silence: 0, windChange: 0 },
    lastWind: null,
    state: {},
  };

  function noiseBuffer(c, seconds, pink) {
    const len = Math.floor(c.sampleRate * seconds);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const d = buf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      if (!pink) { d[i] = w; continue; }
      b0 = 0.99886 * b0 + w * 0.0555179;
      b1 = 0.99332 * b1 + w * 0.0750759;
      b2 = 0.969 * b2 + w * 0.153852;
      b3 = 0.8665 * b3 + w * 0.3104856;
      b4 = 0.55 * b4 + w * 0.5329522;
      b5 = -0.7616 * b5 - w * 0.016898;
      d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11;
      b6 = w * 0.115926;
    }
    return buf;
  }

  function loopNoise(c, buf, rate = 1) {
    const s = c.createBufferSource();
    s.buffer = buf;
    s.loop = true;
    s.playbackRate.value = rate;
    s.start(0, Math.random() * buf.duration * 0.5);
    return s;
  }

  function filt(c, type, freq, q = 1) {
    const f = c.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    return f;
  }

  function gainNode(c, v) {
    const g = c.createGain();
    g.gain.value = v;
    return g;
  }

  function setTarget(param, value, tc = 0.25) {
    if (!ctx) return;
    param.setTargetAtTime(value, ctx.currentTime, tc);
  }

  function buildSoundscape() {
    const c = ctx;
    if (!c || scape.ready) return;
    scape.white = noiseBuffer(c, 3.0, false);
    scape.pink = noiseBuffer(c, 4.0, true);

    scape.bus = gainNode(c, muted ? 0 : ambientVol);
    scape.bus.connect(master);
    scape.sfxBus = gainNode(c, muted ? 0 : effectsVol);
    scape.sfxBus.connect(master);

    // 竹葉聲浪：粉紅噪音 → 帶通（葉片沙沙）＋ 高通（葉緣細響）→ 起伏 → 靜止 → 立體聲位移
    const windSrc = loopNoise(c, scape.pink, 1.0);
    const windBp = filt(c, 'bandpass', 2400, 0.55);
    const windHp = filt(c, 'highpass', 900, 0.7);
    const windSwell = gainNode(c, 0.5);
    const windDuck = gainNode(c, 1);
    const windPan = c.createStereoPanner();
    const windOut = gainNode(c, 0.0);
    windSrc.connect(windBp).connect(windHp).connect(windSwell).connect(windDuck).connect(windPan).connect(windOut).connect(scape.bus);
    // 低頻風底（竹海深處的低鳴）
    const lowSrc = loopNoise(c, scape.pink, 0.6);
    const lowLp = filt(c, 'lowpass', 320, 0.8);
    const lowOut = gainNode(c, 0);
    lowSrc.connect(lowLp).connect(lowOut).connect(windDuck);
    scape.wind = { bp: windBp, hp: windHp, swell: windSwell, duck: windDuck, pan: windPan, out: windOut, low: lowOut, phase: 0 };

    // 溪水：白噪音 → 帶通，兩層（近：主城；遠：竹海深處低通悶化）
    const mkStream = (lpFreq, bpFreq) => {
      const s = loopNoise(c, scape.white, 1.0);
      const bp = filt(c, 'bandpass', bpFreq, 0.45);
      const lp = filt(c, 'lowpass', lpFreq, 0.7);
      const ripple = gainNode(c, 0.8);
      const out = gainNode(c, 0);
      const pan = c.createStereoPanner();
      s.connect(bp).connect(lp).connect(ripple).connect(out).connect(pan).connect(scape.bus);
      return { ripple, out, pan, phase: Math.random() * 6 };
    };
    scape.streamTown = mkStream(5200, 1500);
    scape.streamFar = mkStream(520, 700);

    // 町內環境音：極輕的暖色低頻人聲底（帶通粉紅噪音緩慢起伏）
    const townSrc = loopNoise(c, scape.pink, 0.8);
    const townBp = filt(c, 'bandpass', 520, 1.2);
    const townOut = gainNode(c, 0);
    townSrc.connect(townBp).connect(townOut).connect(scape.bus);
    scape.town = { out: townOut };

    scape.ready = true;
    scape.lastT = performance.now();
  }

  // ---- 一次性合成工具 ----
  function burst(dest, { t, dur, gain, type = 'bandpass', freq = 1000, q = 1, freqEnd = null, attack = 0.002, pink = false, pan = 0 }) {
    const c = ctx;
    const s = c.createBufferSource();
    s.buffer = pink ? scape.pink : scape.white;
    const f = filt(c, type, freq, q);
    if (freqEnd) f.frequency.setValueAtTime(freq, t), f.frequency.exponentialRampToValueAtTime(freqEnd, t + dur);
    const g = gainNode(c, 0);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    const p = c.createStereoPanner();
    p.pan.value = clamp(pan, -1, 1);
    s.connect(f).connect(g).connect(p).connect(dest);
    s.start(t, Math.random() * 2);
    s.stop(t + dur + 0.05);
  }

  function tone(dest, { t, freq, dur, gain, type = 'sine', freqEnd = null, attack = 0.002, pan = 0, detune = 0 }) {
    const c = ctx;
    const o = c.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (freqEnd) o.frequency.exponentialRampToValueAtTime(freqEnd, t + dur);
    o.detune.value = detune;
    const g = gainNode(c, 0);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    const p = c.createStereoPanner();
    p.pan.value = clamp(pan, -1, 1);
    o.connect(g).connect(p).connect(dest);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  // 聽者相對方位：回傳 { dist, pan }
  function spatial(lm) {
    const dx = lm.x - scape.player.x;
    const dz = lm.z - scape.player.z;
    const dist = Math.hypot(dx, dz);
    const yaw = scape.yaw || 0;
    // 鏡頭前方向 (sin yaw, cos yaw)，右方向 (cos yaw, -sin yaw)
    const rx = Math.cos(yaw), rz = -Math.sin(yaw);
    const pan = dist > 0.01 ? clamp((dx * rx + dz * rz) / dist, -1, 1) * 0.85 : 0;
    return { dist, pan };
  }

  // ---- 區域中景事件音 ----
  // 風鈴：玻璃／金屬，非諧泛音，輕柔
  function windChime(gain, pan, breeze) {
    const t0 = ctx.currentTime + 0.01;
    const base = 1760 * (0.96 + Math.random() * 0.08);
    const strikes = 1 + Math.floor(Math.random() * (breeze > 0.6 ? 4 : 2));
    let t = t0;
    for (let k = 0; k < strikes; k++) {
      const f = base * [1, 1.122, 0.944, 1.26][Math.floor(Math.random() * 4)];
      const partials = [[1, 1, 2.4], [2.76, 0.45, 1.6], [5.4, 0.22, 0.9], [8.93, 0.1, 0.5]];
      for (const [r, a, d] of partials) {
        if (f * r > 16000) continue;
        tone(scape.bus, { t, freq: f * r, dur: d, gain: gain * a * 0.16, attack: 0.0015, pan: pan + (Math.random() - 0.5) * 0.1, detune: (Math.random() - 0.5) * 8 });
      }
      burst(scape.bus, { t, dur: 0.02, gain: gain * 0.05, type: 'highpass', freq: 5000, pan });
      t += 0.12 + Math.random() * 0.35;
    }
    scape.counts.chime++;
  }

  // 水車：低沉木輪轉動的「咕—咚」與水斗潑水
  function waterwheel(gain, pan) {
    const t = ctx.currentTime + 0.01;
    tone(scape.bus, { t, freq: 92, dur: 0.55, gain: gain * 0.22, type: 'triangle', freqEnd: 70, attack: 0.04, pan });
    burst(scape.bus, { t: t + 0.05, dur: 0.5, gain: gain * 0.12, type: 'lowpass', freq: 420, pink: true, attack: 0.08, pan });
    // 木軸吱呀
    tone(scape.bus, { t: t + 0.2, freq: 310, dur: 0.35, gain: gain * 0.035, type: 'sawtooth', freqEnd: 260, attack: 0.06, pan });
    // 潑水
    burst(scape.bus, { t: t + 0.45, dur: 0.42, gain: gain * 0.2, type: 'bandpass', freq: 1800, freqEnd: 900, q: 0.6, attack: 0.03, pan });
    scape.counts.wheel++;
  }

  // 打鐵：鐵鎚擊砧，金屬高頻非諧振鈴 + 短促敲擊
  function forgeHammer(gain, pan) {
    const hits = Math.random() < 0.4 ? 2 : 1;
    for (let k = 0; k < hits; k++) {
      const t = ctx.currentTime + 0.01 + k * 0.17;
      burst(scape.bus, { t, dur: 0.035, gain: gain * 0.35, type: 'highpass', freq: 2500, pan });
      const f0 = 1180 * (0.97 + Math.random() * 0.06);
      for (const [r, a, d] of [[1, 1, 0.55], [1.59, 0.6, 0.4], [2.14, 0.45, 0.32], [2.92, 0.3, 0.22], [3.76, 0.18, 0.15]]) {
        tone(scape.bus, { t, freq: f0 * r, dur: d, gain: gain * a * 0.09, attack: 0.001, pan });
      }
      tone(scape.bus, { t, freq: 180, dur: 0.08, gain: gain * 0.12, freqEnd: 120, pan });
    }
    scape.counts.hammer++;
  }

  // 木劍交擊：乾、短、木質共鳴（無金屬泛音）
  function bokkenClack(gain, pan) {
    const strikes = 1 + Math.floor(Math.random() * 3);
    for (let k = 0; k < strikes; k++) {
      const t = ctx.currentTime + 0.01 + k * (0.22 + Math.random() * 0.25);
      burst(scape.bus, { t, dur: 0.025, gain: gain * 0.45, type: 'bandpass', freq: 2200, q: 0.8, pan });
      const f = 820 * (0.92 + Math.random() * 0.16);
      tone(scape.bus, { t, freq: f, dur: 0.07, gain: gain * 0.22, type: 'triangle', pan });
      tone(scape.bus, { t, freq: f * 1.47, dur: 0.045, gain: gain * 0.1, type: 'triangle', pan });
      tone(scape.bus, { t, freq: 240, dur: 0.05, gain: gain * 0.12, freqEnd: 180, pan });
    }
    scape.counts.bokken++;
  }

  // 竹節受風爆裂：中空木質「啪／叩」，低中頻共鳴、快速衰減；刻意不含高頻金屬振鈴，與鞘鳴區分
  function bambooCrack(gain, pan) {
    const t = ctx.currentTime + 0.01;
    burst(scape.bus, { t, dur: 0.018, gain: gain * 0.55, type: 'bandpass', freq: 1400, q: 0.7, pan });
    const f = 360 * (0.85 + Math.random() * 0.3);
    tone(scape.bus, { t, freq: f * 1.6, dur: 0.09, gain: gain * 0.3, freqEnd: f, pan });
    tone(scape.bus, { t, freq: f * 2.63, dur: 0.05, gain: gain * 0.12, type: 'triangle', pan });
    burst(scape.bus, { t: t + 0.004, dur: 0.07, gain: gain * 0.25, type: 'bandpass', freq: f * 2, q: 3, pan });
    scape.counts.crack++;
  }

  // 木屐：町內輕微腳步
  function getaStep(gain, pan) {
    const t = ctx.currentTime + 0.01;
    for (let k = 0; k < 2; k++) {
      const tt = t + k * 0.42;
      burst(scape.bus, { t: tt, dur: 0.03, gain: gain * 0.18, type: 'bandpass', freq: 1100, q: 1.2, pan });
      tone(scape.bus, { t: tt, freq: 520, dur: 0.05, gain: gain * 0.08, type: 'triangle', pan });
    }
    scape.counts.geta++;
  }

  // ---- Boss 鞘鳴 ----
  // 拔刀：鋼刃摩擦掃頻（上升）＋ 高頻金屬振鈴（長尾）
  function sayaDraw(pos) {
    if (!scape.ready || muted) return;
    const t = ctx.currentTime + 0.005;
    const pan = pos ? spatial({ x: pos.x, z: pos.z }).pan * 0.6 : 0.15;
    burst(scape.sfxBus, { t, dur: 0.26, gain: 0.32, type: 'bandpass', freq: 2200, freqEnd: 7500, q: 2.2, attack: 0.03, pan });
    burst(scape.sfxBus, { t: t + 0.2, dur: 0.03, gain: 0.3, type: 'highpass', freq: 4000, pan });
    for (const [f, a, d] of [[3150, 1, 0.9], [4720, 0.7, 0.7], [6380, 0.5, 0.55], [8210, 0.3, 0.4], [5240, 0.35, 0.6]]) {
      tone(scape.sfxBus, { t: t + 0.2, freq: f, dur: d, gain: a * 0.11, attack: 0.001, pan, detune: (Math.random() - 0.5) * 10 });
    }
    scape.counts.sayaDraw++;
    scape.lastSaya = { kind: 'draw', at: performance.now() };
  }

  // 收刀：下行摩擦掃頻 ＋ 鐔／鯉口「喀」的清脆定位聲 ＋ 較短金屬尾音
  function sayaSheathe(pos) {
    if (!scape.ready || muted) return;
    const t = ctx.currentTime + 0.005;
    const pan = pos ? spatial({ x: pos.x, z: pos.z }).pan * 0.6 : -0.1;
    burst(scape.sfxBus, { t, dur: 0.3, gain: 0.26, type: 'bandpass', freq: 6500, freqEnd: 1600, q: 2.0, attack: 0.04, pan });
    const tc = t + 0.3;
    burst(scape.sfxBus, { t: tc, dur: 0.025, gain: 0.42, type: 'bandpass', freq: 3200, q: 1.5, pan });
    tone(scape.sfxBus, { t: tc, freq: 1450, dur: 0.06, gain: 0.16, type: 'triangle', freqEnd: 900, pan });
    for (const [f, a, d] of [[2870, 1, 0.45], [4310, 0.6, 0.35], [5960, 0.35, 0.25]]) {
      tone(scape.sfxBus, { t: tc, freq: f, dur: d, gain: a * 0.08, attack: 0.001, pan });
    }
    scape.counts.sayaSheathe++;
    scape.lastSaya = { kind: 'sheathe', at: performance.now() };
  }

  // ---- 竹葉聲瞬間靜止 ----
  function setWindSilence(on, skill = null, holdS = 0) {
    if (!scape.ready) return;
    const now = ctx.currentTime;
    const g = scape.wind.duck.gain;
    if (on) {
      if (!scape.windSilenced) scape.counts.silence++;
      scape.windSilenced = true;
      scape.silenceSkill = skill;
      scape.silenceUntil = holdS > 0 ? performance.now() + holdS * 1000 : 0;
      g.cancelScheduledValues(now);
      g.setTargetAtTime(0.015, now, 0.03 / 3); // ~30 ms 快速靜止
    } else {
      scape.windSilenced = false;
      scape.silenceSkill = null;
      scape.silenceUntil = 0;
      g.cancelScheduledValues(now);
      g.setTargetAtTime(1, now, 0.9 / 3); // 平滑恢復
    }
  }

  // ---- 讀取內容模組狀態（唯讀，不改 content）----
  function contentHandle() {
    return window.__floor010Content?.handle || null;
  }

  function readWind(dt) {
    const h = contentHandle();
    const env = h?.env?.snapshot?.();
    if (env && typeof env.wind === 'string') {
      return { wind: env.wind, timer: env.windTimer ?? 0, leafDensity: env.leafDensity ?? 1, inBossRoom: !!env.inBossRoom, source: 'content' };
    }
    scape.localClock += dt;
    const idx = Math.floor(scape.localClock / WIND_PERIOD_S) % BOSS_WIND_CYCLE.length;
    return { wind: BOSS_WIND_CYCLE[idx], timer: scape.localClock % WIND_PERIOD_S, leafDensity: 1, inBossRoom: false, source: 'local40s' };
  }

  function trackBoss() {
    const h = contentHandle();
    const bs = h?.boss?.snapshot?.();
    if (!bs) return null;
    const prev = scape.prevBoss;
    const pos = h.boss.state ? { x: h.boss.state.x, z: h.boss.state.z } : SOUNDSCAPE_LANDMARKS.arena;
    const striking = (s) => s === 'telegraph' || s === 'lureStrike';
    const skill = bs.skill || prev.skill;
    if (bs.active && !prev.active) {
      // 開場行禮後拔刀備戰
      sayaDraw(pos);
    }
    if (striking(prev.state) && !striking(bs.state) && bs.state !== 'telegraph') {
      // 前搖結束 → 出刀
      if (!skill || DRAW_SKILLS.has(skill)) sayaDraw(pos);
      if (scape.windSilenced && !scape.silenceUntil) setWindSilence(false);
    }
    const wasFighting = prev.state === 'skillEnd' || prev.state === 'combo' || prev.state === 'stagger';
    if ((prev.state === 'skillEnd' && (bs.state === 'idle' || bs.state === 'stagger')) ||
        (prev.state === 'combo' && bs.state === 'stagger') ||
        (prev.state === 'lureStrike' && bs.state === 'stagger')) {
      sayaSheathe(pos);
    }
    void wasFighting;
    if (prev.active && bs.defeated && !prev.defeated) sayaSheathe(pos);
    // 靜止保險：Boss 不再前搖時恢復
    if (scape.windSilenced && !scape.silenceUntil && !striking(bs.state) && prev.state && !striking(prev.state)) setWindSilence(false);
    scape.prevBoss = { state: bs.state, skill: bs.skill || (striking(bs.state) ? prev.skill : null), active: bs.active, defeated: bs.defeated };
    return bs;
  }

  let eventsBound = false;
  function bindContentEvents() {
    if (eventsBound) return;
    const h = contentHandle();
    if (!h?.on) return;
    eventsBound = true;
    h.on('bossTelegraph', (info) => {
      if (info?.skill && SILENCE_SKILLS.has(info.skill)) setWindSilence(true, info.skill);
    });
    h.on('silence', (info) => {
      if (!scape.windSilenced) setWindSilence(true, info?.skill || 'silence');
    });
    h.on('bossDefeated', () => { if (scape.windSilenced) setWindSilence(false); });
  }

  function updateSoundscape(playerPos, yaw, zoneKey) {
    if (!scape.ready || !ctx) return;
    const nowMs = performance.now();
    const dt = clamp((nowMs - scape.lastT) / 1000, 0, 0.25);
    scape.lastT = nowMs;
    if (playerPos && Number.isFinite(playerPos.x)) scape.player = { x: playerPos.x, z: playerPos.z };
    if (Number.isFinite(yaw)) scape.yaw = yaw;
    if (zoneKey) scape.zone = zoneKey;
    bindContentEvents();

    const { x, z } = scape.player;
    const w = readWind(dt);
    if (scape.lastWind && scape.lastWind !== w.wind) scape.counts.windChange++;
    scape.lastWind = w.wind;

    // 區域混合：主城（z ≳ 26）→ 參道 → 竹海深處
    const townMix = smoothstep(-6, 28, z);
    const deepMix = 1 - townMix;
    const labyrinthMix = scape.zone === 'labyrinth' || (z <= -12 && z > -56) ? 1 : smoothstep(-4, -14, z) * (1 - smoothstep(-56, -64, z));

    // 風向參數
    const windProfile = {
      south: { freq: 2900, gain: 1.0, swell: 0.32 },
      north: { freq: 2100, gain: 0.82, swell: 0.26 },
      east: { freq: 2500, gain: 0.9, swell: 0.28 },
      west: { freq: 2500, gain: 0.9, swell: 0.28 },
      calm: { freq: 1100, gain: 0.16, swell: 0.08 },
    }[w.wind] || { freq: 2400, gain: 0.9, swell: 0.3 };
    const density = clamp(w.leafDensity || 1, 1, 3);
    const W = scape.wind;
    W.phase += dt;
    const gust = 1 + windProfile.swell * Math.sin(W.phase * 0.9) * Math.sin(W.phase * 0.37 + 1.3) + 0.08 * Math.sin(W.phase * 2.3);
    setTarget(W.bp.frequency, windProfile.freq, 1.2);
    setTarget(W.hp.frequency, w.wind === 'calm' ? 500 : 900, 1.2);
    const windLevel = (0.34 + deepMix * 0.26) * windProfile.gain * (1 + (density - 1) * 0.18) * gust;
    setTarget(W.out.gain, windLevel, 0.6);
    setTarget(W.low.gain, deepMix * (w.wind === 'calm' ? 0.03 : 0.16), 0.8);
    // 立體聲位移：風向向量投影到聽者右方
    const wv = WIND_VECTOR[w.wind] || [0, 0];
    const rx = Math.cos(scape.yaw), rz = -Math.sin(scape.yaw);
    let windPan = clamp(wv[0] * rx + wv[1] * rz, -1, 1) * 0.7;
    // 面向 ±Z 時南風／北風的左右投影接近 0：補上固定的方向偏移，讓風向切換仍有可辨的立體聲位移
    if (w.wind === 'south') windPan -= 0.3;
    else if (w.wind === 'north') windPan += 0.3;
    windPan = clamp(windPan, -0.85, 0.85);
    setTarget(W.pan.pan, windPan, 1.5);
    setTarget(scape.wind.swell.gain, 1, 0.5);

    // 溪水：主城近而清晰；竹海深處只剩遠處低通溪聲（方位錨）
    const st = spatial(SOUNDSCAPE_LANDMARKS.stream);
    const sTown = scape.streamTown, sFar = scape.streamFar;
    sTown.phase += dt; sFar.phase += dt;
    setTarget(sTown.out.gain, townMix * 0.2 * attenGain(st.dist, 14) * (0.9 + 0.1 * Math.sin(sTown.phase * 1.7)), 0.5);
    setTarget(sTown.pan.pan, st.pan * townMix, 0.5);
    setTarget(sFar.out.gain, deepMix * 0.11 * attenGain(Math.max(0, st.dist - 20), 30), 0.6);
    setTarget(sFar.pan.pan, st.pan * 0.5, 0.6);
    setTarget(scape.town.out.gain, townMix * 0.05 * (0.85 + 0.15 * Math.sin(W.phase * 0.23)), 0.8);

    // 區域鄰近度
    const tea = spatial(SOUNDSCAPE_LANDMARKS.teahouse);
    const forge = spatial(SOUNDSCAPE_LANDMARKS.forge);
    const dojo = spatial(SOUNDSCAPE_LANDMARKS.dojo);
    const near = [];
    if (tea.dist < SOUNDSCAPE_LANDMARKS.teahouse.radius) near.push('teahouse');
    if (forge.dist < SOUNDSCAPE_LANDMARKS.forge.radius) near.push('forge');
    if (dojo.dist < SOUNDSCAPE_LANDMARKS.dojo.radius) near.push('dojo');
    if (labyrinthMix > 0.5) near.push('labyrinth');
    if (scape.zone === 'boss_arena' || z <= -56) near.push('arena');

    const breeze = windProfile.gain;
    const T = scape.timers;
    const audible = ctx.state === 'running' && !muted;
    const tick = (key, fn) => { T[key] -= dt; if (T[key] <= 0) { fn(); } };

    tick('chime', () => {
      const g = attenGain(tea.dist, 5);
      if (audible && tea.dist < 40 && breeze > 0.3) windChime(g, tea.pan, breeze);
      T.chime = (breeze > 0.6 ? 3.5 : 7) + Math.random() * 5;
    });
    tick('wheel', () => {
      if (audible && forge.dist < 55) waterwheel(attenGain(forge.dist, 6), forge.pan);
      T.wheel = 1.9;
    });
    tick('hammer', () => {
      if (audible && forge.dist < 60) forgeHammer(attenGain(forge.dist, 6), forge.pan);
      T.hammer = 0.75 + Math.random() * 0.9 + (Math.random() < 0.25 ? 1.6 : 0);
    });
    tick('bokken', () => {
      if (audible && dojo.dist < 50) bokkenClack(attenGain(dojo.dist, 6), dojo.pan);
      T.bokken = 1.8 + Math.random() * 3.2;
    });
    tick('crack', () => {
      if (audible && labyrinthMix > 0.25 && breeze > 0.3 && !scape.windSilenced) {
        bambooCrack(labyrinthMix * 0.8 * breeze, (Math.random() - 0.5) * 1.6);
      }
      T.crack = (4 + Math.random() * 7) / Math.max(0.3, labyrinthMix) / Math.max(0.4, breeze);
    });
    tick('geta', () => {
      if (audible && townMix > 0.5) getaStep(townMix * 0.7, (Math.random() - 0.5) * 1.2);
      T.geta = 4 + Math.random() * 6;
    });

    const bs = trackBoss();
    if (scape.windSilenced && scape.silenceUntil && performance.now() > scape.silenceUntil) setWindSilence(false);

    scape.state = {
      ready: true,
      contextState: ctx.state,
      muted,
      zone: scape.zone,
      nearby: near,
      player: { x: +x.toFixed(2), z: +z.toFixed(2) },
      wind: w.wind,
      windSource: w.source,
      windTimer: +(+w.timer).toFixed(2),
      windPeriodS: WIND_PERIOD_S,
      leafDensity: density,
      inBossRoom: w.inBossRoom,
      townMix: +townMix.toFixed(3),
      deepMix: +deepMix.toFixed(3),
      labyrinthMix: +labyrinthMix.toFixed(3),
      distances: { teahouse: +tea.dist.toFixed(1), forge: +forge.dist.toFixed(1), dojo: +dojo.dist.toFixed(1), stream: +st.dist.toFixed(1) },
      gains: {
        wind: +W.out.gain.value.toFixed(4),
        windDuck: +W.duck.gain.value.toFixed(4),
        windPan: +W.pan.pan.value.toFixed(3),
        windBandHz: +W.bp.frequency.value.toFixed(0),
        streamTown: +sTown.out.gain.value.toFixed(4),
        streamFar: +sFar.out.gain.value.toFixed(4),
        townAmbience: +scape.town.out.gain.value.toFixed(4),
        bus: +scape.bus.gain.value.toFixed(3),
      },
      windSilenced: scape.windSilenced,
      silenceSkill: scape.silenceSkill,
      boss: bs ? { active: bs.active, state: bs.state, skill: bs.skill, phase: bs.phase } : null,
      counts: { ...scape.counts },
      lastSaya: scape.lastSaya || null,
      eventsBound,
    };
  }

  function getSoundscapeState() {
    return scape.ready ? { ...scape.state, contextState: ctx?.state, muted } : { ready: false, unlocked, contextState: ctx?.state ?? null, muted };
  }

  function update(playerPos, yaw, zoneKey) {
    if (ctx) {
      const l = ctx.listener;
      const fx = Math.sin(yaw), fz = Math.cos(yaw);
      if (l.positionX) {
        l.positionX.value = playerPos.x; l.positionY.value = 1.6; l.positionZ.value = playerPos.z;
        l.forwardX.value = fx; l.forwardY.value = 0; l.forwardZ.value = fz;
        l.upX.value = 0; l.upY.value = 1; l.upZ.value = 0;
      } else {
        l.setPosition(playerPos.x, 1.6, playerPos.z);
        l.setOrientation(fx, 0, fz, 0, 1, 0);
      }
    }
    if (unlocked && zoneKey) {
      const want = zoneKey === 'boss_arena' ? 'boss' : zoneKey === 'labyrinth' ? 'combat' : zoneKey === 'approach' ? 'plains' : 'town';
      if (want !== activeTrack) {
        activeTrack = want;
        bgm.play(want);
      }
    }
    if (unlocked && scape.ready) updateSoundscape(playerPos, yaw, zoneKey);
  }

  function applyBusGains() {
    if (master) master.gain.value = muted ? 0 : effectsVol;
    if (scape.bus) scape.bus.gain.value = muted ? 0 : ambientVol;
    if (scape.sfxBus) scape.sfxBus.gain.value = muted ? 0 : effectsVol;
  }

  function setMuted(m) {
    muted = !!m;
    applyBusGains();
    bgm.setMuted?.(muted);
  }

  function setVolume(kind, val0to100) {
    const v = Math.max(0, Math.min(1, val0to100 / 100));
    if (kind === 'effects') {
      effectsVol = v;
      applyBusGains();
    } else if (kind === 'ambient') {
      ambientVol = v;
      applyBusGains();
      bgm.setMasterVolume?.(v);
    }
  }

  function resumeContext(c) {
    if (c && c.state === 'suspended') {
      const p = c.resume();
      if (p && typeof p.catch === 'function') {
        p.catch((err) => console.error('[floor-010] AudioContext resume failed', err));
      }
    }
  }

  function unlock() {
    if (unlocked) {
      resumeContext(ctx);
      return;
    }
    unlocked = true;
    const c = ensure();
    resumeContext(c);
    bgm.unlock?.();
    if (c) buildSoundscape();
    playAt('amb_bamboo', [6, 1.5, 10], { loop: true, gain: 0.18, refDistance: 5 }).catch((err) => {
      console.error('[floor-010] spatial bamboo ambient failed', err);
    });
    playAt('taiko', [18, 1.2, 36], { loop: true, gain: 0.32, refDistance: 4 }).catch((err) => {
      console.error('[floor-010] spatial taiko ambient failed', err);
    });
  }

  addEventListener('pointerdown', unlock, { passive: true });
  addEventListener('keydown', unlock);
  addEventListener('touchstart', unlock, { passive: true });

  const api = {
    play, playAt, update, setMuted, setVolume, bgm,
    get sources() { return sources; },
    soundscape: {
      getState: getSoundscapeState,
      sayaDraw: (pos) => sayaDraw(pos),
      sayaSheathe: (pos) => sayaSheathe(pos),
      setWindSilence: (on, skill) => setWindSilence(on, skill, on ? 0 : 0),
      landmarks: SOUNDSCAPE_LANDMARKS,
    },
  };
  window.__floor010Audio = api;
  return api;
}
