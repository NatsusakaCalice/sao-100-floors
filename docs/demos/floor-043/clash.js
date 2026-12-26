// 戰鬥的畫面和聲音。規則一格一格算在 duel.js，這裡把每件事變成動作、劍光、頓幀和音效，血條交給 gauge.js。
import { createSharedSfx } from '../../shared/audio/sfx-player.js';
import { browserVibrate, createFeel, hitStop } from '../../shared/feel/feel.js';
import { createSwordTrail } from '../../shared/sword-trail/sword-trail.js';
import { T } from './kit.js';
import { createDuel, wrap } from './duel.js';
import { camp, skillOf } from './duel-plan.js';
import { createFoes, onStage } from './foes.js';
import { zoneOf } from './walk.js';
import { trample } from './field-events.js';
import { contact } from './interaction.js';

const { sin, cos, min, max, hypot, atan2, PI } = Math;
// 各色劍光。普通攻擊只有淡淡一道白，劍技才有顏色。
const looks = {
  plain: { color: '#dfeaf5', inner: 0.62 },
  silver: { color: '#bfe2ff', inner: 0.3 },
  cyan: { color: '#35e3ff', inner: 0.26 },
  blue: { color: '#3d86ff', inner: 0.22 },
  red: { color: '#ff3b34', inner: 0.3 },
};
// 劍技每一擊用的動作。主角的揮砍都在全長四成處掃過正前方，照這個比例對齊判定。
const strokes = {
  slant: ['SkillSlant'],
  rage_spike: ['SkillThrust'],
  horizontal: ['SkillHorizontal'],
  vertical_arc: ['SkillVertical', 'Slash3'],
  horizontal_square: ['SkillHorizontal', 'Slash2', 'SkillHorizontal', 'SkillSlant'],
};
const STROKE = 0.46,
  CONTACT = 0.4;
const sounds = {
  draw: { file: 'combat-slash-steel.ogg', gain: 0.4, pitch: 1.35 },
  swing: { file: 'combat-slash-steel.ogg', gain: 0.5 },
  thrust: { file: 'combat-thrust-rapier.ogg', gain: 0.8 },
  charge: { file: 'combat-skill-charge.ogg', gain: 0.7 },
  hit: { file: 'combat-hit.ogg', gain: 0.75 },
  tell: { file: 'combat-attack-tell.ogg', gain: 0.5 },
  parry: { file: 'combat-parry-clang.ogg', gain: 1 },
  guard: { file: 'combat-impact-blunt.ogg', gain: 0.8 },
  broken: { file: 'combat-guard-break.ogg', gain: 0.9 },
  dodge: { file: 'combat-dodge.ogg', gain: 0.6 },
  shatter: { file: 'sys-polygon-shatter.ogg', gain: 0.9 },
  crystal: { file: 'item-crystal-shatter.ogg', gain: 0.9 },
  pick: { file: 'item-pickup.ogg', gain: 0.6 },
  warn: { file: 'ui-hp-warning.ogg', gain: 0.45 },
  level: { file: 'sys-level-up.ogg', gain: 0.8 },
  denied: { file: 'ui-action-denied.ogg', gain: 0.4 },
  confirm: { file: 'ui-confirm.ogg', gain: 0.5 },
};

// host 由 main.js 提供：level()、quiet()、sound() → { muted, effects }、earn(gain)、stand(at) 任務用。
export function createClash({ scene, camera, sun, trek, admit, rules, gauge, host }) {
  const { avatar } = trek,
    safe = (p) => zoneOf(p) === 'city',
    duel = createDuel({ level: host.level(), rules, camp, safe }),
    foes = createFoes({ scene, sun, ground: trek.ground, admit, calm: host.quiet() }),
    before = new Set(scene.children),
    trail = createSwordTrail({ THREE: T, scene, camera, colors: looks, level: matchMedia('(pointer: coarse)').matches ? 'phone' : 'full' }),
    feel = createFeel({ vibrate: browserVibrate(), reducedMotion: host.quiet() });
  for (const o of scene.children) if (!before.has(o)) onStage(o).name = 'floor43_trail';

  // 起手時劍身泛光，一直亮到收招。
  const glow = onStage(
    new T.Mesh(
      new T.CylinderGeometry(0.032, 0.05, 1, 8, 1, true),
      new T.ShaderMaterial({
        uniforms: { tint: { value: new T.Color() }, power: { value: 0 } },
        vertexShader: 'varying vec3 n,v;void main(){vec4 p=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);v=normalize(-p.xyz);gl_Position=projectionMatrix*p;}',
        fragmentShader: 'uniform vec3 tint;uniform float power;varying vec3 n,v;void main(){float f=pow(abs(dot(n,v)),1.6);gl_FragColor=vec4(mix(tint,vec3(1.),.35*f)*f*power*2.4,1.);}',
        transparent: true,
        depthWrite: false,
        side: T.DoubleSide,
        blending: T.AdditiveBlending,
        toneMapped: false,
      }),
    ),
  );
  glow.visible = false;
  glow.renderOrder = 4;
  scene.add(glow);

  // ---- 聲音 ----
  let context = null;
  const sfx = createSharedSfx({
    map: sounds,
    getContext: () => context,
    isEnabled: () => !host.sound().muted && host.sound().effects > 0,
    getVolume: () => host.sound().effects / 100,
  });
  // 瀏覽器要等玩家按過一次才准出聲。
  function wake() {
    if (context || host.sound().muted) return;
    try {
      context = new AudioContext();
      sfx.preload();
    } catch {
      context = null;
    }
  }
  const ring = (name, o) => sfx.play(name, o);

  // ---- 劍 ----
  const base = new T.Vector3(),
    tip = new T.Vector3(),
    old = new T.Vector3(),
    sweep = new T.Vector3(1, 0, 0),
    up = new T.Vector3(0, 1, 0);
  let look = 'plain',
    // 正在劃的一刀：還要劃多久。
    drawn = 0,
    shine = 0,
    want = 0,
    // 一招裡依序要揮的動作。
    script = [],
    clockIn = 0,
    // 頓幀還剩多久。
    pause = 0,
    beat = 0,
    fallen = 0,
    at = { x: 0, y: 0, z: 0 },
    said = [];
  function swordAt() {
    const s = avatar.getBladeWorldSegment('right', base, tip);
    return s && avatar.getState().rightInHand;
  }
  const here = () => new T.Vector3(at.x, at.y + 1.1, at.z);
  function halt(o) {
    const sec = hitStop(o) / 60;
    pause = max(pause, sec);
    avatar.triggerHitstop(sec);
  }
  // 花海留下打鬥的痕跡：腳印、劍掃過的一道、撞擊的一片。過一陣子會長回來。
  const brush = (hit) => !host.quiet() && contact(host.hitRealm, hit);
  function mow(radius, reach) {
    const a = duel.hero.facing, dx = sin(a), dz = cos(a);
    const x = at.x + dx * reach, z = at.z + dz * reach;
    // 沿刀鋒掃過的短弧取一條弦，碎瓣由近到遠依次離開花莖。
    const span = radius * 0.65;
    brush({ kind: 'slash', radius, x: x - dz * span, z: z + dx * span,
      toX: x + dz * span, toZ: z - dx * span });
  }
  let print = null;
  function tread() {
    if (print && hypot(at.x - print.x, at.z - print.z) < 0.55) return;
    print = { x: at.x, z: at.z };
    if (host.quiet()) return;
    brush({ ...print, kind: 'step', radius: 0.42 });
    for (const q of duel.foes) if (q.state !== 'idle' && q.state !== 'dead') trample({ x: q.x, z: q.z, actor: 'monster', radius: 0.7 });
  }
  const act = (name, o) => avatar.playAction(name, { fadeIn: 0.05, ...o });

  // 每件事對應的畫面和聲音。
  const show = {
    draw() {
      avatar.setForm('combat');
      ring('draw');
    },
    sheathe: () => avatar.setForm('relaxed'),
    slash({ clip, dur }) {
      act(clip, { duration: dur });
      look = 'plain';
      drawn = dur * 0.62;
      ring('swing', { pitch: 0.94 + Math.random() * 0.14 });
    },
    stance({ skill }) {
      const s = skillOf(skill);
      look = s.look;
      want = 1;
      clockIn = 0;
      act('SkillCharge', { duration: 0.4, fadeIn: 0.06 });
      script = s.hits.map((h, i) => ({ t: max(i ? s.hits[i - 1].at : 0.05, h.at - STROKE * CONTACT), clip: strokes[s.id][i] }));
      ring('charge', { pitch: 1.1 });
      gauge.cry(s);
    },
    launch({ dur }) {
      drawn = dur + 0.12;
      feel.punch.add(1.2);
    },
    fizzle() {
      script = [];
      want = drawn = 0;
      avatar.setForm('combat', { animate: false });
      ring('denied');
    },
    cut({ skill, last, index }) {
      mow(skill ? 1.1 : 0.7, 1.4);
      if (!skill) return;
      const s = skillOf(skill);
      if (s.thrust && swordAt()) trail.thrust(base, tip, s.look, true, 1.6);
      ring(s.thrust ? 'thrust' : 'swing', { pitch: 1 + index * 0.06, gain: last ? 1.3 : 1 });
    },
    hit({ id, heavy, skill, last, open, ping }) {
      const q = duel.foes.find((f) => f.id === id),
        point = foes.heart(id),
        out = here().sub(point).setY(0).normalize();
      point.addScaledVector(out, q.plan.body * 0.7);
      trail.mark(point, sweep, heavy, ping ? 'plain' : skill ? look : 'plain', out);
      if (!ping) {
        foes.wound(id, sweep, at, heavy);
        foes.shards.chips(point, out, heavy ? 12 : 6, [[2.6, 0.16, 0.12], [1.9, 0.3, 0.26]], 1.6);
      }
      halt({ heavy, skill: !!skill, last, crit: open && !!skill });
      feel.landed({ heavy: !!skill, crit: open && !!skill, last: last && !!skill });
      ring(ping ? 'guard' : 'hit', { pitch: heavy ? 0.88 : 1.06 + Math.random() * 0.08, gain: heavy ? 1.2 : 0.9 });
      gauge.struck(id);
    },
    recoil: () => act('ParryDeflect', { duration: 0.36 }),
    // 收招硬直：劍垂著，動不了，直到系統放手。
    stiff({ time }) {
      want = 0;
      script.push({ t: clockIn + min(0.22, time * 0.5), clip: 'SkillPostStiffness', dur: time });
      gauge.stiff(time);
    },
    dodge({ way, back }) {
      const side = wrap(way - duel.hero.facing);
      want = drawn = 0;
      script = [];
      act(back ? 'DodgeBackstep' : Math.abs(side) < 0.8 ? 'DodgeForward' : 'DodgeForward', { duration: 0.417 });
      ring('dodge');
    },
    bound: () => (ring('denied'), gauge.nudge('bound')),
    tired: () => (ring('denied'), gauge.nudge('tired')),
    raise: () => act('Parry', { loop: true, fadeIn: 0.05 }),
    // 彈反：兩件兵器撞開的火花、一聲清響，敵人整個被盪開。
    parry({ id }) {
      act('ParryDeflect', { duration: 0.4 });
      const p = foes.heart(id).lerp(here(), 0.55);
      trail.mark(p, new T.Vector3(1, 0.5, 0).normalize(), true, 'silver', here().sub(p).setY(0.3).normalize());
      trail.mark(p, new T.Vector3(-1, 0.6, 0).normalize(), true, 'plain', new T.Vector3(0, 1, 0));
      foes.land(id);
      halt({ heavy: true, base: 7 });
      feel.emit('heavy');
      ring('parry');
      gauge.word('parry');
    },
    guard({ id }) {
      const p = foes.heart(id).lerp(here(), 0.6);
      trail.mark(p, new T.Vector3(1, 0.3, 0).normalize(), false, 'plain', here().sub(p).normalize());
      feel.emit('guard');
      ring('guard');
    },
    crushed() {
      act('HitStagger', { duration: 1.1 });
      ring('broken');
      gauge.word('crushed');
    },
    doom: () => gauge.word('doom'),
    hurt({ from, heavy }) {
      const s = duel.hero.act?.kind;
      if (s === 'hurt') {
        script = [];
        want = drawn = 0;
        act('HitStagger', { duration: 0.46, fadeIn: 0.03 });
      }
      const out = new T.Vector3(from.x - at.x, 0, from.z - at.z).normalize();
      foes.shards.chips(here().addScaledVector(out, 0.3), out, heavy ? 22 : 12, [[2.6, 0.16, 0.12], [1.9, 0.3, 0.26]], 2);
      feel.emit(heavy ? 'slam' : 'hurt');
      halt({ heavy });
      ring('hit', { pitch: 0.78 });
      gauge.pain(wrap(atan2(from.x - at.x, from.z - at.z) - trek.at.yaw), heavy);
    },
    evade: () => gauge.word('evade'),
    death() {
      script = [];
      want = drawn = 0;
      fallen = 0.001;
      act('LowHpKneel', { duration: 1.2 });
      feel.emit('slam');
    },
    potion() {
      act('DrinkPotion', { duration: 0.833 });
      ring('pick');
    },
    // 結晶：喊出「Heal」，晶體碎在手裡，血條一口氣補上。
    crystal() {
      if (!duel.hero.act) act('UseCrystal', { duration: 0.75 });
      foes.shards.chips(here().add({ x: 0, y: 0.4, z: 0 }), up, 46, [[1.6, 0.5, 1.2], [2.4, 1.1, 1.9], [1.1, 0.3, 0.8]], 1.8);
      ring('crystal');
      gauge.word('heal');
    },
    lock: () => ring('confirm', { pitch: 1.3 }),
    alert: () => ring('tell', { pitch: 1.2, gain: 0.6 }),
    wind(e) {
      foes.wind(duel.foes.find((q) => q.id === e.id), e);
      ring('tell', { pitch: e.crush ? 0.8 : 1, gain: e.crush ? 1.3 : 0.8 });
    },
    blow({ id }) {
      const q = duel.foes.find((f) => f.id === id);
      foes.land(id);
      ring(q.kind === 'shears' ? 'swing' : 'thrust', { pitch: 0.8 });
    },
    drop: ({ id }) => foes.drop(id),
    stagger: ({ id, why }) => why === 'broken' && (gauge.word('broken'), ring('broken', { pitch: 1.2 }), foes.land(id)),
    escape: ({ trap }) => (foes.trap(trap), ring('dodge', { pitch: 0.8 })),
    net: ({ trap }) => foes.trap(trap),
    clear: ({ trap }) => foes.clear(trap),
    burst: ({ trap }) => (trap && brush({ kind: 'blast', x: trap.x, z: trap.z, radius: 2.6 }), feel.emit('slam'), ring('shatter', { pitch: 0.7 })),
    defuse: () => ring('shatter', { pitch: 1.2 }),
    snared: () => (ring('broken', { pitch: 1.4 }), gauge.nudge('bound')),
    kill(e) {
      setTimeout(() => ring('shatter'), 200);
      halt({ heavy: true, base: 7 });
      feel.emit('last');
      host.earn({ ...e, name: duel.foes.find((q) => q.id === e.id).plan.name, level: duel.foes.find((q) => q.id === e.id).level });
    },
  };

  // 沿刀刃取樣，算出刀正往哪裡走。
  function trace(dt) {
    const held = swordAt();
    shine += (want - shine) * (1 - Math.exp(-(want ? 14 : 6) * dt));
    glow.visible = !!held && shine > 0.02;
    if (!held) return trail.end();
    if (glow.visible) {
      const l = base.distanceTo(tip);
      glow.position.copy(base).lerp(tip, 0.5);
      glow.quaternion.setFromUnitVectors(up, tip.clone().sub(base).normalize());
      glow.scale.set(1, l * 1.04, 1);
      glow.material.uniforms.tint.value.set(looks[look].color);
      glow.material.uniforms.power.value = shine * (0.85 + 0.15 * sin(performance.now() / 45));
    }
    if (old.distanceToSquared(tip) > 1e-4) sweep.copy(tip).sub(old).normalize();
    old.copy(tip);
    if (drawn > 0) trail.sample(base, tip, look);
    else trail.end();
  }

  let warned = 0,
    zone = null,
    fought = 0;
  const api = {
    duel,
    foes,
    get dead() {
      return duel.hero.dead;
    },
    // 附近有怪物或已經拔劍：滑鼠左鍵是攻擊。
    get hot() {
      return duel.hero.armed || duel.engaged || (!safe(at) && duel.foes.some((q) => q.state !== 'dead' && hypot(q.x - at.x, q.z - at.z) < 18));
    },
    get engaged() {
      return duel.engaged;
    },
    // 鎖定的目標，鏡頭跟著它。
    get focus() {
      const q = duel.hero.lock && duel.foes.find((f) => f.id === duel.hero.lock);
      return q ? { x: q.x, z: q.z } : null;
    },
    wake,
    ring,
    // 玩家的動作。go 是方向鍵指的方向，沒有按時為 null。
    command(name, go = null) {
      wake();
      if (safe(at) && !['potion', 'crystal'].includes(name)) {
        // 城裡是安全區，拔不了劍。
        if (['attack', 'skill', 'burst'].includes(name)) gauge.shield();
        return false;
      }
      if (name === 'skill') return duel.do('skill', go, duel.poseOf(go));
      if (name === 'burst') return duel.do('skill', go, 'horizontal_square');
      if (name === 'guard-off') {
        const on = duel.hero.guard;
        duel.do('guard', false);
        if (on && !duel.hero.act) avatar.setForm('combat', { animate: false });
        return true;
      }
      if (name === 'guard') return duel.do('guard', true);
      return duel.do(name, go);
    },
    // 走一格。回傳規則要主角怎麼動。
    step(dt, position, input) {
      at = { ...position };
      tread();
      const flow = pause > 0 ? 0 : dt;
      pause = max(0, pause - dt);
      const guarded = duel.hero.guard,
        wish = duel.step(flow, position, input);
      if (flow) {
        clockIn += flow;
        drawn = max(0, drawn - flow);
        while (script.length && clockIn >= script[0].t) {
          const s = script.shift();
          act(s.clip, { duration: s.dur ?? STROKE, fadeIn: 0.04 });
        }
      }
      if (guarded && !duel.hero.guard && !duel.hero.act) avatar.setForm('combat', { animate: false });
      for (const e of wish.events) {
        show[e.type]?.(e);
        gauge.on(e);
      }
      // 停格時人也不動。
      if (!flow) Object.assign(wish, { hold: true, push: null });
      return wish;
    },
    // 主角擺好姿勢、鏡頭就位以後呼叫。
    after(dt, lens) {
      trace(dt);
      trail.update(dt, camera);
      const astir = foes.update(pause > 0 ? 0 : dt, duel.foes, at, duel.hero.level, camera),
        v = feel.step(dt, !!lens);
      if (!lens) {
        camera.position.add({ x: v.x, y: v.y, z: v.z });
        camera.rotateZ(v.roll);
        const f = (camera.fov * PI) / 360,
          z = Math.tan(f) / Math.tan(f - (v.fov * PI) / 360);
        if (Math.abs(z - camera.zoom) > 1e-5) {
          camera.zoom = z;
          camera.updateProjectionMatrix();
        }
        camera.updateMatrixWorld();
      }
      // 血量見底時的心跳。
      const { hero } = duel,
        low = !hero.dead && hero.hp < hero.max * 0.2;
      if (low && (warned -= dt) <= 0) {
        warned = 1.6;
        ring('warn');
      } else if (!low) warned = 0;
      if (hero.dead && fallen) {
        fallen += dt;
        if (fallen > 1.25 && beat === 0) {
          beat = 1;
          const body = [];
          avatar.group.traverse((o) => o.isMesh && !o.material.isShadowMaterial && body.push(o));
          foes.shards.burst(body, here(), 240);
          ring('shatter', { pitch: 0.85 });
          trek.vanish(true);
          gauge.fall();
        }
      }
      // 進出安全區。
      const place = safe(at) ? 'safe' : 'field';
      if (zone !== place) {
        if (zone === 'field') duel.supply();
        gauge.zone(place, zoneOf(at), zone === null);
        zone = place;
      }
      const busy = duel.engaged;
      fought = busy ? 0 : fought + dt;
      gauge.frame(dt, { duel, foes, camera, at, quiet: host.quiet(), rest: fought, pose: duel.poseOf(said.go ?? null) });
      return astir || busy || !!hero.act || shine > 0.02 || hero.armed;
    },
    aimed: (go) => (said.go = go),
    // 在城門重新開始。
    revive() {
      duel.revive();
      foes.reset();
      trail.clear();
      fallen = beat = pause = 0;
      zone = null;
      avatar.setForm('relaxed', { animate: false });
      trek.vanish(false);
    },
    level(lv) {
      if (lv === duel.hero.level) return;
      duel.grow(lv);
    },
    // 升級把血補滿。
    raise(lv) {
      duel.grow(lv);
      duel.hero.hp = duel.hero.max;
      ring('level');
      foes.shards.chips(here(), up, 60, [[2.4, 1.7, 0.6], [2.6, 2.2, 1.3]], 2.4);
    },
    begin() {
      print = null;
      foes.show();
      zone = null;
    },
    leave() {
      foes.hide();
      trail.clear();
      glow.visible = false;
      feel.clear();
      camera.zoom = 1;
      camera.updateProjectionMatrix();
      if (duel.hero.dead) api.revive();
      duel.do('guard', false);
    },
    patches: (view) => foes.patches(view),
    dispose() {
      trail.dispose();
      foes.dispose();
      glow.removeFromParent();
    },
  };
  return api;
}
