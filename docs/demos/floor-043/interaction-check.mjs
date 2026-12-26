// 本層環境事件與循環緩衝驗收。無需 WebGL。
import assert from 'node:assert/strict';
import * as T from '../floor-041/three.module.min.js';
import { writeRing, contact } from './interaction.js';
import { worldPoint, worlds, starts } from './realm-plan.js';
import { point, step, tower } from './layout.js';
import { patches, strikeWorld, tick } from './field-events.js';

const buffer = new T.InstancedBufferAttribute(new Float32Array(24), 3);
for (const [from, to, ranges] of [
  [2, 2, []], [2, 3, [[6, 3]]], [7, 10, [[21, 3], [0, 6]]], [6, 21, [[0, 24]]],
]) {
  buffer.clearUpdateRanges();
  writeRing(buffer, from, to);
  assert.deepEqual(buffer.updateRanges.map(({ start, count }) => [start, count]), ranges);
}
buffer.clearUpdateRanges();
writeRing(buffer, 0, 2);
writeRing(buffer, 2, 4);
assert.equal(buffer.updateRanges.reduce((n, r) => n + r.count, 0), 12);
for (let i = 0; i < 5; i++) {
  const [x, z] = starts[i];
  const p = worldPoint(i, x, tower - z);
  const calls = [];
  const send = (index, hit) => {
    calls.push(worlds[index]);
    return strikeWorld(index, hit);
  };
  contact(send, { ...p, kind: 'slash', radius: 1.4 });
  assert.deepEqual(calls, i === 1 ? [] : [worlds[i]]);
  assert(patches.every((m, j) => j === 5 + i || !m.size));
  tick(40);
  assert(patches.every((m) => !m.size));
  const [east, , south] = point((i + 0.5) * step, 1360, 10);
  assert(contact(send, { x: east, z: south, kind: 'step', radius: 1 }) > 0);
  assert(patches[i].size > 0);
  tick(7);
  assert(patches.every((m) => !m.size));
}
assert.equal(contact(assert.fail, { x: 0, z: 0, kind: 'step', radius: 1 }), 0);
console.log('PASS 5 meadows, four walkable realms, sea, city, expiry and ring uploads');
