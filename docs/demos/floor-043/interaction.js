import { zoneOf } from './walk.js';
import { worlds } from './realm-plan.js';
import { strike } from './field-events.js';

// 依接觸點分區，鏡頭可能仍在城牆內或另一片花田。
export function contact(hitRealm, hit) {
  const zone = zoneOf(hit);
  if (!zone || zone === 'city') return 0;
  const i = worlds.indexOf(zone);
  return i < 0 ? strike(hit) : hitRealm(i, hit);
}

// 區間以實例計，WebGL 上傳以分量計。跨尾時拆成兩段。
export function writeRing(attribute, from, to) {
  if (to <= from) return;
  const { count, itemSize } = attribute;
  const start = from % count, n = Math.min(count, to - from);
  if (n === count || attribute.updateRanges.length > 4) {
    attribute.clearUpdateRanges();
    attribute.addUpdateRange(0, count * itemSize);
  } else {
    attribute.addUpdateRange(start * itemSize, Math.min(n, count - start) * itemSize);
    if (start + n > count) attribute.addUpdateRange(0, (start + n - count) * itemSize);
  }
  attribute.needsUpdate = true;
}
