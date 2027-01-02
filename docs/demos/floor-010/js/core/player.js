// 第 10 層主角控制器：載入合規共用 hero_kirito（46 骨，身高 1.74 m，對齊 VISUAL_BENCHMARK_SPEC.md）
// 主角補光／輪廓光由 js/visuals/pbr-materials.js 透過 bindHero(group) 統一管理，避免重複補光。
import * as THREE from 'three';
import { loadKiritoAvatar } from '../../../../shared/avatar/kirito-rig.js';
import { downscaleObjectMaps } from '../content/char-budget.js';

export function createPlayer(scene, world, { isPhone = false, onAvatarReady } = {}) {
  const group = new THREE.Group();
  group.name = 'floor010-player';
  group.rotation.order = 'YXZ';
  scene.add(group);

  // 載入前低面數佔位身影（桐人 GLB 就緒後自動隱藏）
  const fallbackMesh = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.28, 1.12, 4, 8),
    new THREE.MeshStandardMaterial({ color: 0x263142, emissive: 0x2b5588, emissiveIntensity: 0.35, roughness: 0.6 }),
  );
  fallbackMesh.position.y = 0.87;
  fallbackMesh.castShadow = true;
  fallbackMesh.name = 'player-placeholder';
  fallbackMesh.visible = false;
  group.add(fallbackMesh);

  const state = {
    px: 0,
    pz: 47,
    yaw: Math.PI,
    vx: 0,
    vz: 0,
    php: 100,
    maxHp: 100,
    sp: 100,
    maxSp: 100,
    atkT: 0,
    burstT: 0,
    dodgeT: 0,
    iframeT: 0,
    parryT: 0,
    feintT: 0,
    noise: 0.2,
    running: false,
    time: 0,
    flags: {},
  };

  let avatar = null;

  async function loadAvatar() {
    // 共用 hero_kirito（46 骨綁定骨架）：與第 27 層相同，各裝置皆載入 hero_kirito_low.glb
    //（同剪影、512px 貼圖，避免完整版 2K 貼圖吃掉貼圖記憶體預算），動作由共用 kirito-anims.glb 驅動。
    const playerUrl = new URL('../../../../shared/models/players/hero_kirito_low.glb', import.meta.url).href;
    try {
      const av = await loadKiritoAvatar({
        playerUrl,
        targetHeight: 1.74,
        role: 'player',
        form: 'relaxed',
        weaponPreset: null,
        offhandPreset: null,
        enableFallback: false,
        frustumCulled: false,
      });
      if (!av || !av.group || av.rigMode !== '46-bone') throw new Error('hero_kirito returned empty or unrigged group');
      avatar = av;
      av.group.name = 'hero-kirito-010';
      av.group.traverse((o) => {
        if (!o.isMesh) return;
        o.frustumCulled = false;
        o.castShadow = true;
        o.receiveShadow = true;
      });
      if (isPhone) downscaleObjectMaps(av.group, 512);
      group.add(av.group);
      groundHero();
      fallbackMesh.visible = false;
      document.documentElement.dataset.sharedAvatar010 = 'loaded:hero-kirito-low:1.74m:' + av.rigMode;
      onAvatarReady?.(av.group);
    } catch (err) {
      console.error('[floor-010] hero_kirito load failed:', err);
      document.documentElement.dataset.sharedAvatar010 = 'fallback';
      fallbackMesh.visible = true;
    }
  }

  // 以骨架姿勢後的實際網格邊界把腳底貼齊 Y=0
  function groundHero() {
    if (!avatar?.group) return;
    const box = new THREE.Box3();
    avatar.group.updateWorldMatrix(true, true);
    avatar.group.traverse((o) => {
      if (!o.isSkinnedMesh) return;
      o.skeleton?.update?.();
      o.computeBoundingBox();
      if (o.boundingBox) box.union(o.boundingBox.clone().applyMatrix4(o.matrixWorld));
    });
    if (box.isEmpty() || !Number.isFinite(box.min.y)) return;
    const parentY = group.getWorldPosition(new THREE.Vector3()).y;
    avatar.group.position.y -= (box.min.y - parentY);
    avatar.group.updateWorldMatrix(true, true);
  }

  function syncTransform() {
    const dodgePr = state.dodgeT > 0 ? 1 - state.dodgeT / 0.42 : 0;
    group.position.set(state.px, state.dodgeT > 0 ? Math.sin(dodgePr * Math.PI) * 0.24 : 0, state.pz);
    group.rotation.y = state.yaw;
    if (avatar?.group) avatar.group.rotation.x = state.dodgeT > 0 ? -dodgePr * Math.PI * 2 : 0;
  }

  function handleAction(act) {
    if (act === 'attack' && state.atkT <= 0) state.atkT = 0.65;
    else if (act === 'burst' && state.burstT <= 0) { state.burstT = 6.0; state.atkT = 0.85; }
    else if (act === 'dodge' && state.dodgeT <= 0) { state.dodgeT = 0.42; state.iframeT = 0.30; }
    else if (act === 'parry' && state.parryT <= 0) state.parryT = 0.35;
    else if (act === 'feint' && state.feintT <= 0) state.feintT = 0.45;
  }

  function update(dt, moveVec, paused) {
    if (paused) return;
    state.time += dt;
    state.atkT = Math.max(0, state.atkT - dt);
    state.burstT = Math.max(0, state.burstT - dt);
    state.dodgeT = Math.max(0, state.dodgeT - dt);
    state.iframeT = Math.max(0, state.iframeT - dt);
    state.parryT = Math.max(0, state.parryT - dt);
    state.feintT = Math.max(0, state.feintT - dt);

    let tvx = 0, tvz = 0;
    if (moveVec && moveVec.mag > 0.08) {
      const sprinting = !!(moveVec && moveVec.sprint);
      const sp = state.dodgeT > 0 ? 12.5 : (sprinting ? 7.5 : 4.5);
      const sin = Math.sin(state.yaw), cos = Math.cos(state.yaw);
      tvx = (-moveVec.x * cos - moveVec.z * sin) * sp;
      tvz = (moveVec.x * sin - moveVec.z * cos) * sp;
    }
    const k = 1 - Math.exp(-dt * (tvx || tvz ? 12 : 16));
    state.vx += (tvx - state.vx) * k;
    state.vz += (tvz - state.vz) * k;

    if (Math.abs(state.vx) > 0.01 || Math.abs(state.vz) > 0.01) {
      if (world.collide(state.px + state.vx * dt, state.pz)) state.px += state.vx * dt;
      else state.vx = 0;
      if (world.collide(state.px, state.pz + state.vz * dt)) state.pz += state.vz * dt;
      else state.vz = 0;
    }

    const sprinting = !!(moveVec && moveVec.sprint);
    const moveMag = moveVec && Number.isFinite(moveVec.mag) ? Math.min(1, Math.max(0, moveVec.mag)) : 0;
    // kirito-rig: Walk >= 0.06, Run >= 0.48, Sprint >= 0.96. Keep walk/run below the hunched Sprint clip.
    const poseSpeed = (sprinting ? 0.78 : 0.35) * moveMag;
    const speedNorm = Math.min(1, Math.hypot(state.vx, state.vz) / 7.5);
    state.running = sprinting && moveMag > 0.08;
    state.noise = state.atkT > 0 ? 1.0 : state.running ? 0.85 : speedNorm > 0.08 ? 0.45 : 0.15;

    syncTransform();

    if (avatar?.updatePose) {
      const attackType = state.parryT > 0 ? 'parry' : state.atkT > 0 ? (state.burstT > 5.2 ? 'skill' : 'attack') : 'none';
      const attackProg = state.atkT > 0 ? Math.max(0, Math.min(1, 1 - state.atkT / 0.7)) : 0;
      avatar.updatePose({
        dt,
        speed: poseSpeed,
        walkPhase: state.time * (4 + speedNorm * 5),
        time: state.time,
        combatReady: state.atkT > 0 || world.zoneAt(state.px, state.pz) === 'boss_arena',
        attackType,
        attackProg,
      });
    }
  }

  return {
    group,
    state,
    get avatar() { return avatar; },
    loadAvatar,
    syncTransform,
    handleAction,
    update,
  };
}
