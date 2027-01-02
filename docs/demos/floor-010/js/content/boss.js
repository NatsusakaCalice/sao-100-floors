/**
 * Floor 10 content — Boss 竹海劍聖・一文字 (Ichimonji, Sword Saint of the Bamboo Sea).
 * Source: floors/floor-010/boss.md — 4 HP bars, three stances (上段 / 中段 / 下段),
 * Insight iai counter, sand reading, wind cycle, stance-shift Switch windows.
 * Adds: S43 ground telegraphs for every damaging skill, Switch! tag-team combo,
 * polygon shard shatter + CONGRATULATIONS clear sequence.
 *
 * Arena: demo position (0, -72), radius 21 m (42 m diameter), white sand.
 */

import { t, getLocale, onLocaleChange } from './i18n.js';
import {
  resolveTHREE, resolveScene, playerPos, dist2, createEmitter, mat, mesh, makeHumanoid,
  cloneSkinned, tryGetModel, normalizeModel, disposeObject, notify, playSound, clamp, getDocument, loadFloorModel, groundSkinned,
} from './util.js';
import { createTelegraphPool, coversArea } from './telegraph.js';

export const BOSS_SPEC = Object.freeze({
  bossId: 'boss-floor-010',
  nameKey: 'boss.name',
  hpBars: 4,
  totalHp: 96000,
  hpPerBar: 24000,
  position: { x: 3.1, z: -68.6 },
  arenaRadius: 21,
  model: { local: 'models/vinish-sword-master.glb', height: 1.85 },
  phases: [
    { phase: 1, from: 1.0, to: 0.7, stance: 'high', labelKey: 'boss.phase1' },
    { phase: 2, from: 0.7, to: 0.35, stance: 'middle', labelKey: 'boss.phase2', kenpaRange: 8, kenpaHalfAngle: Math.PI / 3 },
    { phase: 3, from: 0.35, to: 0.0, stance: 'low', labelKey: 'boss.phase3', kenpaRange: 10, kenpaHalfAngle: Math.PI / 3 },
  ],
  stanceShiftS: 2.0,
  entranceBowS: 3.0,
  skills: {
    // windup ≥ 0.8 s for every damaging skill (boss.md guardrail)
    ichimonjiSlash: { phase: 1, windup: 0.9, shape: 'line', length: 14, width: 2.4, damagePct: 0.35, whiffStagger: 2.5, labelKey: 'boss.skill.ichimonjiSlash' },
    kesaTriple: { phase: 1, windup: 0.9, hits: 3, interval: 0.9, shape: 'cone', radius: 4.5, halfAngle: 0.8, damagePct: 0.18, endStagger: 2.0, labelKey: 'boss.skill.kesaTriple' },
    drawRush: { phase: 1, windup: 1.0, shape: 'line', length: 12, width: 1.8, damagePct: 0.28, endStagger: 1.5, dash: true, labelKey: 'boss.skill.drawRush' },
    leafWhirl: { phase: 1, windup: 1.2, shape: 'ring', radius: 7, innerRadius: 2.5, damagePct: 0.12, knockback: 4, labelKey: 'boss.skill.leafWhirl' },
    kenpaIai: { phase: 2, windup: 0.8, shape: 'cone', radius: 8, halfAngle: Math.PI / 3, damagePct: 0.3, whiffStagger: 3.0, labelKey: 'boss.skill.kenpaIai' },
    sandChase: { phase: 2, windup: 1.0, shape: 'circle', radius: 2.6, damagePct: 0.25, labelKey: 'boss.skill.sandChase' },
    silentStep: { phase: 2, windup: 1.5, strikeWindup: 0.8, shape: 'cone', radius: 3.2, halfAngle: 0.9, damagePct: 0.3, labelKey: 'boss.skill.silentStep', silence: true },
    midThrust: { phase: 2, windup: 0.9, hits: 3, interval: 0.6, shape: 'line', length: 9, width: 1.4, damagePct: 0.16, labelKey: 'boss.skill.midThrust' },
    lureCounter: { phase: 3, windup: 1.0, strikeWindup: 0.8, shape: 'cone', radius: 5, halfAngle: 1.2, damagePct: 0.4, whiffStagger: 3.5, labelKey: 'boss.skill.lureCounter' },
    ougiFlash: { phase: 3, windup: 1.5, shape: 'line', length: 42, width: 3.0, damagePct: 0.55, endStagger: 3.5, labelKey: 'boss.skill.ougiFlash', silence: true },
    zanshinCombo: { phase: 3, windup: 0.9, hits: 5, interval: 0.8, shape: 'cone', radius: 4.2, halfAngle: 0.9, damagePct: 0.14, endStagger: 2.5, labelKey: 'boss.skill.zanshinCombo' },
  },
  phaseSkills: {
    1: ['ichimonjiSlash', 'kesaTriple', 'drawRush', 'leafWhirl'],
    2: ['sandChase', 'silentStep', 'midThrust', 'ichimonjiSlash'],
    3: ['ougiFlash', 'zanshinCombo', 'drawRush', 'leafWhirl'],
  },
  playerHpRef: 3239, // Lv.19 reference HP (boss.md §5); damagePct is relative to player max HP
  rewards: {
    expPool: 324000, colPool: 54000, lastAttackBonus: 'Ichimonji Saya',
    drops: ['粗鐵礦 ×4–6', '竹鋼錠 ×2–3', '青竹蛇毒囊 ×1–2', '初級結晶碎片 ×2–3', '一文字的刀鐔碎片 ×1'],
  },
  switch: { cooldownS: 12, iframeS: 0.8, comboBase: 1.5, comboStep: 0.1, comboMax: 2.5, partnerBurstPct: 0.012 },
});

export function createBossSystem(ctx = {}, deps = {}) {
  const THREE = resolveTHREE(ctx);
  const scene = resolveScene(ctx);
  const events = createEmitter();
  const pool = createTelegraphPool(ctx, THREE, scene, { color: '#ff5a3c' });
  const spec = BOSS_SPEC;
  const tune = ctx.bossTuning || {};
  const hpScale = tune.hpScale ?? 1; // demo scaling (e.g. 400/96000) without changing spec numbers

  const b = {
    active: false, state: 'dormant', t: 0,
    hp: spec.totalHp * hpScale, maxHp: spec.totalHp * hpScale,
    x: spec.position.x, z: spec.position.z, yaw: 0,
    phase: 1, bar: 1,
    skill: null, skillId: null, hitIndex: 0, nextHitT: 0,
    staggerT: 0, staggerReason: null,
    shiftT: 0, pendingPhase: null,
    cd: 2,
    lureArmed: false,
    kenpaPending: false,
    sandWindupCut: 0,
    approachHeadings: [],
    battleTime: 0,
    damageDealt: 0,
    lastAttackBy: 'player',
    defeated: false,
    clear: null,
    timeScale: 1,
  };
  const sw = { gauge: 0, ready: false, prompt: false, windowOpen: false, windowT: 0, cd: 0, count: 0, combo: 1, iframeT: 0, active: false, activeT: 0, partner: null };

  // ---------------- visuals ----------------
  const root = THREE && scene ? new THREE.Group() : null;
  if (root) { root.name = 'floor10-content-boss'; scene.add(root); }
  let bossObj = null, partnerObj = null, shards = null;
  let bossReady = Promise.resolve();
  const shardData = [];
  if (root) {
    bossObj = new THREE.Group();
    bossObj.name = 'boss-ichimonji';
    const fb = makeHumanoid(THREE, { robe: 0x1d2a4a, hair: 0x1a1a1a, height: 1.85, hat: 'kasa' });
    fb.name = 'boss-fallback';
    fb.visible = false;
    const armor = mesh(THREE, new THREE.BoxGeometry(0.62, 0.5, 0.36), mat(THREE, 0x9a8a4a), 'bamboo-armor');
    armor.position.y = 1.15;
    armor.visible = false;
    const sword = mesh(THREE, new THREE.BoxGeometry(0.05, 0.05, 1.1), mat(THREE, 0xd0d6dc), 'katana');
    sword.position.set(0.35, 1.0, 0.4);
    sword.visible = false;
    bossObj.add(fb, armor, sword);
    bossObj.position.set(b.x, 0, b.z);
    root.add(bossObj);
    bossReady = Promise.resolve()
      .then(async () => {
        const gltf = await loadBossGltf(spec.model.local);
        bossClips = gltf.animations || [];
        return cloneSkinned(THREE, gltf.scene);
      })
      .then((m) => {
        if (!m || !bossObj) throw new Error('boss model missing');
        normalizeModel(THREE, m, spec.model.height);
        bossModel = m;
        setupBossRig(m);
        fb.visible = false;
        armor.visible = false;
        sword.visible = false;
        m.traverse((o) => {
          if (!o.isMesh) return;
          o.castShadow = false;
          o.receiveShadow = true;
          o.frustumCulled = false;
        });
        bossObj.add(m);
        groundSkinned(THREE, m);
        bossObj.visible = true;
      })
      .catch((err) => {
        console.error('[floor-010] boss model load failed', err);
        fb.visible = true;
        armor.visible = true;
        sword.visible = true;
      });

    partnerObj = new THREE.Group();
    partnerObj.name = 'switch-partner';
    partnerObj.add(makeHumanoid(THREE, { robe: 0x2f4f6f, hair: 0x3a2a20, height: 1.7 }));
    partnerObj.visible = false;
    root.add(partnerObj);
    sw.partner = { x: b.x + 6, z: b.z + 8 };
  }


  // ---------------- 一文字架勢與戰鬥動作 ----------------
  // vinish-sword-master.glb 內含 Idle / Walk / Run；過去從未播放，停在綁定姿勢（手臂外張）。
  // 以 Idle 為底，再疊加武士持刀架勢：雙手收在身前握刀（中段），並依招式狀態做拔刀／斬擊／收勢。
  let bossModel = null;
  let bossClips = [];
  let bossMixer = null;
  let bossBones = null;
  let bossPoseTime = 0;
  const bossRest = new Map();
  const BOSS_STANCES = {
    // [bone, x, y, z] additive offsets in radians, applied on top of the Idle clip
    middle: [ // 中段：刀尖指向對手喉部，雙肘微彎收於身前
      ['UpperArm_R', 0.0, 0.0, 1.15], ['LowerArm_R', -0.6, 0.3, 0.0], ['Hand_R', 0.0, 0.0, 0.0],
      ['UpperArm_L', 0.0, 0.0, -1.15], ['LowerArm_L', -0.6, -0.3, 0.0],
      ['Spine', 0.06, -0.18, 0.0], ['Chest', 0.02, -0.10, 0.0],
      ['UpperLeg_L', 0.0, 0.0, -0.06], ['UpperLeg_R', 0.0, 0.0, 0.06],
    ],
    high: [ // 上段：刀舉過頭頂
      ['UpperArm_R', -2.25, 0.10, -1.2], ['LowerArm_R', -0.85, 0.20, 0.0],
      ['UpperArm_L', -2.05, -0.10, 0.35], ['LowerArm_L', -0.95, -0.20, 0.0],
      ['Spine', -0.04, -0.10, 0.0],
    ],
    low: [ // 下段：刀尖朝下前方，重心壓低
      ['UpperArm_R', -0.30, 0.10, -0.85], ['LowerArm_R', -0.25, 0.30, 0.0],
      ['UpperArm_L', -0.28, -0.10, 0.85], ['LowerArm_L', -0.30, -0.30, 0.0],
      ['Spine', 0.16, -0.12, 0.0], ['UpperLeg_L', -0.22, 0.0, -0.05], ['UpperLeg_R', -0.18, 0.0, 0.05],
      ['LowerLeg_L', 0.30, 0.0, 0.0], ['LowerLeg_R', 0.26, 0.0, 0.0],
    ],
    draw: [ // 拔刀：雙手仍收在腰前，右手握柄、左手按鞘，身體側轉
      ['UpperArm_R', 0.15, -0.25, 1.05], ['LowerArm_R', -1.05, 0.35, 0.0],
      ['UpperArm_L', 0.10, 0.20, -0.95], ['LowerArm_L', -0.95, -0.30, 0.0],
      ['Spine', 0.12, 0.38, 0.0], ['Chest', 0.05, 0.16, 0.0],
    ],
    slash: [ // 斬擊：雙臂由中段向前下方揮出，刀尖壓低
      ['UpperArm_R', -0.55, 0.15, 0.72], ['LowerArm_R', -0.35, 0.15, 0.0],
      ['UpperArm_L', -0.50, -0.15, -0.68], ['LowerArm_L', -0.40, -0.15, 0.0],
      ['Spine', 0.20, -0.32, 0.0], ['Chest', 0.08, -0.12, 0.0],
    ],
    recover: [ // 收勢（殘心）：刀停在身前偏低處，雙肘仍收住
      ['UpperArm_R', -0.15, 0.20, 1.00], ['LowerArm_R', -0.55, 0.20, 0.0],
      ['UpperArm_L', -0.12, -0.18, -1.00], ['LowerArm_L', -0.60, -0.20, 0.0],
      ['Spine', 0.10, -0.28, 0.0],
    ],
  };

  async function loadBossGltf(file) {
    const [{ getSmartGltfLoader }] = await Promise.all([import('../../../../shared/models/rig-loader.js')]);
    const url = new URL('../../' + file.replace(/^\.?\//, ''), import.meta.url).href;
    const gltf = await new Promise((resolve, reject) => getSmartGltfLoader().load(url, resolve, undefined, reject));
    if (!gltf?.scene) throw new Error('empty boss gltf: ' + file);
    return gltf;
  }

  function setupBossRig(m) {
    const bones = {};
    m.traverse((o) => {
      if (o.isBone) {
        bones[o.name] = o;
        bossRest.set(o.name, o.quaternion.clone());
      }
    });
    bossBones = bones;
    if (bossClips.length && THREE.AnimationMixer) {
      bossMixer = new THREE.AnimationMixer(m);
      const idle = bossClips.find((c) => /^idle$/i.test(c.name)) || bossClips[0];
      const act = bossMixer.clipAction(idle);
      act.play();
      bossMixer.update(0.3);
    }
    bossObj.userData.bossClips = bossClips.map((c) => c.name);
  }

  const _bq = new THREE.Quaternion();
  const _be = new THREE.Euler();
  function applyBossOffsets(poseName, weight) {
    const list = BOSS_STANCES[poseName];
    if (!list || !bossBones || weight <= 0) return;
    for (const [name, x, y, z] of list) {
      const bone = bossBones[name];
      if (!bone) continue;
      _be.set(x * weight, y * weight, z * weight, 'XYZ');
      _bq.setFromEuler(_be);
      bone.quaternion.multiply(_bq);
    }
  }

  function bossStanceName() {
    const ph = spec.phases.find((x) => x.phase === b.phase);
    return 'middle'; // 待機一律採中段持刀架勢（雙手收於身前握刀）
  }

  function updateBossPose(dt) {
    if (!bossModel || !bossBones) return;
    bossPoseTime += dt;
    if (bossMixer) bossMixer.update(dt);
    const stance = bossStanceName();
    const attacking = b.state === 'telegraph' || b.state === 'combo' || b.state === 'lureStrike' || b.state === 'strike';
    if (b.state === 'shift') {
      // 換架勢：先收刀入鞘姿勢再拔刀進入新架勢
      const k = clamp(b.shiftT / Math.max(0.1, spec.stanceShiftS), 0, 1);
      applyBossOffsets('draw', Math.sin((1 - k) * Math.PI));
      applyBossOffsets(stance, 1 - Math.sin((1 - k) * Math.PI) * 0.6);
    } else if (attacking) {
      const skill = b.skillId ? spec.skills[b.skillId] : null;
      const windup = Math.max(0.3, skill?.windup || 0.9);
      const prog = clamp((b.t || 0) / windup, 0, 1);
      const isDraw = b.skillId === 'drawRush' || b.skillId === 'kenpaIai' || b.skillId === 'ougiFlash';
      if (b.state === 'telegraph' && prog < 0.72) {
        // 預備：拔刀類招式先沉入拔刀姿勢，其餘舉刀蓄勢
        applyBossOffsets(isDraw ? 'draw' : stance, 1);
        if (!isDraw) applyBossOffsets(stance === 'high' ? 'middle' : 'high', 0.45 * prog);
      } else if (prog < 1 || b.state !== 'telegraph') {
        applyBossOffsets('slash', 1);
      }
    } else if (b.state === 'skillEnd' || b.state === 'stagger') {
      applyBossOffsets('recover', b.state === 'stagger' ? 0.6 : 1);
    } else {
      applyBossOffsets(stance, 1);
      // 呼吸起伏
      const chest = bossBones.Chest;
      if (chest) {
        _be.set(Math.sin(bossPoseTime * 1.7) * 0.018, 0, 0);
        chest.quaternion.multiply(_bq.setFromEuler(_be));
      }
    }
    bossObj.userData.bossStance = attacking ? 'attack:' + (b.skillId || '') : stance;
    if (!bossModel.userData.grounded) {
      groundSkinned(THREE, bossModel);
      bossModel.userData.grounded = true;
    }
  }

  // ---------------- helpers ----------------
  const playerMaxHp = (state) => state?.player?.maxHp ?? ctx.player?.maxHp ?? spec.playerHpRef;
  function damagePlayer(amount, info) {
    try {
      if (typeof ctx.damagePlayer === 'function') return ctx.damagePlayer(amount, info);
      if (ctx.player && Number.isFinite(ctx.player.hp)) { ctx.player.hp = Math.max(0, ctx.player.hp - amount); return; }
      if (ctx.state && Number.isFinite(ctx.state.php)) { ctx.state.php = Math.max(0, ctx.state.php - amount); }
    } catch (err) { console.error('[floor-010] boss damagePlayer failed', err); }
  }
  function invulnerable(state) {
    return sw.iframeT > 0 || (state?.iframeT ?? state?.player?.iframeT ?? 0) > 0 || !!state?.player?.invulnerable;
  }
  function phaseFor(hp) {
    const r = hp / b.maxHp;
    return r > 0.7 ? 1 : r > 0.35 ? 2 : 3;
  }
  function barFor(hp) {
    const per = b.maxHp / spec.hpBars;
    return clamp(spec.hpBars - Math.ceil(hp / per) + 1, 1, spec.hpBars);
  }
  function face(p) { b.yaw = Math.atan2(p.x - b.x, p.z - b.z); }

  function openSwitchWindow(reason, dur = 2.0) {
    sw.windowOpen = true;
    sw.windowT = Math.max(sw.windowT, dur);
    sw.prompt = sw.cd <= 0;
    events.emit('switchWindow', { reason, duration: dur });
  }

  function stagger(sec, reason) {
    b.state = 'stagger';
    b.staggerT = sec;
    b.staggerReason = reason;
    b.skill = null;
    b.lureArmed = false;
    openSwitchWindow(reason, sec);
    events.emit('stagger', { seconds: sec, reason });
    notify(ctx, t('boss.stagger', { sec: sec.toFixed(1) }), 'success');
  }

  // ---------------- telegraphs ----------------
  let warn = null;
  function showTelegraph(skill, p, override = {}) {
    warn = warn || pool.make();
    const area = { shape: skill.shape, x: b.x, y: 0, z: b.z, facing: b.yaw, ...override };
    if (skill.shape === 'line') { area.length = override.length ?? skill.length; area.width = override.width ?? skill.width; }
    else {
      area.radius = override.radius ?? skill.radius;
      if (skill.shape === 'cone') area.halfAngle = override.halfAngle ?? skill.halfAngle;
      if (skill.shape === 'ring') area.innerRadius = skill.innerRadius;
    }
    if (skill.id === 'sandChase' || override.atTarget) { area.x = p.x; area.z = p.z; }
    warn.show(area);
    return area;
  }

  function startSkill(id, p, mods) {
    const skill = { ...spec.skills[id], id };
    face(p);
    let windup = skill.windup;
    if (id === 'sandChase' || id === 'kenpaIai') windup = Math.max(0.8, windup - b.sandWindupCut);
    b.skill = skill;
    b.skillId = id;
    b.skillWindup = windup;
    b.hitIndex = 0;
    b.state = 'telegraph';
    b.t = 0;
    b.area = showTelegraph(skill, p);
    if (skill.silence) events.emit('silence', { skill: id });
    events.emit('bossTelegraph', { skill: id, windup, area: { ...b.area } });
    notify(ctx, t('boss.telegraph', { skill: t(skill.labelKey) }), 'warn');
    playSound(ctx, 'boss');
  }

  function resolveHit(p, state) {
    const skill = b.skill;
    if (!skill) return;
    const covered = coversArea(b.area, p.x, p.z);
    warn?.land();
    const name = t(skill.labelKey);
    if (covered && !invulnerable(state)) {
      const dmg = Math.round(playerMaxHp(state) * skill.damagePct);
      damagePlayer(dmg, { source: 'ichimonji', skill: skill.id });
      events.emit('playerHit', { skill: skill.id, damage: dmg });
      playSound(ctx, 'hit');
      if (skill.id === 'ichimonjiSlash') { /* landed: no whiff stagger */ b.afterHit = null; }
      b.lastHitLanded = true;
    } else {
      events.emit('playerDodged', { skill: skill.id });
      b.lastHitLanded = false;
      if (skill.whiffStagger && b.hitIndex >= (skill.hits || 1) - 1) b.pendingWhiffStagger = skill.whiffStagger;
    }
    b.hitIndex++;
    void name;
  }

  function finishSkill() {
    const skill = b.skill;
    warn?.cancel();
    if (b.pendingWhiffStagger) {
      const s = b.pendingWhiffStagger; b.pendingWhiffStagger = 0;
      stagger(s, skill.id + ':whiff');
      return;
    }
    if (skill?.endStagger && !b.lastHitLanded) { stagger(skill.endStagger, skill.id + ':end'); return; }
    if (skill?.endStagger && skill.id !== 'ichimonjiSlash') { stagger(skill.endStagger * 0.6, skill.id + ':recover'); return; }
    b.skill = null;
    b.state = 'idle';
    b.cd = 1.6 + Math.random() * 1.2;
    b.t = 0;
  }

  // ---------------- public combat API ----------------
  function start(opts = {}) {
    if (b.active || b.defeated) return snapshot();
    b.active = true;
    b.state = 'entrance';
    b.t = 0;
    b.battleTime = 0;
    const flags = deps.quests?.getFlags?.() || {};
    const forced = !!(opts.forcedBreakthrough ?? flags.flag_f010_main_forced_breakthrough);
    deps.env?.setBossRoom?.(true, { forcedBreakthrough: forced });
    deps.env?.setLeafDensity?.(forced ? 3 : 1);
    b.forced = forced;
    events.emit('bossStart', { forcedBreakthrough: forced });
    notify(ctx, t('boss.entrance'));
    playSound(ctx, 'taiko');
    return snapshot();
  }

  /**
   * Player uses a sword skill. opts: { feint, windup, fromBehind, damageType, damage }
   * Phase 2/3 Insight: sword skills in the frontal cone within kenpa range are countered.
   * A feint (佯攻) baits the iai, which whiffs → long stagger (Switch window).
   */
  function playerSkill(opts = {}, state = {}) {
    if (!b.active || b.defeated) return null;
    const p = playerPos(ctx, state);
    const d = dist2(p, b);
    const ph = spec.phases[b.phase - 1];
    const frontal = (() => {
      const toPlayer = Math.atan2(p.x - b.x, p.z - b.z);
      const diff = Math.atan2(Math.sin(toPlayer - b.yaw), Math.cos(toPlayer - b.yaw));
      return Math.abs(diff) <= (ph.kenpaHalfAngle ?? Math.PI / 3);
    })();
    if (opts.feint) {
      if (b.phase >= 2 && frontal && d <= (ph.kenpaRange || 8) && b.state !== 'stagger') {
        startSkill('kenpaIai', p);
        b.skill.feinted = true;
        events.emit('feint', { success: true });
        return { feint: true, baited: true };
      }
      return { feint: true, baited: false };
    }
    // Phase 3 lure: striking the exposed back/side triggers the counter.
    if (b.phase === 3 && b.lureArmed && (!frontal || opts.fromBehind)) {
      b.lureArmed = false;
      startSkill('lureCounter', p);
      b.state = 'lureStrike';
      b.skillWindup = spec.skills.lureCounter.strikeWindup;
      notify(ctx, t('boss.lureTriggered'), 'danger');
      return { lure: true };
    }
    if (b.phase >= 2 && frontal && d <= (ph.kenpaRange || 8) && (opts.windup ?? 0.9) >= 0.6 && b.state !== 'stagger' && b.state !== 'shift') {
      startSkill('kenpaIai', p);
      notify(ctx, t('boss.kenpaWarn'), 'warn');
      return { countered: true };
    }
    return damageBoss(opts.damage ?? 1200, { by: opts.by || 'player', damageType: opts.damageType });
  }

  function feint(state = {}) { return playerSkill({ feint: true }, state); }

  function parry(state = {}) {
    if (!b.active || b.defeated) return null;
    if ((b.state === 'telegraph' || b.state === 'lureStrike') && b.skill && b.t >= b.skillWindup - 0.25) {
      warn?.cancel();
      b.parries = (b.parries || 0) + 1;
      stagger(2.0, 'parry');
      playSound(ctx, 'parry');
      events.emit('parry', { skill: b.skillId });
      return { parried: true };
    }
    return { parried: false };
  }

  function damageBoss(amount, opts = {}) {
    if (!b.active || b.defeated || b.state === 'entrance') return null;
    let dmg = amount * (opts.multiplier ?? 1);
    if (opts.damageType === 'blunt') dmg *= 1.2; // 打擊（破竹甲）
    if (b.state === 'stagger') dmg *= 1.25;
    if (sw.active) dmg *= sw.combo;
    dmg = Math.round(dmg);
    b.hp = Math.max(0, b.hp - dmg);
    b.damageDealt += dmg;
    b.lastAttackBy = opts.by || 'player';
    events.emit('bossHit', { damage: dmg, hp: b.hp, by: b.lastAttackBy });
    sw.gauge = clamp(sw.gauge + dmg / (b.maxHp * 0.08), 0, 1);
    if (sw.gauge >= 1 && sw.cd <= 0) { sw.ready = true; sw.prompt = true; }
    const nb = barFor(b.hp);
    if (nb !== b.bar) { b.bar = nb; events.emit('barBreak', { bar: nb }); }
    if (b.hp <= 0) { defeat(); return { damage: dmg, hp: 0, defeated: true }; }
    const np = phaseFor(b.hp);
    if (np !== b.phase && b.state !== 'shift') {
      b.pendingPhase = np;
      b.phase = np; // HP threshold defines the phase immediately; the 2 s shift is the stance animation / Switch window
      b.state = 'shift';
      b.shiftT = spec.stanceShiftS;
      warn?.cancel();
      b.skill = null;
      openSwitchWindow('stanceShift', spec.stanceShiftS);
      events.emit('phaseChange', { phase: np, label: t(spec.phases[np - 1].labelKey) });
      notify(ctx, t('boss.stanceShift'));
      deps.env?.setLeafDensity?.(np === 1 ? 1 : np === 2 ? 2 : 3);
    }
    return { damage: dmg, hp: b.hp, phase: b.phase };
  }

  // ---------------- Switch! ----------------
  function requestSwitch(state = {}) {
    if (!b.active || b.defeated) return { ok: false, reason: 'inactive' };
    if (sw.cd > 0) { notify(ctx, t('switch.cooldown', { sec: sw.cd.toFixed(1) })); return { ok: false, reason: 'cooldown', cd: sw.cd }; }
    if (!(sw.windowOpen || sw.ready || b.state === 'stagger' || b.state === 'shift')) return { ok: false, reason: 'notReady' };
    sw.count++;
    sw.combo = clamp(spec.switch.comboBase + spec.switch.comboStep * (sw.count - 1), 1, spec.switch.comboMax);
    sw.iframeT = spec.switch.iframeS;
    sw.cd = spec.switch.cooldownS;
    sw.active = true;
    sw.activeT = 4;
    sw.gauge = 0;
    sw.ready = false;
    sw.prompt = false;
    sw.windowOpen = false;
    // partner tags in: burst damage, aggro swap (boss turns to partner)
    const burst = Math.round(b.maxHp * spec.switch.partnerBurstPct * sw.combo);
    if (partnerObj) {
      partnerObj.visible = true;
      const p = playerPos(ctx, state);
      partnerObj.position.set(p.x + 1.2, 0, p.z - 0.6);
      partnerObj.rotation.y = Math.atan2(b.x - p.x, b.z - p.z);
    }
    events.emit('switch', { count: sw.count, combo: sw.combo, partner: t('switch.partner') });
    notify(ctx, t('switch.executed', { partner: t('switch.partner'), mult: sw.combo.toFixed(1) }), 'success');
    playSound(ctx, 'burst');
    try { ctx.camera?.shake?.(0.3); ctx.vfx?.switchBurst?.(); } catch (err) { console.error('[floor-010] boss switch vfx failed', err); }
    const res = damageBoss(burst, { by: 'partner', multiplier: 1 });
    return { ok: true, count: sw.count, combo: sw.combo, burst, result: res };
  }

  // ---------------- defeat: bow → shard shatter → CONGRATULATIONS ----------------
  function defeat() {
    if (b.defeated) return;
    b.defeated = true;
    b.hp = 0;
    b.state = 'bow';
    b.t = 0;
    warn?.cancel();
    sw.prompt = false;
    events.emit('bossDefeated', { lastAttackBy: b.lastAttackBy });
    notify(ctx, t('boss.finalBow'));
  }

  function spawnShards() {
    if (!THREE || !root || !bossObj) return;
    shards = new THREE.Group();
    shards.name = 'boss-shards';
    const colors = [0x9fd8ff, 0xd6f0ff, 0x7fb8e6, 0xbfe6ff];
    const n = tune.shardCount ?? 90;
    for (let i = 0; i < n; i++) {
      const s = 0.12 + Math.random() * 0.28;
      const geo = i % 3 === 0 ? new THREE.TetrahedronGeometry(s) : new THREE.OctahedronGeometry(s, 0);
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: colors[i % colors.length], transparent: true, opacity: 0.95 }));
      const a = Math.random() * Math.PI * 2, r = Math.random() * 0.5;
      m.position.set(b.x + Math.cos(a) * r, 0.2 + Math.random() * 1.8, b.z + Math.sin(a) * r);
      m.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
      shards.add(m);
      const sp = 2 + Math.random() * 5;
      shardData.push({ m, vx: Math.cos(a) * sp, vy: 2 + Math.random() * 4, vz: Math.sin(a) * sp, rx: (Math.random() - 0.5) * 8, ry: (Math.random() - 0.5) * 8 });
    }
    root.add(shards);
    bossObj.visible = false;
  }

  function updateShards(dt) {
    if (!shards) return;
    for (const s of shardData) {
      s.vy -= 9.81 * dt * 0.6;
      s.m.position.x += s.vx * dt;
      s.m.position.y += s.vy * dt;
      s.m.position.z += s.vz * dt;
      s.m.rotation.x += s.rx * dt;
      s.m.rotation.y += s.ry * dt;
      if (s.m.material) s.m.material.opacity = Math.max(0, s.m.material.opacity - dt * 0.35);
    }
  }

  let overlayEl = null;
  function clearStats() {
    return {
      time: +b.battleTime.toFixed(1),
      damage: b.damageDealt,
      switches: sw.count,
      feints: b.feints || 0,
      parries: b.parries || 0,
      lastAttackBy: b.lastAttackBy,
      lastAttackBonus: b.lastAttackBy === 'player' ? spec.rewards.lastAttackBonus : null,
      rewards: spec.rewards,
    };
  }

  function showOverlay(stats) {
    const doc = getDocument(ctx);
    if (!doc?.createElement || ctx.bossOverlay === false) return null;
    try {
      overlayEl = doc.createElement('div');
      overlayEl.id = 'floor10-congratulations';
      overlayEl.setAttribute('role', 'dialog');
      overlayEl.style.cssText = 'position:fixed;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;pointer-events:none;z-index:9999;color:#fff;font-family:serif;text-shadow:0 0 18px rgba(120,190,255,.9);background:radial-gradient(ellipse at center,rgba(20,40,70,.35),rgba(0,0,0,0));opacity:0;transition:opacity .8s';
      renderOverlay(stats);
      doc.body?.appendChild(overlayEl);
      setTimeout(() => { if (overlayEl) overlayEl.style.opacity = '1'; }, 30);
      return overlayEl;
    } catch (err) { console.error('[floor-010] boss overlay failed', err); return null; }
  }

  function renderOverlay(stats) {
    if (!overlayEl) return;
    const la = stats.lastAttackBonus ? '<div style="margin-top:8px;color:#ffe27a">' + t('clear.lastAttack') + ': ' + t('clear.laItem') + '</div>' : '';
    overlayEl.innerHTML =
      '<div style="font-size:64px;letter-spacing:.18em;font-weight:700">' + t('clear.title') + '</div>' +
      '<div style="font-size:22px;margin-top:6px">' + t('clear.subtitle') + '</div>' +
      '<div style="font-size:16px;margin-top:2px;opacity:.85">' + t('clear.floor') + '</div>' +
      '<div style="margin-top:18px;font-size:18px;line-height:1.8;text-align:center">' +
      t('clear.time') + '：' + stats.time + 's<br>' + t('clear.damage') + '：' + stats.damage + '<br>' +
      t('clear.switches') + '：' + stats.switches + '　' + t('clear.parries') + '：' + stats.parries +
      la +
      '<div style="margin-top:8px;font-size:15px;opacity:.9">' + t('clear.rewardPool') + '</div>' +
      '<div style="font-size:14px;opacity:.8">' + t('clear.drops') + '</div>' +
      '<div style="font-size:14px;opacity:.8">' + t('clear.mainBonus') + '</div></div>';
  }

  const offLocale = onLocaleChange(() => { if (b.clear) renderOverlay(b.clear.stats); });

  function beginShatter() {
    b.state = 'shatter';
    b.t = 0;
    b.timeScale = 0.35; // slow-mo
    try { ctx.setTimeScale?.(0.35); } catch (err) { console.error('[floor-010] setTimeScale failed', err); }
    spawnShards();
    playSound(ctx, 'burst');
    events.emit('bossShatter', { shards: shardData.length });
  }

  function beginClear() {
    b.state = 'clear';
    b.t = 0;
    b.timeScale = 1;
    try { ctx.setTimeScale?.(1); } catch (err) { console.error('[floor-010] setTimeScale failed', err); }
    const stats = clearStats();
    b.clear = { title: 'CONGRATULATIONS', stats, shown: true };
    showOverlay(stats);
    try { ctx.hud?.showClear?.(b.clear); ctx.onBossClear?.(b.clear); } catch (err) { console.error('[floor-010] boss clear HUD failed', err); }
    events.emit('clear', b.clear);
    deps.quests?.onBossDefeated?.(stats);
    deps.env?.setBossRoom?.(false);
  }

  // ---------------- AI ----------------
  function chooseSkill(p) {
    const list = spec.phaseSkills[b.phase];
    if (b.phase === 3 && !b.lureArmed && Math.random() < 0.35) return 'lure';
    // sand reading: repeated approach routes → chase slash
    if (b.phase >= 2 && (deps.env?.repeatedRouteCount?.() ?? 0) >= 12) {
      b.sandWindupCut = Math.min(0.2, b.sandWindupCut + 0.1); // 1.0 → min 0.8
      notify(ctx, t('boss.sandRead'), 'warn');
      return 'sandChase';
    }
    return list[Math.floor(Math.random() * list.length)];
  }

  function updateAI(dt, p, state, mods) {
    b.t += dt;
    switch (b.state) {
      case 'entrance':
        if (b.t >= spec.entranceBowS) { b.state = 'idle'; b.t = 0; b.cd = 1.0; face(p); }
        break;
      case 'idle': {
        face(p);
        // approach slowly to mid range
        const d = dist2(p, b);
        if (d > 4.5) { b.x += Math.sin(b.yaw) * 1.6 * dt; b.z += Math.cos(b.yaw) * 1.6 * dt; }
        b.cd -= dt;
        if (b.phase === 3 && !b.lureArmed && b.cd <= 0.6 && Math.random() < dt * 0.8) {
          b.lureArmed = true; b.lureT = 0;
          notify(ctx, t('boss.lureWarn'), 'warn');
          events.emit('lure', {});
        }
        if (b.cd <= 0) {
          const id = chooseSkill(p);
          if (id === 'lure') { b.lureArmed = true; b.cd = 2; }
          else startSkill(id, p, mods);
        }
        break;
      }
      case 'telegraph': {
        const skill = b.skill;
        if (b.t < b.skillWindup * 0.55 && skill.id !== 'sandChase') { face(p); b.area.facing = b.yaw; if (skill.shape !== 'ring') { b.area.x = b.x; b.area.z = b.z; } warn?.follow({ facing: b.yaw, x: b.area.x, z: b.area.z }); }
        warn?.progress(b.t / b.skillWindup);
        if (b.t >= b.skillWindup) {
          if (skill.feinted) {
            // baited iai whiffs
            warn?.cancel();
            b.feints = (b.feints || 0) + 1;
            notify(ctx, t('boss.kenpaWhiff', { sec: skill.whiffStagger.toFixed(1) }), 'success');
            stagger(skill.whiffStagger, 'kenpaIai:feinted');
            break;
          }
          if (skill.dash) { b.x += Math.sin(b.area.facing) * skill.length * 0.75; b.z += Math.cos(b.area.facing) * skill.length * 0.75; }
          resolveHit(p, state);
          const hits = skill.hits || 1;
          if (b.hitIndex < hits) { b.state = 'combo'; b.nextHitT = skill.interval; b.t = 0; }
          else { b.state = 'skillEnd'; b.t = 0; }
        }
        break;
      }
      case 'combo': {
        const skill = b.skill;
        if (b.nextHitT > 0.35 && b.t > 0.2 && !warn?.active) {
          face(p);
          b.area = showTelegraph(skill, p, skill.shape === 'cone' ? {} : {});
        }
        warn?.progress(b.t / skill.interval);
        b.nextHitT -= dt;
        if (b.nextHitT <= 0) {
          resolveHit(p, state);
          if (b.hitIndex < skill.hits) { b.nextHitT = skill.interval; b.t = 0; }
          else { b.state = 'skillEnd'; b.t = 0; }
        }
        break;
      }
      case 'lureStrike': {
        warn?.progress(b.t / b.skillWindup);
        if (b.t >= b.skillWindup) {
          b.area = { ...b.area, facing: b.yaw };
          resolveHit(p, state);
          if (!b.lastHitLanded) { stagger(spec.skills.lureCounter.whiffStagger, 'lureCounter:whiff'); }
          else { b.state = 'idle'; b.cd = 1.5; b.skill = null; }
        }
        break;
      }
      case 'skillEnd':
        if (b.t >= 0.35) finishSkill();
        break;
      case 'stagger':
        b.staggerT -= dt;
        if (b.staggerT <= 0) { b.state = 'idle'; b.cd = 1.2; b.staggerReason = null; }
        break;
      case 'shift':
        b.shiftT -= dt;
        if (b.shiftT <= 0) {
          b.pendingPhase = null;
          b.state = 'idle'; b.cd = 1.0;
          if (b.forced) b.forced = false; // after first stance shift the wind cycle returns to normal
        }
        break;
      default: break;
    }
  }

  function update(dt, state = {}) {
    dt = Number.isFinite(dt) ? Math.max(0, dt) : 0;
    const p = playerPos(ctx, state);
    if (!b.active && !b.defeated && state.autoStartBoss !== false) {
      const inArena = Math.hypot(p.x - b.x, p.z - b.z) < spec.arenaRadius && p.z < -57;
      const main = deps.quests?.getQuest?.('main');
      if (inArena && (ctx.bossAutoStart || main?.step === 'S3_arena_duel' || state.startBoss)) start();
    }
    if (state.input?.switchPressed || state.switchPressed) requestSwitch(state);
    if (state.input?.feintPressed) feint(state);
    if (state.input?.parryPressed) parry(state);

    if (sw.cd > 0) sw.cd = Math.max(0, sw.cd - dt);
    if (sw.iframeT > 0) sw.iframeT = Math.max(0, sw.iframeT - dt);
    if (sw.windowT > 0) { sw.windowT -= dt; if (sw.windowT <= 0) { sw.windowOpen = false; if (!sw.ready) sw.prompt = false; } }
    if (sw.active) { sw.activeT -= dt; if (sw.activeT <= 0) { sw.active = false; sw.combo = 1; if (partnerObj) partnerObj.visible = false; } }

    if (b.active && !b.defeated && !state.paused) {
      b.battleTime += dt;
      const mods = state.modifiers || deps.env?.getActiveModifiers?.({ position: p }) || {};
      updateAI(dt, p, state, mods);
    } else if (b.defeated) {
      b.t += dt;
      if (b.state === 'bow' && b.t >= 1.6) beginShatter();
      else if (b.state === 'shatter') { updateShards(dt); if (b.t >= 2.6) beginClear(); }
      else if (b.state === 'clear') updateShards(dt * 0.5);
    }
    warn?.update(dt);

    if (bossObj) {
      bossObj.position.set(b.x, 0, b.z);
      bossObj.rotation.y = b.yaw;
      const cam = ctx.camera;
      const inArenaView = !cam || cam.position.z < -42;
      bossObj.visible = inArenaView && !(b.defeated && b.state !== 'bow' && b.state !== 'entrance');
      if (b.state === 'stagger') bossObj.rotation.x = 0.25; else bossObj.rotation.x = 0;
      if (b.state === 'bow') bossObj.rotation.x = Math.min(0.6, b.t * 0.4);
      if (b.lureArmed) bossObj.rotation.y = b.yaw + Math.PI * 0.8;
      if (!state.paused) updateBossPose(dt);
    }
  }

  function snapshot() {
    return {
      active: b.active, state: b.state, hp: b.hp, maxHp: b.maxHp, phase: b.phase, bar: b.bar,
      skill: b.skillId && (b.state === 'telegraph' || b.state === 'combo' || b.state === 'lureStrike') ? b.skillId : null,
      stagger: b.state === 'stagger' ? +b.staggerT.toFixed(2) : 0,
      defeated: b.defeated, clear: b.clear ? { title: b.clear.title, stats: b.clear.stats } : null,
      shards: shardData.length,
      switch: { gauge: +sw.gauge.toFixed(2), ready: sw.ready, prompt: sw.prompt, windowOpen: sw.windowOpen, cooldown: +sw.cd.toFixed(2), count: sw.count, combo: sw.combo, iframe: sw.iframeT > 0 },
      battleTime: +b.battleTime.toFixed(1),
    };
  }

  return {
    spec,
    root,
    events,
    on: events.on,
    start,
    playerSkill,
    feint,
    parry,
    damageBoss,
    requestSwitch,
    getSwitchPrompt: () => (sw.prompt ? { text: t('switch.prompt'), hint: t('switch.hint', { key: ctx.switchKey || 'F' }), windowOpen: sw.windowOpen, ready: sw.ready } : null),
    getClear: () => b.clear,
    hideClear() { if (overlayEl) { overlayEl.parentNode?.removeChild?.(overlayEl); overlayEl = null; } },
    isDefeated: () => b.defeated,
    state: b,
    ready: bossReady,
    update,
    snapshot,
    dispose() { offLocale(); events.clear(); pool.dispose(); if (overlayEl) overlayEl.parentNode?.removeChild?.(overlayEl); if (root) disposeObject(root); },
  };
}
