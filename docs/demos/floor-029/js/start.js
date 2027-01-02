// 起始畫面：版型和登入是各樓層共用的一套（vendor/link-start），這裡只填第 29 層的內容。
import { NOTE } from './edition.js';
import { startLang } from './lang.js';
import { mountStartScreen } from '../vendor/link-start/start-screen.js';
const $ = i => document.getElementById(i);
export const screen = mountStartScreen({
  floor: 29, title: '薄冰湖', subtitle: 'THIN ICE LAKE', canvas: $('cv'),
  theme: { gold: '#ffdca0', seal: '#a03a2c', hover: '#ffd083', ink: '#14283c', shade: '8,20,38' },
  corners: [{ id: 'help', label: '操作說明', side: 'left' }, { id: 'lang', icon: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18M3 12h18M12 3c3.4 3.4 3.4 14.6 0 18M12 3c-3.4 3.4-3.4 14.6 0 18', label: 'English', side: 'left' }, { id: 'settings', label: '設定' }, { id: 'info', label: '版本與授權' }],
  note: NOTE,
  blocked: () => !$('panel').hidden, muted: () => screen.muted?.() ?? false, calm: () => screen.calm?.() ?? false,
});
// 語言鈕寫的是另一種語言的名字
const swap = [...(screen.el?.querySelectorAll?.('.ss-cor button') || [])].find(b => b.textContent === 'English');
export const flag = v => { const t = swap?.querySelector('span'); if (t) t.textContent = v === 'en' ? '中文' : 'English'; };
export const spoken = startLang().then(v => (flag(v), v));
