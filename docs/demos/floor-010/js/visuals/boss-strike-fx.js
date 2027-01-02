// 第 10 層首領斬擊落點特效：共用 boss-fx（S49）中符合一文字的部分。
// 只用「刀鋒擦出的金屬火花」與「白砂被刀風掀起的砂礫」，不用水浪、水刃、水柱、漩渦、水花、蒸氣與濕痕。
// 模組在一文字開戰時才載入，平常探索不增加貼圖與 Draw Calls。
import * as THREE from 'three';

const SAND = '#d9cfb4';

export function createBossStrikeFx({ scene, camera, isPhone = false, getBoss, events }) {
  let fx = null;
  let loading = null;
  let failed = false;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hero = new THREE.Vector3();

  function ensure() {
    if (fx || loading || failed) return;
    loading = import('../../../../shared/boss-fx/boss-fx.js').then((mod) => {
      fx = mod.createBossFx(THREE, scene, {
        level: isPhone ? 'phone' : 'laptop',
        calm,
        palette: { stone: SAND },
      });
      fx.warm(0, 0, -72);
      loading = null;
    }, (err) => {
      failed = true;
      loading = null;
      console.error('[floor-010] boss-fx load failed', err);
    });
  }

  function strike(info) {
    const boss = getBoss?.();
    const b = boss?.state;
    if (!b) return;
    ensure();
    if (!fx) return;
    const skill = b.skill || {};
    const area = b.area || {};
    const x = Number.isFinite(area.x) ? area.x : b.x;
    const z = Number.isFinite(area.z) ? area.z : b.z;
    const heavy = skill.id === 'ougiFlash' || skill.id === 'ichimonjiSlash' || skill.id === 'lureCounter';
    // 砂礫：刀鋒掃過白砂時掀起
    fx.stones(heavy ? 14 : 8, x, 0.05, z, { tone: 'stone', size: 0.15, up: 2.6, out: 2.2, spread: 0.6, ground: 0, life: 1.4 });
    // 火花：只在刀與刀相接或重斬落地時
    if (info?.parried || heavy) fx.sparks(heavy ? 14 : 8, b.x, 1.1, b.z, { up: 2.4, out: 3.2, life: 0.4 });
    if (skill.shape === 'line' && Number.isFinite(skill.length)) {
      const yaw = Number.isFinite(area.facing) ? area.facing : b.yaw;
      const len = Math.min(skill.length, 10);
      fx.stones(heavy ? 10 : 6, x + Math.sin(yaw) * len * 0.5, 0.05, z + Math.cos(yaw) * len * 0.5,
        { tone: 'stone', size: 0.13, up: 2.2, out: 1.6, spread: Math.max(0.4, (skill.width || 2) * 0.5), ground: 0, life: 1.2 });
    }
  }

  events?.on?.('bossStart', () => ensure());
  events?.on?.('playerHit', (info) => strike(info));
  events?.on?.('playerDodged', (info) => strike(info));
  events?.on?.('parry', () => strike({ parried: true }));

  function update(dt, player) {
    if (!fx) return;
    hero.set(player?.x ?? 0, 0, player?.z ?? 0);
    fx.begin(dt, hero, camera.position);
    fx.end();
  }

  return {
    update,
    get loaded() { return !!fx; },
    debugStrike: (info) => strike(info),
    ensure,
  };
}
