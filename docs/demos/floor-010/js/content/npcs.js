/**
 * Floor 10 content — NPCs.
 * All 6 spec NPCs (floors/floor-010/npcs/*.md): 神無月宗一郎、阿千代、鐵屋源三、風見慎、青葉、小滿.
 * Positions, schedules, proximity, quest-aware bilingual dialogue (incl. rumors), markers and 3D setup.
 * Models: ctx.models / ctx.loadModel when available (shared manifest NPC models allowed for floor 10,
 * or the demo's local vinish models); procedural humanoid fallback otherwise.
 */

import { t, pick, onLocaleChange } from './i18n.js';
import {
  resolveTHREE, resolveScene, playerPos, dist2, createEmitter, makeHumanoid, makeMarker,
  tryGetModel, loadFloorModel, normalizeModel, groundSkinned, disposeObject, cloneSkinned,
} from './util.js';
import { decimateSkinnedToBudget, downscaleObjectMaps } from './char-budget.js';
import { applySideQuestLook } from './sidequest-looks.js';

export const NPC_INTERACT_RANGE = 3.2; // matches demo pick range

// 共用動態 NPC（Idle / Talk / Walk / Wave）：竹取町主要 NPC 改用 docs/shared/models/npcs 的綁骨模型。
const ANIMATED_NPC_MODELS = Object.freeze({
  soichiro: 'npc_swordsman_corin',
  shin: 'npc_swordsman_corin',
  genzo: 'npc_blacksmith_marla',
  ochiyo: 'npc_blacksmith_marla',
  // 支線核心 NPC：青葉（破門弟子）與小滿（採筍童）同樣改用共用綁骨模型，外觀由 sidequest-looks.js 客製
  aoba: 'npc_swordsman_corin',
  xiaoman: 'npc_blacksmith_marla',
});
const animatedNpcCache = new Map();
const animatedNpcTextures = new Map();

async function loadAnimatedNpcTemplate(modelId, isPhone) {
  const key = modelId + (isPhone ? ':phone' : ':desktop');
  if (!animatedNpcCache.has(key)) {
    animatedNpcCache.set(key, (async () => {
      const { getSmartGltfLoader } = await import('../../../../shared/models/rig-loader.js');
      const url = new URL('../../../../shared/models/npcs/' + modelId + '.glb', import.meta.url).href;
      const gltf = await new Promise((resolve, reject) => getSmartGltfLoader().load(url, resolve, undefined, reject));
      if (!gltf?.scene) throw new Error('empty animated NPC gltf: ' + modelId);
      const targetTris = isPhone ? 1100 : 2600;
      const tris = decimateSkinnedToBudget(gltf.scene, targetTris);
      downscaleObjectMaps(gltf.scene, isPhone ? 256 : 512);
      gltf.scene.userData.f010Tris = tris;
      return gltf;
    })());
    animatedNpcCache.get(key).catch((err) => { animatedNpcCache.delete(key); console.error('[floor10 npc] animated template failed', modelId, err); });
  }
  return animatedNpcCache.get(key);
}

export const NPC_DEFS = Object.freeze([
  {
    id: 'soichiro', specId: 'char-f010-soichiro-kannazuki', demoId: 'master',
    nameKey: 'npc.soichiro.name', roleKey: 'npc.soichiro.role',
    position: { x: 18, z: 36 }, zone: 'dojo', tier: 'Tier5 WORLD_UNIQUE', isAiNpc: true,
    model: { shared: 'npc_swordsman_corin', local: 'models/vinish-ronin.glb', height: 1.75 },
    colors: { robe: 0x1f2d4d, hair: 0xb8b8b8 },
    schedule: [[6, 18, 36, '道場晨練'], [11, 12, 28, '參道巡視'], [15, 18, 36, '道場授課'], [19, 14, 40, '道場靜坐']],
    rumors: ['rumor.bossCanon'],
  },
  {
    id: 'ochiyo', specId: 'char-f010-ochiyo', demoId: 'ochiyo',
    nameKey: 'npc.ochiyo.name', roleKey: 'npc.ochiyo.role',
    position: { x: -15, z: 35 }, zone: 'teahouse', tier: 'Tier2 VENDOR', isAiNpc: true,
    model: { shared: 'npc_potion_crystal_merchant', local: 'models/vinish-swordswoman.glb', height: 1.62 },
    colors: { robe: 0x7a3b4f, hair: 0x2a2024 },
    schedule: [[6, -15, 35, '茶屋開店'], [12, -11, 31, '茶屋門前招呼'], [17, -15, 35, '茶屋晚市'], [21, -17, 38, '茶屋打烊收拾']],
    rumors: ['rumor.townCanon', 'rumor.falseShortcut'],
  },
  {
    id: 'genzo', specId: 'char-f010-genzo-tetsuya',
    nameKey: 'npc.genzo.name', roleKey: 'npc.genzo.role',
    position: { x: -24, z: 31 }, zone: 'forge', tier: 'Tier2 VENDOR', isAiNpc: false,
    model: { shared: 'npc_blacksmith_marla', height: 1.72 },
    colors: { robe: 0x4a3a2c, hair: 0x3a3028 },
    schedule: [[5, -24, 31, '點燃竹炭爐'], [12, -24, 31, '接單鍛造'], [18, -16, 34, '茶屋喝焙茶'], [21, -24, 31, '回爐']],
    rumors: ['rumor.tamahagane'],
  },
  {
    id: 'shin', specId: 'char-f010-shin-kazami',
    nameKey: 'npc.shin.name', roleKey: 'npc.shin.role',
    position: { x: 7, z: 31 }, zone: 'town', tier: 'Tier3', isAiNpc: false,
    model: { shared: 'npc_intel_ranger', height: 1.72 },
    colors: { robe: 0x3e5a4a, hair: 0x1d1d22 },
    schedule: [[7, 7, 31, '商店街更新情報牌'], [13, 2, 8, '近郊實地驗證路線'], [19, -13, 34, '茶屋辯論']],
    rumors: ['rumor.betaKenpa'],
  },
  {
    id: 'aoba', specId: 'char-f010-aoba',
    nameKey: 'npc.aoba.name', roleKey: 'npc.aoba.role',
    position: { x: 34, z: -30 }, zone: 'cliff', tier: 'Tier4', isAiNpc: true,
    model: { shared: 'npc_swordsman_corin', local: 'models/vinish-ronin.glb', height: 1.72 },
    colors: { robe: 0x3f7f78, hair: 0x3f8f7a },
    schedule: [[6, 34, -30, '劍塚前換清水'], [12, 30, -22, '聽風崖練劍'], [18, 34, -30, '劍塚邊靜坐']],
    guidePost: { x: 1.5, z: 24 }, // north gate, hired guide
    rumors: [],
  },
  {
    id: 'xiaoman', specId: 'char-f010-xiaoman',
    nameKey: 'npc.xiaoman.name', roleKey: 'npc.xiaoman.role',
    position: { x: -32, z: 12 }, zone: 'village', tier: 'Tier3', isAiNpc: true, child: true,
    model: { shared: null, height: 1.25 },
    colors: { robe: 0xc9a24a, hair: 0x3b2a1e },
    schedule: [[6, -30, 6, '近郊採筍'], [13, -32, 12, '筍芽村分揀竹材'], [18, -33, 14, '村口小祠邊等家人']],
    lostPosition: { x: -20, z: -4 },
    rumors: [],
  },
]);

export function getNpcDef(id) {
  return NPC_DEFS.find(n => n.id === id || n.demoId === id || n.specId === id) || null;
}

/**
 * createNpcSystem(ctx, deps)
 * deps: { quests } — quest system (may be attached later via npc.attachQuests(q)).
 */
export function createNpcSystem(ctx = {}, deps = {}) {
  const THREE = resolveTHREE(ctx);
  const scene = resolveScene(ctx);
  const events = createEmitter();
  let quests = deps.quests || null;
  let talkingNpcId = null;
  const root = THREE && scene ? new THREE.Group() : null;
  if (root) { root.name = 'floor10-content-npcs'; scene.add(root); }

  const npcs = new Map();
  const npcLoads = [];
  for (const def of NPC_DEFS) {
    const n = {
      def, id: def.id,
      position: { ...def.position },
      home: { ...def.position },
      visible: true,
      object: null,
      marker: null,
      model: null,
      label: '',
      talked: 0,
    };
    npcs.set(def.id, n);
    if (root) buildVisual(n);
  }

  function buildVisual(n) {
    const def = n.def;
    const g = new THREE.Group();
    g.name = 'npc-' + def.id;
    const fallback = makeHumanoid(THREE, { ...def.colors, child: !!def.child, height: def.model?.height || 1.7 });
    fallback.name = 'npc-' + def.id + '-fallback';
    g.add(fallback);
    const marker = makeMarker(THREE, 0xffd45a, (def.child ? 1.5 : 2.3));
    g.add(marker);
    n.marker = marker;
    g.position.set(n.position.x, 0, n.position.z);
    root.add(g);
    n.object = g;
    // Optional model upgrade (non-blocking).
    const animatedId = ANIMATED_NPC_MODELS[def.id];
    const wantShared = def.model?.shared;
    if (animatedId) {
      const phone = !!(ctx.isPhone || ctx.quality === 'phone');
      npcLoads.push(loadAnimatedNpcTemplate(animatedId, phone)
        .then((gltf) => {
          if (!gltf || !n.object) return;
          const model = cloneSkinned(THREE, gltf.scene);
          normalizeModel(THREE, model, def.model?.height || 1.7);
          groundSkinned(THREE, model);
          model.name = 'npc-' + def.id + '-model';
          model.userData.animatedNpc = animatedId;
          model.traverse((o) => {
            if (!o.isMesh) return;
            o.castShadow = !phone;
            o.receiveShadow = true;
            o.frustumCulled = false;
            const mats = Array.isArray(o.material) ? o.material : [o.material];
            for (const m of mats) {
              if (!m) continue;
              for (const slot of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap']) {
                const tx = m[slot];
                if (!tx) continue;
                const tk = animatedId + '|' + (m.name || '') + '|' + slot;
                const hit = animatedNpcTextures.get(tk);
                if (hit) { if (tx !== hit) m[slot] = hit; }
                else animatedNpcTextures.set(tk, tx);
              }
            }
          });
          n.model = model;
          n.animated = true;
          n.object.add(model);
          bindNpcAnimations(n, model, gltf.animations || []);
          if (def.id === 'aoba' || def.id === 'xiaoman') {
            applySideQuestLook(THREE, model, def.id);
            if (def.id === 'xiaoman') {
              // 孩童比例改變骨架後重新正規化身高並貼地。
              // normalizeModel 以世界座標包圍盒置中；模型此時已掛在 NPC 群組下，
              // 先暫時卸下再正規化，避免把世界座標誤寫進區域座標而把小滿移出原位。
              const parent = model.parent;
              if (parent) parent.remove(model);
              model.position.set(0, 0, 0);
              model.scale.setScalar(1);
              normalizeModel(THREE, model, def.model?.height || 1.25);
              if (parent) parent.add(model);
            }
            groundSkinned(THREE, model);
          }
        })
        .catch((err) => { console.error('[floor10 npc] animated model load failed', def.id, err); }));
    } else if (wantShared || def.model?.local) {
      npcLoads.push(Promise.resolve()
        .then(async () => (wantShared ? await tryGetModel(ctx, wantShared) : null)
          || (def.model?.local ? await tryGetModel(ctx, def.model.local) : null)
          || (def.model?.local ? await loadFloorModel(ctx, def.model.local, def.model.height) : null))
        .then(model => {
          if (!model || !n.object) return;
          normalizeModel(THREE, model, def.model.height);
          groundSkinned(THREE, model);
          fallback.visible = true;
          model.visible = false;
          model.name = 'npc-' + def.id + '-model';
          model.traverse((o) => {
            if (!o.isMesh) return;
            o.castShadow = false;
            o.receiveShadow = true;
            o.frustumCulled = !o.isSkinnedMesh;
          });
          n.model = model;
          n.object.add(model);
        })
        .catch((err) => { console.error('[floor10 npc] model load failed', def.id, err); }));
    }
  }

  function bindNpcAnimations(n, model, clips) {
    if (!clips.length || !THREE.AnimationMixer) return;
    const mixer = new THREE.AnimationMixer(model);
    const actions = {};
    for (const clip of clips) {
      const key = String(clip.name || '').trim().toLowerCase();
      if (!key) continue;
      const act = mixer.clipAction(clip);
      if (key === 'wave') {
        act.setLoop(THREE.LoopOnce, 1);
        act.clampWhenFinished = true;
      }
      actions[key] = act;
    }
    n.mixer = mixer;
    n.actions = actions;
    n.activeAnim = null;
    n.waveCooldown = 0;
    n.wavePlayed = false;
    n.waveElapsed = 0;
    n.waveDuration = actions.wave ? Math.max(0.8, actions.wave.getClip().duration || 1.6) : 1.6;
    mixer.addEventListener('finished', (ev) => {
      if (actions.wave && ev.action === actions.wave && n.activeAnim === 'wave') {
        n.wavePlayed = true;
        n.waveCooldown = 14.0;
        transitionNpcAnim(n, 'idle', 0.3);
      }
    });
    n.object.userData.npcAnimations = Object.keys(actions);
    if (actions.idle) {
      actions.idle.play();
      mixer.update(0.01);
      n.activeAnim = 'idle';
      n.object.userData.npcActiveAnim = 'idle';
    }
    groundSkinned(THREE, model);
  }

  function transitionNpcAnim(n, name, fade = 0.25) {
    if (!n.mixer || !n.actions) return;
    const next = n.actions[name] || n.actions.idle;
    if (!next) return;
    const key = n.actions[name] ? name : 'idle';
    if (n.activeAnim === key && next.isRunning()) return;
    const prev = n.activeAnim ? n.actions[n.activeAnim] : null;
    next.reset();
    next.enabled = true;
    next.setEffectiveWeight(1);
    next.play();
    if (prev && prev !== next) next.crossFadeFrom(prev, fade, false);
    if (key === 'wave') n.waveElapsed = 0;
    n.activeAnim = key;
    if (n.object) n.object.userData.npcActiveAnim = key;
    n.animLog = n.animLog || [];
    if (n.animLog[n.animLog.length - 1] !== key) n.animLog.push(key);
  }

  function dialogueIsOpen() {
    const doc = ctx.document || (typeof document !== 'undefined' ? document : null);
    const box = doc?.getElementById?.('f10Dlg');
    return !!(box && box.classList.contains('talking'));
  }

  function updateNpcAnimation(n, dt, d) {
    if (!n.mixer || !n.actions) return;
    if (n.waveCooldown > 0) n.waveCooldown = Math.max(0, n.waveCooldown - dt);
    if (d > 8.5) n.wavePlayed = false;
    const talking = dialogueIsOpen() && talkingNpcId === n.id;
    if (talking) {
      n.wavePlayed = true;
      n.waveCooldown = Math.max(n.waveCooldown || 0, 6.0);
      transitionNpcAnim(n, 'talk', 0.24);
    } else if (n.moving) {
      transitionNpcAnim(n, 'walk', 0.24);
    } else if (n.activeAnim === 'wave') {
      n.waveElapsed = (n.waveElapsed || 0) + dt;
      if (n.waveElapsed >= (n.waveDuration || 1.6)) {
        n.wavePlayed = true;
        n.waveCooldown = 14.0;
        transitionNpcAnim(n, 'idle', 0.3);
      }
    } else if (d < 5.6 && !n.wavePlayed && (n.waveCooldown || 0) <= 0 && n.actions.wave) {
      transitionNpcAnim(n, 'wave', 0.26);
    } else {
      transitionNpcAnim(n, 'idle', 0.28);
    }
    n.mixer.update(dt);
  }
  const npcsReady = Promise.allSettled(npcLoads);

  const flags = () => (quests?.getFlags ? quests.getFlags() : {});
  const qstate = (id) => (quests?.getQuest ? quests.getQuest(id) : null);

  function line(key, params) { return t(key, params); }

  /** Build quest-aware dialogue for an NPC. Returns { npcId, name, role, text, lines, choices, rumor }. */
  function buildDialogue(id) {
    const n = npcs.get(id);
    if (!n) return null;
    const f = flags();
    const lines = [];
    const choices = [];
    const name = t(n.def.nameKey);
    const add = (k, p) => lines.push(line(k, p));
    const choice = (id, labelKey, action, extra = {}) => choices.push({ id, label: typeof labelKey === 'string' && labelKey.includes('.') ? t(labelKey) : labelKey, action, ...extra });

    const main = qstate('main');
    const disciple = qstate('disciple');
    const blade = qstate('blade');
    const tea = qstate('tea');
    const child = qstate('child');

    switch (id) {
      case 'soichiro': {
        if (f.flag_f010_disciple_reconciled) add('npc.soichiro.reconciled');
        else if (f.flag_f010_disciple_departed) add('npc.soichiro.departed');
        else add('npc.soichiro.greet');
        add('npc.soichiro.swordLore'); // fair foreshadowing of the boss Insight mechanic
        if (f.flag_f010_sword_grave_known) add('npc.soichiro.riceKnown');
        if (f.flag_f010_boss_ichimonji_defeated) add(f.flag_f010_main_forced_breakthrough ? 'npc.soichiro.afterBossForced' : 'npc.soichiro.afterBossDisciplined');
        if (main && main.status === 'available') choice('main.start', 'ui.accept', () => quests.startQuest('main', { via: 'soichiro' }));
        if (disciple && disciple.status !== 'completed') discipleChoices(disciple, 'soichiro', choice);
        break;
      }
      case 'ochiyo': {
        add('npc.ochiyo.greet');
        if (f.flag_f010_sword_grave_known) add('npc.ochiyo.riceKnown');
        if (f.flag_f010_teahouse_trust) add('npc.ochiyo.trust');
        if (f.flag_f010_information_buyout) add('npc.ochiyo.buyout');
        if (f.flag_f010_false_bamboo_route_exposed) add('npc.ochiyo.exposed');
        if (f.flag_f010_caravan_seed_to_f011) add('npc.ochiyo.caravan');
        if (child && child.status === 'available') add('npc.ochiyo.childMissing');
        if (blade && blade.status === 'active' && blade.step === 'S1_three_clues' && !blade.data?.clues?.rumor) {
          choice('blade.clue.rumor', 'npc.ochiyo.genzoRumor', () => quests.progress('blade', 'clue', { clue: 'rumor' }));
        }
        if (main && main.status === 'available') choice('main.start', 'ui.accept', () => quests.startQuest('main', { via: 'ochiyo' }));
        if (tea && tea.status !== 'completed') teaChoices(tea, 'ochiyo', choice);
        if (child && child.status === 'available') choice('child.start', 'quest.child.title', () => quests.startQuest('child', { via: 'ochiyo' }));
        break;
      }
      case 'genzo': {
        if (f.flag_f010_bamboo_steel_learned) add('npc.genzo.learned');
        else if (f.flag_f010_blade_pattern_restored) add('npc.genzo.restored');
        else if (f.flag_f010_blade_pattern_sealed) add('npc.genzo.sealed');
        else { add('npc.genzo.greet'); add('npc.genzo.craft'); }
        lines.push(t('npc.genzo.service'));
        if (blade && blade.status !== 'completed') bladeChoices(blade, choice);
        break;
      }
      case 'shin': {
        if (f.flag_f010_information_buyout) add('npc.shin.buyout');
        else if (f.flag_f010_false_bamboo_route_exposed) add('npc.shin.exposed');
        else add('npc.shin.greet');
        if (f.flag_f010_caravan_seed_to_f011) add('npc.shin.caravan');
        lines.push(t('npc.shin.service'));
        if (tea && tea.status !== 'completed') teaChoices(tea, 'shin', choice);
        break;
      }
      case 'aoba': {
        if (f.flag_f010_disciple_reconciled) add('npc.aoba.reconciled');
        else { add('npc.aoba.greet'); add('npc.aoba.teachMarks'); }
        if (f.flag_f010_sword_grave_known && !f.flag_f010_disciple_reconciled) add('npc.aoba.graveKnown');
        if (disciple && disciple.status !== 'completed') discipleChoices(disciple, 'aoba', choice);
        if (f.flag_f010_disciple_reconciled) choice('guide.hire', 'ui.hireGuide', () => { events.emit('guideHired', { npcId: 'aoba' }); return { hired: true }; });
        break;
      }
      case 'xiaoman': {
        if (n.lost) { add('npc.xiaoman.lost'); add('npc.xiaoman.teach'); }
        else if (f.flag_f010_shoot_grove_protected) add('npc.xiaoman.protected');
        else if (f.flag_f010_bamboo_navigation_learned) add('npc.xiaoman.quiz');
        else if (f.flag_f010_child_rescued) add('npc.xiaoman.rescued');
        else add('npc.xiaoman.greet');
        if (child && child.status !== 'completed' && child.status !== 'available') childChoices(child, choice);
        break;
      }
      default: break;
    }

    choice('leave', 'ui.leave', () => null);
    const rumorKey = n.def.rumors?.[n.talked % Math.max(1, n.def.rumors.length)];
    return {
      npcId: id,
      name,
      role: t(n.def.roleKey),
      title: name + '（' + t(n.def.roleKey) + '）',
      lines,
      text: lines.join('\n'),
      choices,
      rumor: rumorKey ? t(rumorKey) : null,
      prompt: t('ui.talk', { name }),
    };
  }

  function discipleChoices(q, who, choice) {
    if (q.status === 'available') {
      choice('disciple.start', 'quest.disciple.title', () => quests.startQuest('disciple', { via: who }));
      return;
    }
    if (q.status !== 'active') return;
    const d = q.data || {};
    if (who === 'soichiro' && !d.masterStory) choice('disciple.master', 'quest.disciple.s1', () => quests.progress('disciple', 'masterStory'));
    if (who === 'aoba' && !d.discipleStory) choice('disciple.aoba', 'quest.disciple.s2', () => quests.progress('disciple', 'discipleStory'));
    if (d.masterStory && d.discipleStory && !q.branch) {
      choice('disciple.A', 'quest.disciple.choiceA', () => quests.chooseBranch('disciple', 'A'));
      choice('disciple.B', 'quest.disciple.choiceB', () => quests.chooseBranch('disciple', 'B'));
      choice('disciple.C', 'quest.disciple.choiceC', () => quests.chooseBranch('disciple', 'C'));
    }
    if (q.branch === 'A' && who === 'aoba') choice('disciple.meet', 'quest.disciple.s3a', () => quests.progress('disciple', 'meet'));
    if (q.branch === 'B' && who === 'soichiro') choice('disciple.sword', 'quest.disciple.s3b', () => quests.progress('disciple', 'deliverSword'));
  }

  function bladeChoices(q, choice) {
    if (q.status === 'available') { choice('blade.start', 'quest.blade.title', () => quests.startQuest('blade', { via: 'genzo' })); return; }
    if (q.status !== 'active') return;
    if (q.step === 'S2_truth' && !q.branch) {
      choice('blade.A', 'quest.blade.choiceA', () => quests.chooseBranch('blade', 'A'));
      choice('blade.B', 'quest.blade.choiceB', () => quests.chooseBranch('blade', 'B'));
      choice('blade.C', 'quest.blade.choiceC', () => quests.chooseBranch('blade', 'C'));
    } else if (q.branch && q.step.startsWith('S3')) {
      choice('blade.finish', 'ui.turnIn', () => quests.progress('blade', 'finishBranch'));
    }
  }

  function teaChoices(q, who, choice) {
    if (q.status === 'available') { choice('tea.start', 'quest.tea.title', () => quests.startQuest('tea', { via: who })); return; }
    if (q.status !== 'active') return;
    if (q.step === 'S1_exchange_rule' && who === 'ochiyo') choice('tea.share', 'quest.tea.choiceShare', () => quests.progress('tea', 'exchange'));
    if (q.step === 'S1_exchange_rule' && who === 'shin') { /* Shin interjects; exchange happens with Ochiyo */ }
    if (q.step === 'S2_trace_false_route' && q.data?.verified && !q.branch) {
      choice('tea.A', 'quest.tea.choiceA', () => quests.chooseBranch('tea', 'A'));
      choice('tea.B', 'quest.tea.choiceB', () => quests.chooseBranch('tea', 'B'));
      choice('tea.C', 'quest.tea.choiceC', () => quests.chooseBranch('tea', 'C'));
    } else if (q.branch && q.step.startsWith('S3')) {
      choice('tea.finish', 'ui.turnIn', () => quests.progress('tea', 'finishBranch'));
    }
  }

  function childChoices(q, choice) {
    if (q.status !== 'active') return;
    if (q.step === 'S2_found_child' && !q.branch) {
      choice('child.A', 'quest.child.choiceA', () => quests.chooseBranch('child', 'A'));
      choice('child.B', 'quest.child.choiceB', () => quests.chooseBranch('child', 'B'));
    }
  }

  function schedulePosition(n, hour) {
    const s = n.def.schedule;
    if (!s || !Number.isFinite(hour)) return null;
    let cur = s[0];
    for (const e of s) { if (hour >= e[0]) cur = e; }
    return { x: cur[1], z: cur[2], activity: cur[3] };
  }

  function refreshPlacements() {
    const f = flags();
    const child = qstate('child');
    const aoba = npcs.get('aoba');
    if (f.flag_f010_disciple_departed) aoba.visible = false;
    else {
      aoba.visible = true;
      if (f.flag_f010_disciple_reconciled) { aoba.home = { ...aoba.def.guidePost }; }
    }
    const xm = npcs.get('xiaoman');
    const lost = child && child.status === 'active' && ['S1_tracking', 'S2_found_child', 'S3A_carry_back', 'S3B_wait_fog'].includes(child.step) && !child.data?.returned;
    xm.lost = !!lost;
    if (lost) xm.home = { ...xm.def.lostPosition };
    else xm.home = { ...xm.def.position };
    if (lost && child.branch === 'A' && child.step === 'S3A_carry_back') xm.visible = false; // carried on the player's back
    else xm.visible = true;
  }

  function applyPositions(hour, dt) {
    for (const n of npcs.values()) {
      let target = n.home;
      const sched = schedulePosition(n, hour);
      const useSchedule = sched && n.home === n.def.position || (sched && n.id !== 'aoba' && n.id !== 'xiaoman');
      if (useSchedule && !(n.id === 'xiaoman' && n.lost)) target = sched;
      if (n.id === 'aoba' && flags().flag_f010_disciple_reconciled) target = n.home;
      const k = dt ? Math.min(1, dt * 0.8) : 1;
      n.position.x += (target.x - n.position.x) * k;
      n.position.z += (target.z - n.position.z) * k;
      if (n.object) {
        n.object.position.x = n.position.x;
        n.object.position.z = n.position.z;
        n.object.rotation.y = Math.atan2(-n.position.x, 8);
        const cam = ctx.camera;
        const distCam = cam ? Math.hypot(n.position.x - cam.position.x, n.position.z - cam.position.z) : 0;
        const phone = !!(ctx.isPhone || ctx.quality === 'phone');
        const hideFar = phone ? distCam > 16 : distCam > 46;
        n.object.visible = n.visible && !hideFar;
        if (n.model && n.animated) {
          n.model.visible = true;
          const fallback = n.object.getObjectByName('npc-' + n.id + '-fallback');
          if (fallback) fallback.visible = false;
        } else if (n.model) {
          const close = distCam <= (phone ? 14 : 16);
          n.model.visible = close;
          const fallback = n.object.getObjectByName('npc-' + n.id + '-fallback');
          if (fallback) fallback.visible = !close;
        }
      }
    }
  }

  function findNearest(pos, range = NPC_INTERACT_RANGE) {
    let best = null, bd = range;
    for (const n of npcs.values()) {
      if (!n.visible) continue;
      const d = dist2(pos, n.position);
      if (d <= bd) { bd = d; best = n; }
    }
    return best ? { npc: best, distance: bd } : null;
  }

  function interact(id, opts = {}) {
    const n = npcs.get(getNpcDef(id)?.id);
    if (!n || !n.visible) return null;
    n.talked++;
    talkingNpcId = n.id;
    quests?.onTalk?.(n.id);
    const dlg = buildDialogue(n.id);
    events.emit('dialogue', dlg);
    if (opts.present !== false) {
      try { ctx.hud?.dialog?.(dlg); ctx.onDialogue?.(dlg); } catch (err) { console.error('[floor10 npc] dialog failed', err); }
    }
    return dlg;
  }

  function interactWithNearestNpc(pos, opts = {}) {
    const p = pos && Number.isFinite(pos.x ?? pos.px) ? { x: pos.x ?? pos.px, z: pos.z ?? pos.pz } : playerPos(ctx, null);
    const hit = findNearest(p, opts.range ?? NPC_INTERACT_RANGE);
    if (!hit) return null;
    return interact(hit.npc.id, opts);
  }

  /** Run a dialogue choice by id (core calls this when the player picks a button). */
  function choose(dialogue, choiceId) {
    const c = dialogue?.choices?.find(ch => ch.id === choiceId);
    if (!c) return null;
    let result = null;
    try { result = c.action?.(); } catch (e) { console.warn('[floor10 npc] choice failed', e); }
    refreshPlacements();
    return { choice: c.id, result, next: dialogue.npcId ? buildDialogue(dialogue.npcId) : null };
  }

  let markerT = 0;
  function update(dt, state = {}) {
    dt = Number.isFinite(dt) ? dt : 0;
    refreshPlacements();
    const hour = Number.isFinite(state.hour) ? state.hour : deps.env?.state?.hour;
    applyPositions(hour, dt);
    markerT += dt;
    const p = playerPos(ctx, state);
    for (const n of npcs.values()) {
      if (!n.object) continue;
      if (n.marker) {
        n.marker.rotation.y += dt * 1.5;
        n.marker.position.y = (n.def.child ? 1.5 : 2.3) + Math.sin(markerT * 2 + n.position.x) * 0.08;
        const q = quests?.markerForNpc?.(n.id);
        n.marker.visible = !!q;
        if (q && n.marker.material?.color) n.marker.material.color.setHex(q === 'complete' ? 0x7dffb0 : q === 'turnin' ? 0xffe27a : 0xffd45a);
      }
      // face the player when close (Gold rule 7: NPCs turn toward the player)
      const d = dist2(p, n.position);
      if (d < 6 && n.visible) {
        const want = Math.atan2(p.x - n.position.x, p.z - n.position.z);
        const cur = n.object.rotation.y;
        const diff = Math.atan2(Math.sin(want - cur), Math.cos(want - cur));
        n.object.rotation.y = cur + diff * Math.min(1, dt * 4);
      }
      // breathing idle (procedural fallback only; animated NPCs use their skeletal Idle clip)
      if (!n.animated && n.object.children[0]) n.object.children[0].scale.y = 1 + Math.sin(markerT * 1.6 + n.position.z) * 0.012;
      if (n.mixer) {
        if (!dialogueIsOpen()) talkingNpcId = talkingNpcId === n.id ? null : talkingNpcId;
        const prev = n.lastPos;
        n.moving = !!(prev && Math.hypot(n.position.x - prev.x, n.position.z - prev.z) > 0.002);
        n.lastPos = { x: n.position.x, z: n.position.z };
        updateNpcAnimation(n, dt, d);
      }
    }
  }

  const offLocale = onLocaleChange(() => { for (const n of npcs.values()) n.label = t(n.def.nameKey); });

  return {
    defs: NPC_DEFS,
    root,
    events,
    on: events.on,
    attachQuests(q) { quests = q; refreshPlacements(); },
    getNpcById(id) {
      const def = getNpcDef(id);
      const n = def ? npcs.get(def.id) : null;
      return n ? { id: n.id, def: n.def, position: { ...n.position }, visible: n.visible, object: n.object, name: t(n.def.nameKey), role: t(n.def.roleKey) } : null;
    },
    list() { return [...npcs.values()].map(n => ({ id: n.id, position: { ...n.position }, visible: n.visible, name: t(n.def.nameKey) })); },
    findNearest: (pos, range) => { const h = findNearest(pos, range); return h ? { id: h.npc.id, distance: h.distance, prompt: t('ui.talk', { name: t(h.npc.def.nameKey) }) } : null; },
    getDialogue: buildDialogue,
    interact,
    interactWithNearestNpc,
    choose,
    refreshPlacements,
    ready: npcsReady,
    update,
    snapshot() { return [...npcs.values()].map(n => ({ id: n.id, x: +n.position.x.toFixed(2), z: +n.position.z.toFixed(2), visible: n.visible })); },
    animationSnapshot() {
      return [...npcs.values()].map(n => ({ id: n.id, animated: !!n.animated, model: n.model?.userData?.animatedNpc || null, active: n.activeAnim || null, log: n.animLog ? [...n.animLog] : [], waveCooldown: +(n.waveCooldown || 0).toFixed(2), modelY: n.model ? +n.model.position.y.toFixed(3) : null }));
    },
    dispose() {
      offLocale();
      events.clear();
      if (root) disposeObject(root);
    },
  };
}

export function getNpcById(id) { return getNpcDef(id); }
