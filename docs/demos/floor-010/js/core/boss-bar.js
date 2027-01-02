// 第 10 層首領血條：共用 status-hud/boss-bar（含換階段刻度 marks）
// 一文字有 4 條血；刻度標在總血量 70%（第 2 階段・中段）與 35%（第 3 階段・下段）。
import { createBossBar, barView } from '../../../../shared/status-hud/boss-bar.js';
import { BOSS_SPEC } from '../content/boss.js';
import { t } from '../content/i18n.js';

const PHASE_MARKS = BOSS_SPEC.phases.slice(1).map((p) => p.from); // [0.7, 0.35]

/** 把總血量比例的階段門檻換算成「目前這條血」上的位置；不在這條血上的門檻不畫。 */
export function marksOnBar(totalShare, bars, marks = PHASE_MARKS) {
  if (!(bars >= 2)) return marks.filter((m) => m > 0 && m < 1);
  const left = Math.max(1, Math.ceil(totalShare * bars - 1e-9));
  const hi = left / bars, lo = (left - 1) / bars;
  return marks.filter((m) => m > lo + 1e-9 && m < hi - 1e-9).map((m) => (m - lo) * bars);
}

export function createFloor10BossBar({ getBoss }) {
  const bar = createBossBar();

  function update() {
    const boss = getBoss?.();
    const s = boss?.snapshot?.();
    if (!s || !s.active || s.defeated) {
      if (bar.shown) bar.render(null);
      return;
    }
    const bars = BOSS_SPEC.hpBars;
    const total = s.maxHp > 0 ? s.hp / s.maxHp : 0;
    const view = barView({ now: s.hp, max: s.maxHp, bars });
    const phase = BOSS_SPEC.phases[s.phase - 1];
    bar.render({
      name: t('boss.name'),
      share: view.share,
      marks: marksOnBar(total, bars),
      count: '×' + view.left,
      note: phase ? t(phase.labelKey) : '',
      weak: s.stagger > 0,
    });
  }

  return { update, bar, dispose() { bar.dispose(); } };
}
