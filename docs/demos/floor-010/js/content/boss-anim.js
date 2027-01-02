/**
 * Floor 10 boss 竹海劍聖・一文字 — skeletal animation driver.
 * Loads the reworked rigged GLB (46-bone shared humanoid skeleton) and crossfades
 * clips according to the boss combat state: stances 上段 / 中段 / 下段, 行禮,
 * 居合拔刀突進, 一文字斬, 袈裟三連, 收刀硬直, walk / run.
 */

const MODEL_URL = './models/boss-floor-010-ichimonji.glb';

/** Load the boss GLB and keep its animation clips (meshopt + WebP). */
export async function loadIchimonjiModel(THREE) {
  const [{ GLTFLoader }, { MeshoptDecoder }] = await Promise.all([
    import('../../vendor/loaders/GLTFLoader.js'),
    import('../../vendor/libs/meshopt_decoder.module.js'),
  ]);
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  const gltf = await loader.loadAsync(MODEL_URL);
  if (!gltf?.scene) throw new Error('empty gltf scene: ' + MODEL_URL);
  return { scene: gltf.scene, animations: gltf.animations || [] };
}

const SKILL_CLIP = {
  ichimonjiSlash: 'SkillHorizontal',
  ougiFlash: 'SkillVertical',
  kesaTriple: 'Slash1',
  zanshinCombo: 'Slash2',
  drawRush: 'IaidoSlash',
  kenpaIai: 'IaidoSlash',
  leafWhirl: 'SkillHorizontal',
  midThrust: 'SkillThrust',
  sandChase: 'Slash3',
  silentStep: 'Slash2',
  lureCounter: 'SkillSlant',
};
const KESA_CYCLE = ['Slash1', 'Slash2', 'Slash3'];

export function createBossAnimator(THREE, model, animations) {
  if (!THREE?.AnimationMixer || !model) return null;
  const mixer = new THREE.AnimationMixer(model);
  const actions = new Map();
  for (const clip of animations) {
    const a = mixer.clipAction(clip);
    actions.set(clip.name, a);
  }
  let current = null;
  let currentName = null;
  let lastX = null, lastZ = null;
  let speed = 0;
  let attackKey = null;
  let attackClip = null;
  let kesaStep = 0;

  function has(name) { return actions.has(name); }

  function fadeTo(name, { loop = true, fade = 0.18, timeScale = 1, restart = false } = {}) {
    if (!has(name)) name = has('CombatIdle') ? 'CombatIdle' : [...actions.keys()][0];
    if (!name) return;
    const next = actions.get(name);
    if (currentName === name && !restart) {
      next.timeScale = timeScale;
      return;
    }
    next.reset();
    next.enabled = true;
    next.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, loop ? Infinity : 1);
    next.clampWhenFinished = !loop;
    next.timeScale = timeScale;
    next.play();
    if (current && current !== next) next.crossFadeFrom(current, fade, false);
    current = next;
    currentName = name;
  }

  function stanceClip(phase) {
    if (phase === 1 && has('SkillCharge')) return 'SkillCharge';
    if (phase === 3 && has('SkillPostStiffness')) return 'SkillPostStiffness';
    return 'CombatIdle';
  }

  /** Pick and play the clip matching the boss state snapshot. */
  function update(dt, b) {
    if (!b) return;
    dt = Number.isFinite(dt) ? Math.max(0, dt) : 0;
    if (lastX !== null && dt > 0) {
      const inst = Math.hypot(b.x - lastX, b.z - lastZ) / dt;
      speed += (inst - speed) * Math.min(1, dt * 8);
    }
    lastX = b.x; lastZ = b.z;

    const st = b.state;
    if (st === 'entrance' || st === 'bow') {
      fadeTo('Bow', { loop: false, fade: 0.25 });
    } else if (st === 'stagger') {
      fadeTo('SkillPostStiffness', { loop: false, fade: 0.15 });
    } else if (st === 'shift') {
      fadeTo('SheatheSword', { loop: false, fade: 0.2 });
    } else if (st === 'telegraph' || st === 'combo' || st === 'lureStrike' || st === 'skillEnd') {
      const key = (b.skillId || '') + ':' + (st === 'combo' ? b.hitIndex : 0);
      if (key !== attackKey) {
        attackKey = key;
        if (b.skillId === 'kesaTriple' || b.skillId === 'zanshinCombo') {
          attackClip = KESA_CYCLE[kesaStep % KESA_CYCLE.length];
          kesaStep++;
        } else {
          attackClip = SKILL_CLIP[b.skillId] || 'Slash1';
        }
        // Fit the strike into the windup: play once, hold the follow-through.
        const clip = actions.get(attackClip)?.getClip?.();
        const windup = Math.max(0.4, b.skillWindup || 0.9);
        const ts = clip && st === 'telegraph' ? Math.min(1.6, Math.max(0.6, clip.duration / (windup + 0.35))) : 1;
        fadeTo(attackClip, { loop: false, fade: 0.12, timeScale: ts, restart: true });
      }
    } else if (speed > 2.2 && has('Run')) {
      attackKey = null;
      fadeTo('Run', { loop: true, fade: 0.15 });
    } else if (speed > 0.25 && has('Walk')) {
      attackKey = null;
      fadeTo('Walk', { loop: true, fade: 0.15 });
    } else {
      attackKey = null;
      const stance = stanceClip(b.phase);
      if (stance === 'SkillCharge' || stance === 'SkillPostStiffness') {
        // Hold a stance pose: play once and clamp on the held frame.
        fadeTo(stance, { loop: false, fade: 0.3, timeScale: 0.55 });
      } else {
        fadeTo(stance, { loop: true, fade: 0.25 });
      }
    }
    mixer.update(dt);
  }

  return {
    mixer,
    update,
    clips: [...actions.keys()],
    current: () => currentName,
  };
}
