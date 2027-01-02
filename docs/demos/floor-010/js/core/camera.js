// S21 共用跟隨鏡頭（防穿牆）+ 驗收固定機位 setView
// 對齊 /workspace/VISUAL_BENCHMARK_SPEC.md：Kirito 身高 1.74 m、鏡頭距離 5.4 m、eyeHeight 1.58 m
import { createFollowCamera } from '../../../../shared/camera/follow-camera.js';
import { createSeeThrough } from '../../../../shared/camera/see-through.js';
import { createWallView } from '../../../../shared/camera/wall-view.js'; // 背靠牆時保住主角與面前的敵人

export const VIEW_PRESETS = Object.freeze({
  'bamboo-bird':      { player: { x: 0, z: 20, yaw: Math.PI }, camera: { position: [0, 38, 66], target: [0, 2, -8] } },
  'taketori-town':    { player: { x: 0, z: 47, yaw: Math.PI }, camera: { position: [0, 2.48, 54.92], target: [0, 2.6, 43.6] } },
  'torii-approach':   { player: { x: 0, z: 22, yaw: Math.PI }, camera: { position: [0, 2.35, 28.91], target: [0, 2.6, 18.6] } },
  'lantern-street':   { player: { x: 0, z: 36, yaw: Math.PI }, camera: { position: [4.5, 2.6, 44], target: [0, 2.0, 28] } },
  'machiya-window':   { player: { x: -8, z: 36, yaw: Math.PI * 0.7 }, camera: { position: [-2.5, 2.4, 41.5], target: [-14, 2.5, 35] } },
  'dojo':             { player: { x: 14, z: 38, yaw: Math.PI * 1.2 }, camera: { position: [8.5, 2.8, 43.5], target: [18, 2.2, 36] } },
  'teahouse':         { player: { x: -12, z: 38, yaw: Math.PI * 0.8 }, camera: { position: [-7.5, 2.6, 42.5], target: [-15, 2.0, 35] } },
  'bamboo-labyrinth': { player: { x: 0, z: -24, yaw: Math.PI }, camera: { position: [0, 2.35, -17.09], target: [0, 2.6, -27.4] } },
  'boss-arena':       { player: { x: 0, z: -63, yaw: Math.PI }, camera: { position: [0, 2.45, -55.29], target: [0, 2.0, -66.78] } },
  'snow-town':        { player: { x: 0, z: 47, yaw: Math.PI }, camera: { position: [0, 2.48, 54.92], target: [0, 2.6, 43.6] } },
  'structure-top':    { player: { x: 0, z: -10, yaw: Math.PI }, camera: { position: [38, 44, 34], target: [0, 0, -24] } },
});

export function createCameraController(camera, world) {
  const boxes = (world.boxes || []).map((b) => ({ min: [b[0], 0, b[1]], max: [b[2], 7, b[3]] }));
  const capsules = (world.walls || []).map((w) => ({ a: [w[0], 1.6, w[1]], b: [w[2], 1.6, w[3]], radius: 0.45 }));

  const follow = createFollowCamera({
    distance: 5.4,
    height: 1.58,
    minDistance: 0.65,
    wallGap: 0.3,
    probeRadius: 0.22,
    boxes,
    capsules,
  });

  const seeThrough = createSeeThrough();
  const wallView = createWallView();
  const baseFov = camera.fov;
  let wallFov = baseFov;
  let viewLock = null;
  let currentViewName = null;
  let pitch = 0.16;

  function setWallFov(fov) {
    if (Math.abs(wallFov - fov) < 0.01) return;
    wallFov = fov;
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }

  function setPitch(delta) {
    pitch = Math.max(-0.22, Math.min(0.65, pitch + delta));
  }

  function applyView(view, player, onTeleport) {
    const name = typeof view === 'string' ? view : view?.name || view?.id;
    const preset = VIEW_PRESETS[name] || {};
    const p = (typeof view === 'object' && view?.player) || preset.player;
    if (p && player) {
      if (Number.isFinite(p.x)) player.state.px = p.x;
      if (Number.isFinite(p.z)) player.state.pz = p.z;
      if (Number.isFinite(p.yaw)) player.state.yaw = p.yaw;
      player.state.vx = 0;
      player.state.vz = 0;
      player.syncTransform();
      onTeleport?.(player.state.px, player.state.pz);
    }
    const camSpec = (typeof view === 'object' && view?.camera) || preset.camera;
    if (camSpec?.position) {
      const pos = camSpec.position;
      const tgt = camSpec.target || [player?.state?.px || 0, 1.6, player?.state?.pz || 0];
      viewLock = { px: pos[0], py: pos[1], pz: pos[2], tx: tgt[0], ty: tgt[1], tz: tgt[2], name };
      camera.position.set(pos[0], pos[1], pos[2]);
      camera.lookAt(tgt[0], tgt[1], tgt[2]);
      camera.updateMatrixWorld(true);
    } else {
      viewLock = null;
    }
    currentViewName = name || null;
  }

  function releaseView() {
    viewLock = null;
  }

  function update(dt, player) {
    if (viewLock) {
      camera.position.set(viewLock.px, viewLock.py, viewLock.pz);
      camera.lookAt(viewLock.tx, viewLock.ty, viewLock.tz);
      camera.updateMatrixWorld(true);
      wallView.reset();
      setWallFov(baseFov);
      seeThrough.update({ x: player.state.px, y: 1.58, z: player.state.pz }, dt, false);
      return;
    }
    const pos = { x: player.state.px, y: 0, z: player.state.pz };
    // follow-camera: yaw=0 鏡頭在 +z；本層玩家 yaw=PI 朝北(-z)，鏡頭應在玩家後方(+z)，故傳 yaw + PI
    follow.update(pos, player.state.yaw + Math.PI, pitch, dt);
    follow.apply(camera, player.group);
    // 背靠牆的鏡頭：鏡頭被牆推近時，視線最多往下 50 度，不夠的用較寬視角補足
    const back = Math.hypot(camera.position.x - pos.x, camera.position.z - pos.z);
    const high = camera.position.y;
    const half = baseFov * Math.PI / 360;
    const v = wallView.step(dt, {
      back,
      high,
      down: Math.atan2(high - 1.58, Math.max(back, 1e-3)),
      own: Math.max(0, pitch),
      half,
    });
    if (v) {
      const yaw = player.state.yaw + Math.PI;
      camera.rotation.set(-v.down, yaw, 0, 'YXZ');
      setWallFov(v.half * 360 / Math.PI);
    } else {
      setWallFov(baseFov);
    }
    camera.updateMatrixWorld(true);
    seeThrough.update({ x: pos.x, y: 1.58, z: pos.z }, dt, true);
  }

  return {
    follow,
    seeThrough,
    wallView,
    setPitch,
    applyView,
    releaseView,
    update,
    get currentView() { return currentViewName; },
    get locked() { return !!viewLock; },
  };
}
