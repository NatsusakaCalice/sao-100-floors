// 觸控與桌面輸入：接入共用 desktop-input + 鍵盤／滑鼠拖曳視角／手機虛擬搖桿與動作鈕
import { mountDesktop } from '../../../../shared/desktop-input/desktop.mjs';
import { createSettings } from '../../../../shared/desktop-input/settings.mjs';

export function createInputController({ canvas, onLook, onAction, onMoveStart } = {}) {
  const keys = Object.create(null);
  const joy = { x: 0, y: 0 };
  const edges = {
    interactPressed: false,
    attackPressed: false,
    burstPressed: false,
    switchPressed: false,
    feintPressed: false,
    parryPressed: false,
    dodgePressed: false,
  };

  const settings = createSettings();
  const coarse = matchMedia('(pointer:coarse)').matches;

  function trigger(act) {
    if (act === 'interact') edges.interactPressed = true;
    else if (act === 'attack') edges.attackPressed = true;
    else if (act === 'burst') edges.burstPressed = true;
    else if (act === 'switch') edges.switchPressed = true;
    else if (act === 'feint') edges.feintPressed = true;
    else if (act === 'parry') edges.parryPressed = true;
    else if (act === 'dodge') edges.dodgePressed = true;
    onAction?.(act);
  }

  addEventListener('keydown', (e) => {
    if (e.target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return;
    keys[e.code] = true;
    if (/^(KeyW|KeyA|KeyS|KeyD|Arrow)/.test(e.code)) onMoveStart?.();
    if (e.repeat) return;
    if (e.code === 'KeyF') trigger('interact');
    else if (e.code === 'KeyE' || e.code === 'KeyJ') trigger('attack');
    else if (e.code === 'KeyQ') trigger('burst');
    else if (e.code === 'KeyK') trigger('feint');
    else if (e.code === 'KeyG') trigger('parry');
    else if (e.code === 'Space') {
      e.preventDefault();
      trigger('dodge');
    } else if (e.code === 'Tab') {
      e.preventDefault();
      trigger('switch');
    }
  });

  addEventListener('keyup', (e) => { keys[e.code] = false; });
  addEventListener('blur', () => { for (const k in keys) keys[k] = false; joy.x = 0; joy.y = 0; });

  // 滑鼠／單指拖曳轉視角
  let drag = null;
  if (canvas) {
    canvas.addEventListener('pointerdown', (e) => {
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
      onMoveStart?.();
    });
    addEventListener('pointermove', (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const dx = e.clientX - drag.x;
      const dy = e.clientY - drag.y;
      drag.x = e.clientX;
      drag.y = e.clientY;
      onLook?.(-dx * 0.0055, dy * 0.0035);
    });
    const endDrag = (e) => { if (drag && e.pointerId === drag.id) drag = null; };
    addEventListener('pointerup', endDrag);
    addEventListener('pointercancel', endDrag);
  }

  // 觸控搖桿與動作鈕
  const joyEl = document.getElementById('f10Joy');
  const stickEl = document.getElementById('f10Stick');
  if (joyEl && stickEl) {
    let jid = null;
    const setStick = (cx, cy) => {
      const r = joyEl.getBoundingClientRect();
      const dx = cx - (r.left + r.width / 2);
      const dy = cy - (r.top + r.height / 2);
      const max = r.width * 0.36;
      const d = Math.hypot(dx, dy);
      const s = d > max ? max / d : 1;
      joy.x = (dx * s) / max;
      joy.y = (dy * s) / max;
      stickEl.style.left = (r.width / 2 - 20 + dx * s) + 'px';
      stickEl.style.top = (r.height / 2 - 20 + dy * s) + 'px';
    };
    joyEl.addEventListener('pointerdown', (e) => { jid = e.pointerId; joyEl.setPointerCapture(jid); setStick(e.clientX, e.clientY); onMoveStart?.(); });
    joyEl.addEventListener('pointermove', (e) => { if (e.pointerId === jid) setStick(e.clientX, e.clientY); });
    const resetJoy = (e) => {
      if (e.pointerId !== jid) return;
      jid = null; joy.x = 0; joy.y = 0;
      stickEl.style.left = '28px'; stickEl.style.top = '28px';
    };
    joyEl.addEventListener('pointerup', resetJoy);
    joyEl.addEventListener('pointercancel', resetJoy);
  }

  document.querySelectorAll('#f10TouchBtns button[data-act]').forEach((btn) => {
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      trigger(btn.dataset.act);
    });
  });

  function getMoveVector() {
    const mx = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0) + joy.x;
    const mz = (keys.KeyS || keys.ArrowDown ? 1 : 0) - (keys.KeyW || keys.ArrowUp ? 1 : 0) + joy.y;
    const len = Math.hypot(mx, mz);
    const sprint = !!(keys.ShiftLeft || keys.ShiftRight);
    return len > 1 ? { x: mx / len, z: mz / len, mag: 1, sprint } : { x: mx, z: mz, mag: len, sprint };
  }

  function consumeFrameInput() {
    const snap = { ...edges };
    for (const k in edges) edges[k] = false;
    return snap;
  }

  return {
    desktopModule: typeof mountDesktop === 'function',
    settingsOk: !!settings.snapshot()?.ok,
    touch: coarse || 'ontouchstart' in window,
    trigger,
    getMoveVector,
    consumeFrameInput,
  };
}
