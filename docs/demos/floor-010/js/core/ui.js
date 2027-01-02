// 第 10 層共用選單（aincrad-ui）+ 輕量對話／提示橋接（不與 js/visuals/sao-hud.js 重複建 HUD）
import { createMenu, settingsPanel, syncSettings, paintVolume } from '../../../../shared/aincrad-ui/menu.js';
import { createUiSkin } from '../../../../shared/ui-skin/skin.js'; // S54：選單的兩款外觀（白色浮列／全息投影）

const PREF_KEY = 'floor010.ui.prefs.v1';

function loadPrefs() {
  const base = { quality: 'auto', show: true, skip: false, quiet: false, radar: true, muted: false, effects: 80, ambient: 70 };
  try { return { ...base, ...JSON.parse(localStorage.getItem(PREF_KEY) || '{}') }; } catch (err) {
    console.error('[floor-010] loadPrefs failed', err);
    return base;
  }
}

export function createSharedMenu({ onQuality, onMute, onSave, onLoad, onVolume, isBlockedByOverlay } = {}) {
  let dialog = document.getElementById('floor010Menu');
  if (!dialog) {
    dialog = document.createElement('dialog');
    dialog.id = 'floor010Menu';
    document.body.appendChild(dialog);
  }
  const prefs = loadPrefs();
  const tabs = {
    settings: ['設定', 'SYSTEM'],
    storage: ['存檔', 'SAVE'],
    help: ['說明', 'HELP'],
  };
  const menu = createMenu(dialog, tabs, '10');
  // S54：本層主色取竹林苔綠（主色參考「苔地」），選擇只記在第 10 層
  const skin = createUiSkin({ floor: 10, accent: '#8fa63f', panel: 'sheet', lean: false });

  const persist = () => {
    try { localStorage.setItem(PREF_KEY, JSON.stringify(prefs)); } catch (err) {
      console.error('[floor-010] persist prefs failed', err);
    }
  };

  function show(id) {
    if (id === 'settings') {
      menu.render({ id, html: skin.control() + settingsPanel(prefs), info: '第 010 層・和風竹林與武士之城' });
      syncSettings(dialog, prefs);
    } else if (id === 'storage') {
      menu.render({
        id,
        html: '<div class="ac-storage"><p>進度寫入全塔共用存檔（aincrad-save）。</p>' +
          '<button type="button" data-action="f010-save">存檔</button> ' +
          '<button type="button" data-action="f010-load">續玩</button></div>',
      });
    } else {
      menu.render({
        id: 'help',
        html: '<p>WASD 移動・拖曳視角・F 互動・E 劍技・Q 爆發・K 佯攻・G 彈反・Shift 閃避・Tab Switch・M 傳送地圖・0–9 機位・Esc 系統選單。</p>',
      });
    }
  }

  function open(id = 'settings') {
    show(id);
    if (!dialog.open) dialog.showModal();
  }
  function close() { if (dialog.open) dialog.close(); }

  dialog.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    const a = btn.dataset.action;
    if (a === 'close') close();
    else if (a === 'back') show('settings');
    else if (tabs[a]) show(a);
    else if (a.startsWith('quality-')) {
      prefs.quality = a.slice('quality-'.length);
      syncSettings(dialog, prefs);
      persist();
      onQuality?.(prefs.quality);
    } else if (a.startsWith('toggle-')) {
      const k = a.slice('toggle-'.length);
      prefs[k] = !prefs[k];
      syncSettings(dialog, prefs);
      persist();
      if (k === 'muted') onMute?.(prefs.muted);
    } else if (a === 'f010-save') { onSave?.(); close(); }
    else if (a === 'f010-load') { onLoad?.(); close(); }
  });

  dialog.addEventListener('input', (e) => {
    if (e.target instanceof HTMLInputElement && e.target.type === 'range') {
      paintVolume(e.target);
      prefs[e.target.name] = Number(e.target.value);
    }
  });
  dialog.addEventListener('change', (e) => {
    if (e.target instanceof HTMLInputElement && e.target.type === 'range') {
      persist();
      onVolume?.(e.target.name, Number(e.target.value));
    }
  });

  const menuBtn = document.getElementById('f10MenuBtn');
  if (menuBtn) menuBtn.onclick = () => open('settings');

  // Toast & Dialog helpers for js/content/ ctx.hud
  let toastTimer = null;
  function toast(text) {
    const el = document.getElementById('f10Toast');
    if (!el) return;
    el.textContent = String(text || '');
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
  }

  let dlgOpen = false;
  function closeDialog() {
    const box = document.getElementById('f10Dlg');
    if (box) box.classList.remove('talking');
    dlgOpen = false;
  }

  function showDialog({ title = '', text = '', choices = [] } = {}) {
    const box = document.getElementById('f10Dlg');
    if (!box) return;
    document.getElementById('f10DlgTitle').textContent = title;
    const textEl = document.getElementById('f10DlgText');
    textEl.textContent = text;
    const line = textEl.parentElement;
    line.classList.remove('in');
    void line.offsetWidth;
    line.classList.add('in');
    const btns = document.getElementById('f10DlgBtns');
    btns.innerHTML = '';
    const list = choices.length ? choices : [{ label: '關閉', onClick: closeDialog }];
    list.forEach((c, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'us-answer' + (c.id === 'leave' || c.id === 'close' || !choices.length ? ' quiet' : '') + (i === 0 ? ' on' : '');
      b.textContent = c.label || '繼續';
      b.onclick = () => {
        closeDialog();
        // UI 自帶的選項用 onClick；NPC 對話選項（content/npcs.js）提供的是 action，
        // 兩者都要能執行，否則點 NPC 選項只會關閉對話而不觸發任務。
        if (typeof c.onClick === 'function') c.onClick();
        else if (typeof c.action === 'function') c.action();
      };
      btns.appendChild(b);
    });
    box.classList.add('talking');
    dlgOpen = true;
  }

  addEventListener('keydown', (e) => {
    if (e.code !== 'Escape' || e.repeat) return;
    if (dlgOpen) { e.preventDefault(); closeDialog(); return; }
    if (dialog.open) { e.preventDefault(); close(); return; }
    if (isBlockedByOverlay?.()) return;
    e.preventDefault();
    open('settings');
  });

  return {
    skin,
    open,
    close,
    dialog,
    menu,
    prefs,
    toast,
    showDialog,
    closeDialog,
    get dlgOpen() { return dlgOpen; },
    get paused() { return dialog.open || dlgOpen; },
  };
}
