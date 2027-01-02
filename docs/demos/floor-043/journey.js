// 坐上礦車的九十秒：把按鍵交給 rail-plan.js 的規則，再把每件事變成畫面、聲音和提示。
import { CREST, DOCK, LENGTH, boarding, createRun, landing, railAt, ride, stands } from './rail-plan.js';

const { min, max, round, PI } = Math;
const clamp = (v) => min(1, max(0, v));
// 洛安在車尾喊的話。
export const shouts = {
  hoist: [['坐穩，絞盤掛上了！車上只裝土境配重，一塊鐵都沒載。滿車只聽得見重，空車才聽得見哪裡要命。', 'Hold tight, the winch has us! Nothing but earth ballast aboard, not one ingot. A full cart only tells you it’s heavy. An empty one tells you where it’ll kill you.'], 6.4],
  crest: [['到頂了，鬆鉤！燈往哪邊亮，鉤爪就往哪邊甩。', 'That’s the top, hook’s off! Whichever way the lamp points, throw the claw that way.'], 4.2],
  bend: [['跳釘彎！釘子會自己從枕木裡蹦出來，拿劍擋！', 'Jumping-Nail Bend! The spikes leap right out of the sleepers. Block them!'], 4],
  pink: [['底下那片粉的叫粉花抄近道，掉下去是真的會抄到。別往下看！', 'That pink down there is the Pink Shortcut. Fall and you really will take it. Don’t look down!'], 4.6],
  snore: [['聽見沒？老龍打呼坡。牠每六秒喘一次，咱們就挑牠吸氣的時候撞進去！', 'Hear that? Old Dragon’s Snore. One breath every six seconds. We hit it while it’s breathing in!'], 4.8],
  final: [['最後一段，全是下坡！聽我喊就跳——', 'Last stretch, all downhill! Jump when I shout—'], 3.4],
  leap: [['跳！', 'Jump!'], 1.4],
  bounce: [['勁道差了一口氣！沒事，車拉回坡頂，再來一次。', 'Just short on punch! No harm done. We haul it back to the crest and go again.'], 4.6],
};
const rowan = ['洛安', 'Rowan'];
const chevron = '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M17 8 33 24 17 40"/><path d="M6 13 17 24 6 35" opacity=".5"/></svg>',
  crossed = '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M24 5 40 11v12c0 10-8 17-16 20C16 40 8 33 8 23V11Z"/></svg>';

// host：en、pad、done(smashed)、quiet()。
export function createJourney({ trek, clash, gauge, host }) {
  const { foes, duel, feel, rumble } = clash,
    rail = foes.rail,
    say = (pair) => pair[+host.en],
    root = Object.assign(document.createElement('section'), { id: 'ride' }),
    shade = Object.assign(document.createElement('div'), { id: 'dip' });
  root.innerHTML = `<div class="way"><i></i><b></b><span></span></div>
    <div class="cue" data-kind="hook"><svg class="ring" viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="52"/><circle class="run" cx="60" cy="60" r="52" pathLength="100"/></svg><em></em><kbd></kbd><small></small></div>
    <div class="force"><p><span></span><b></b></p><div><i></i><u></u></div></div>
    <div class="grips"><button type="button" data-act="-1">${chevron}</button><button type="button" data-act="0">${crossed}</button><button type="button" data-act="1">${chevron}</button></div>`;
  root.setAttribute('role', 'status');
  gauge.root.append(shade, root);
  const q = (s) => root.querySelector(s),
    cue = q('.cue');
  let run = null,
    mode = 'off',
    t = 0,
    hook = 0,
    guard = false,
    from = null,
    shown = null,
    left = 0,
    knock = 0,
    swayed = 0;
  for (const b of root.querySelectorAll('button')) {
    const k = +b.dataset.act;
    b.onpointerdown = (e) => (e.preventDefault(), b.setPointerCapture(e.pointerId), k ? (hook = k) : (guard = true));
    b.onpointerup = b.onpointercancel = () => k || (guard = false);
  }
  const wait = (ms) => new Promise((next) => setTimeout(next, ms));
  async function dip(fn) {
    shade.classList.add('on');
    await wait(260);
    fn();
    await wait(160);
    shade.classList.remove('on');
  }
  const flash = (kind) => {
    cue.dataset.result = kind;
    left = 0.42;
  };
  const chest = () => rail.berth('hero').add({ x: 0, y: 1.15, z: 0 });
  function hail(key) {
    const [text, sec] = shouts[key];
    gauge.voice(rowan, text, sec);
  }
  const react = {
    call: ({ key }) => hail(key),
    ready({ e }) {
      rail.ready(e);
      clash.ring('tell', { pitch: e.kind === 'switch' ? 1.5 : 1.1, gain: 0.7 });
      if (e.kind === 'spike') clash.ring('shatter', { pitch: 2, gain: 0.3 });
    },
    thrown({ e }) {
      rail.thrown(e, true);
      trek.avatar.playAction(e.side > 0 ? 'Slash2' : 'Slash1', { loop: false, duration: 0.4, fadeIn: 0.04 });
      clash.ring('parry', { pitch: 0.8 });
      feel.emit('hit');
      flash('good');
    },
    fault({ e }) {
      rail.thrown(e, false);
      clash.ring('broken', { pitch: 0.9 });
      clash.ring('thud', { gain: 1.2 });
      feel.emit('slam');
      knock = 1;
      flash('bad');
    },
    swat({ e }) {
      rail.nailed(e, 'swat');
      trek.avatar.playAction('ParryDeflect', { loop: false, duration: 0.36, fadeIn: 0.02 });
      clash.ring('parry', { pitch: 1.2 });
      feel.emit('heavy');
      gauge.word('parry');
      flash('good');
    },
    ward({ e, dmg }) {
      rail.nailed(e, 'ward');
      clash.ring('guard');
      feel.emit('guard');
      if (dmg) duel.jolt(dmg);
      flash('good');
    },
    stuck({ e, dmg }) {
      rail.nailed(e, 'stuck');
      trek.avatar.playAction('HitStagger', { loop: false, duration: 0.46, fadeIn: 0.03 });
      duel.jolt(dmg);
      knock = 0.7;
      flash('bad');
    },
    leap() {
      hail('leap');
      // 他往另一側跳，落地以後在台地邊上等。
      trek.folk.seat('rowan', null);
      trek.folk.station('rowan', stands.terrace, true);
      mode = 'leap';
      t = 0;
      from = { ...trek.at };
      trek.avatar.playAction('DodgeForward', { loop: false, duration: 0.8, fadeIn: 0.05 });
      clash.ring('dodge', { pitch: 0.8 });
      root.classList.add('gone');
    },
    smash() {
      rail.smash();
      mode = 'after';
      t = 0;
      clash.ring('bell', { pitch: 0.3, gain: 2 });
      clash.ring('crack', { pitch: 0.6, gain: 1.6 });
      clash.ring('thud', { pitch: 0.6, gain: 1.8 });
      setTimeout(() => clash.ring('thud', { pitch: 0.7, gain: 1.6 }), 800);
      feel.emit('last');
      feel.emit('slam');
      host.done(true);
    },
    bounce() {
      rail.bounce();
      clash.ring('bell', { pitch: 0.45, gain: 1.4 });
      clash.ring('thud', { gain: 1.4 });
      feel.emit('slam');
      mode = 'wait';
      hail('bounce');
      setTimeout(() => mode === 'wait' && dip(() => mode === 'wait' && start(true)), 1500);
    },
  };
  function start(again) {
    run = createRun({ again });
    rail.park();
    rail.place(run.s, run.v);
    foes.rail.aboard(true);
    trek.folk.seat('rowan', brake);
    mode = 'ride';
    hook = 0;
    guard = false;
    left = knock = swayed = 0;
    shown = null;
    root.classList.remove('gone');
    root.classList.add('on');
    gauge.root.classList.add('riding');
    wording();
    trek.carry(carried);
  }
  // 洛安在車尾的位置。
  function brake() {
    const p = rail.berth('rowan'),
      { pitch, roll } = rail.lean;
    return { x: p.x, y: p.y, z: p.z, yaw: railAt(run?.s ?? DOCK).yaw, pitch, roll, speed: run?.v ?? 0 };
  }
  function wording() {
    q('.force span').textContent = say(['衝勁', 'MOMENTUM']);
    for (const [k, name] of [['-1', ['往左撥', 'Throw left']], ['0', ['格擋', 'Guard']], ['1', ['往右撥', 'Throw right']]]) q(`[data-act="${k}"]`).ariaLabel = say(name);
  }
  // 人現在在哪裡。trek.js 每一幀來問。
  function carried(dt) {
    t += dt;
    const p = rail.berth('hero');
    if (mode === 'leap' || mode === 'after' || mode === 'wait') {
      const k = clamp(t / 0.72),
        far = mode === 'leap' ? k : 1,
        g = trek.ground.heightAt(landing) ?? p.y;
      return { x: from.x + (landing.x - from.x) * far, z: from.z + (landing.z - from.z) * far, y: from.y + (g - from.y) * far, up: mode === 'leap' ? 1.5 * 4 * k * (1 - k) : 0, facing: landing.yaw, calm: true };
    }
    const o = railAt(run.s);
    return { x: p.x, y: p.y, z: p.z, up: 0, facing: o.yaw, speed: run.v, pitch: o.pitch, jolt: knock };
  }
  function draw(dt) {
    left -= dt;
    knock = max(0, knock - dt * 2.4);
    const e = run.left.find((o) => o.state === 'live');
    if (left <= 0) {
      cue.dataset.result = '';
      if (e !== shown) {
        shown = e;
        if (e) {
          cue.dataset.kind = e.kind;
          cue.dataset.side = e.side;
          q('.cue em').innerHTML = e.kind === 'switch' ? chevron : crossed;
          q('.cue kbd').textContent = host.pad ? '' : e.kind === 'switch' ? (e.side < 0 ? 'A' : 'D') : say(['右鍵', 'C']);
          q('.cue small').textContent = e.kind === 'switch' ? say(e.side < 0 ? ['往左撥', 'Left'] : ['往右撥', 'Right']) : say(['格擋', 'Guard']);
        }
      }
    }
    cue.classList.toggle('on', !!shown && (shown === e || left > 0));
    if (e && shown === e) {
      const eta = max(0, run.eta(e)),
        open = e.kind === 'switch' ? eta <= ride.hook : eta <= ride.just + 0.1;
      q('.cue .run').style.strokeDashoffset = 100 * clamp(eta / ride.ready[e.kind]);
      cue.classList.toggle('now', open);
    }
    q('.force i').style.scale = `${run.force.toFixed(3)} 1`;
    q('.force b').textContent = round(run.v * 3.6) + ' km/h';
    q('.force').dataset.tone = run.force >= ride.need ? (run.force > 0.8 ? 'high' : 'fine') : 'low';
    q('.way i').style.scale = `${clamp((run.s - DOCK) / (LENGTH - DOCK)).toFixed(4)} 1`;
    q('.way b').textContent = round(LENGTH - run.s) + ' m';
    q('.way span').textContent = say(run.s < CREST ? ['絞盤爬坡', 'Winch lift'] : ['巨閘', 'To the gate']);
  }
  clash.ride = () => (run && mode !== 'off' ? { riding: ['ride', 'leap'].includes(mode), run, target: mode === 'ride' ? chest() : null } : undefined);
  const api = {
    get on() {
      return mode !== 'off';
    },
    get run() {
      return run;
    },
    // 上車。閘門已經開了就只當接駁車，直接送到台地。
    async board() {
      if (mode !== 'off') return false;
      if (!rail.here) return false;
      if (rail.open) {
        mode = 'ferry';
        const up = !rail.up;
        await dip(() => {
          trek.to(up ? landing : { x: boarding.x + 1.6, z: boarding.z + 1 }, up ? landing.yaw + PI : PI);
          rail.fetch(up);
        });
        mode = 'off';
        return true;
      }
      mode = 'boarding';
      duel.rail.riding = true;
      await dip(() => start(false));
      return true;
    },
    // 按鍵。傳回有沒有用掉。
    press(k, down = true) {
      if (mode !== 'ride') return mode !== 'off';
      if (down && (k === 'a' || k === 'arrowleft')) hook = -1;
      else if (down && (k === 'd' || k === 'arrowright')) hook = 1;
      else if (['c', ' ', 'guard'].includes(k)) guard = down;
      else return false;
      return true;
    },
    // 每幀呼叫，在 trek.advance 之前。
    update(dt) {
      if (mode === 'off' || mode === 'boarding' || mode === 'ferry') return;
      if (mode === 'after') {
        if (t > 0.9) api.quit(true);
        return;
      }
      if (mode === 'wait') return;
      const was = guard;
      for (const e of run.step(dt, { hook, guard: guard && mode === 'ride' })) react[e.type]?.(e);
      hook = 0;
      if (mode === 'ride') {
        if (guard && !swayed) trek.avatar.playAction('Parry', { loop: true, fadeIn: 0.05 });
        if (!guard && swayed) trek.avatar.setForm('combat', { animate: false });
        swayed = was;
      }
      if (run.done && mode === 'after') return;
      rail.place(min(run.s, LENGTH - 1.6), run.v);
      rumble.rail(run.v, run.s);
      draw(dt);
    },
    // 結束。landed 是正常下車，否則人回到碼頭。
    quit(landed = false) {
      if (mode === 'off') return;
      mode = 'off';
      run = null;
      rumble.rail(0);
      duel.rail.riding = false;
      rail.aboard(false);
      root.classList.remove('on', 'gone');
      gauge.root.classList.remove('riding');
      trek.carry(null);
      trek.folk.seat('rowan', null);
      if (landed) duel.breach();
      else if (!rail.open) rail.park();
    },
  };
  return api;
}
