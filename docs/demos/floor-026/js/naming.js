// Whoever finds it, names it. A button by Halden or by the lamb, a small box to write in, and after that the name
// over the lamb whenever you stand close to it. Nobody has to: left alone, it stays "the little one".
// The name is only ever shown as plain text, and it never leaves this browser (keep.js).
import * as THREE from 'three';
import { say } from './text.js';

const LONGEST = 16, BY_HALDEN = 5.5, BY_LAMB = 3.2, LEAVES = 3, READS = 3.4, UNDER = 70; // letters; metres; LEAVES: how far you may drift off with the box open; UNDER: metres from the trunk inside which nothing is shown
/** One line, without anything that can't be seen or that turns the letters round. */
export const tidy = text => [...String(text ?? '').normalize('NFC').replace(/[\p{Cc}\p{Zl}\p{Zp}\u200b\u200e\u200f\u202a-\u202e\u2060-\u2069\ufeff]/gu, ' ').replace(/\s+/gu, ' ').trim()].slice(0, LONGEST).join('').trim();

/** button: opens the box. form: the box itself, with #lambName in it. tag: the name over the lamb. */
export function createNaming({ quest, lamb, shepherd, player, rest, camera, speech, canvas, button, form, tag, hush }) { // hush(seconds): Halden keeps his other remarks for later
  const { lamb: L } = lamb, input = form.querySelector('input'), head = new THREE.Vector3(); let open = null, later = quest.state === 'returned', shown = null, fading = 0, fresh = 0, veiled = false, since = 0; // open: where you stood when the box opened. later: you have put it off, so only the lamb itself reminds you. fresh: seconds left in which the new name shows from farther off. veiled: one of the others stands in front of it, and the name would seem to be theirs. since: seconds that this has been different
  const far = () => Math.hypot(L.x - player.at.x, L.z - player.at.z), high = () => Math.hypot(player.at.x, player.at.z) > UNDER;
  const near = () => far() < BY_LAMB || (!later && !!shepherd && shepherd.farFrom(player.at) < BY_HALDEN);
  const can = () => quest.offers && !open && high() && !player.hole && !player.falling && player.resting < 0 && !player.lifting && near();
  function show() { if (!can()) return false; open = { x: player.at.x, z: player.at.z }; player.stop(); look(); speech.clear(); button.hidden = true; input.value = ''; form.hidden = false; document.body.classList.add('naming'); input.focus({ preventScroll: true }); return true; }
  function close(back = true) { if (!open) return; open = null; later = true; input.blur(); form.hidden = true; document.body.classList.remove('naming'); if (back) canvas.focus({ preventScroll: true }); }
  const look = () => player.face(L.x, L.z, .36, shepherd?.halden, eye => !lamb.hiddenFrom(eye));
  function decide(name) { quest.names(name); close(); fresh = 9; look(); } // and there it is, over the lamb
  button.addEventListener('click', show);
  form.addEventListener('submit', e => { e.preventDefault(); const name = tidy(input.value); if (!name) return input.focus({ preventScroll: true }); decide(name); });
  form.querySelector('[data-say=unnamed]').addEventListener('click', () => decide(''));
  form.addEventListener('keydown', e => { if (e.key === 'Escape' && !e.isComposing && e.keyCode !== 229) { e.preventDefault(); close(); } /* 229: Safari, while you write Chinese */ if (e.repeat && !input.value) e.preventDefault(); /* the E that opened it is still down */ e.stopPropagation(); }); // what you write is not walking about
  return {
    /** Is its button there, or the box? Then E belongs to it. */ get shown() { return open || !button.hidden; }, get open() { return !!open; }, close, key: code => code === 'Escape' && open ? (close(), true) : code === 'KeyE' && show(),
    update(dt) {
      fresh = Math.max(0, fresh - dt); if (quest.state !== 'returned') later = false; if (open && (Math.hypot(player.at.x - open.x, player.at.z - open.z) > LEAVES || player.falling || player.hole)) close(form.contains(document.activeElement));
      const on = can(); if (button.hidden === on) button.hidden = !on; if (on || open) hush(20);
      // The name, over its head.
      const d = far(), text = quest.state === 'returned' && quest.name !== null && !L.hides && !L.riding && !open && high() && player.resting < 0 && !rest.quiet && d < READS + (shown ? .5 : 0) + (fresh ? 9 : 0) ? quest.name || say('littleOne') : null;
      if (text !== shown) { shown = text; if (text) tag.textContent = text; else fading = .5; veiled = !!text && lamb.hiddenFrom(camera.position); since = 0; }
      if (shown && lamb.hiddenFrom(camera.position) !== veiled) { if ((since += dt) > .2) { veiled = !veiled; since = 0; } } else since = 0;
      tag.classList.toggle('on', !!shown && !veiled); if (!shown) { if (fading > 0 && (fading -= dt) <= 0) tag.textContent = ''; return; } // nothing is left to read once it has faded
      const ahead = .30 * (1 - L.lying * .3) - .46 * L.drinks; // while it drinks its head is under its mother, so then over its back
      head.set(L.x + Math.sin(L.facing) * ahead, (L.y ?? 0) + .86 - .30 * L.lying - .16 * L.drinks, L.z + Math.cos(L.facing) * ahead).project(camera); if (head.z > 1) { tag.classList.remove('on'); return; } // behind you
      tag.style.transform = `translate(-50%, -100%) translate(${((head.x + 1) / 2 * innerWidth).toFixed(1)}px, ${((1 - head.y) / 2 * innerHeight).toFixed(1)}px)`;
    },
  };
}
