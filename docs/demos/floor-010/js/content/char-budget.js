// Budget decimation helpers adapted from Floor 27 js/core/assets.js (simplifyGeometryQEM /
// clusterDecimateGeometry / prepareBudgetSkinnedModel / downscaleObjectMaps). Keeps skinIndex /
// skinWeight so shared skinned NPC GLBs stay animatable after simplification.
import * as THREE from 'three';
export function countObjectTris(obj) {
  let tris = 0;
  if (!obj) return 0;
  obj.traverse(o => {
    if (!o.isMesh || !o.geometry) return;
    const g = o.geometry;
    tris += g.index ? g.index.count / 3 : (g.attributes.position ? g.attributes.position.count / 3 : 0);
  });
  return tris;
}

function geometryTris(geo) {
  if (!geo || !geo.attributes?.position) return 0;
  return geo.index ? geo.index.count / 3 : geo.attributes.position.count / 3;
}

function heapPush(heap, item) {
  heap.push(item);
  let i = heap.length - 1;
  while (i > 0) {
    const p = (i - 1) >> 1;
    if (heap[p].cost <= heap[i].cost) break;
    const tmp = heap[p]; heap[p] = heap[i]; heap[i] = tmp;
    i = p;
  }
}

function heapPop(heap) {
  if (!heap.length) return null;
  const top = heap[0];
  const last = heap.pop();
  if (heap.length) {
    heap[0] = last;
    let i = 0;
    for (;;) {
      const l = i * 2 + 1, r = l + 1;
      let s = i;
      if (l < heap.length && heap[l].cost < heap[s].cost) s = l;
      if (r < heap.length && heap[r].cost < heap[s].cost) s = r;
      if (s === i) break;
      const tmp = heap[s]; heap[s] = heap[i]; heap[i] = tmp;
      i = s;
    }
  }
  return top;
}

function addQuadric(q, o, a, b, c, d, w) {
  q[o] += w * a * a; q[o + 1] += w * a * b; q[o + 2] += w * a * c; q[o + 3] += w * a * d;
  q[o + 4] += w * b * b; q[o + 5] += w * b * c; q[o + 6] += w * b * d;
  q[o + 7] += w * c * c; q[o + 8] += w * c * d;
  q[o + 9] += w * d * d;
}

function quadricError(q, o, x, y, z) {
  return q[o] * x * x + 2 * q[o + 1] * x * y + 2 * q[o + 2] * x * z + 2 * q[o + 3] * x
    + q[o + 4] * y * y + 2 * q[o + 5] * y * z + 2 * q[o + 6] * y
    + q[o + 7] * z * z + 2 * q[o + 8] * z
    + q[o + 9];
}

function solveQuadric(q, o, fallback) {
  const a11 = q[o], a12 = q[o + 1], a13 = q[o + 2];
  const a22 = q[o + 4], a23 = q[o + 5], a33 = q[o + 7];
  const b1 = -q[o + 3], b2 = -q[o + 6], b3 = -q[o + 8];
  const det = a11 * (a22 * a33 - a23 * a23) - a12 * (a12 * a33 - a23 * a13) + a13 * (a12 * a23 - a22 * a13);
  if (Math.abs(det) < 1e-10) return fallback;
  const inv = 1 / det;
  const x = inv * (b1 * (a22 * a33 - a23 * a23) - a12 * (b2 * a33 - a23 * b3) + a13 * (b2 * a23 - a22 * b3));
  const y = inv * (a11 * (b2 * a33 - a23 * b3) - b1 * (a12 * a33 - a23 * a13) + a13 * (a12 * b3 - b2 * a13));
  const z = inv * (a11 * (a22 * b3 - b2 * a23) - a12 * (a12 * b3 - b2 * a13) + b1 * (a12 * a23 - a22 * a13));
  if (![x, y, z].every(Number.isFinite)) return fallback;
  return [x, y, z];
}

/**
 * Garland-Heckbert quadric simplify. Keeps character silhouettes and UVs far
 * better than vertex clustering, so shared NPC GLBs stay readable inside Gold budgets.
 */
export function simplifyGeometryQEM(geometry, targetTris) {
  if (!geometry?.attributes?.position) return geometry;
  const srcPos = geometry.attributes.position;
  const srcUv = geometry.attributes.uv;
  const srcIndex = geometry.index;
  const srcTris = srcIndex ? srcIndex.count / 3 : srcPos.count / 3;
  if (srcTris <= targetTris) return geometry;

  geometry.computeBoundingBox();
  const bb = geometry.boundingBox;
  const span = Math.max(bb.max.x - bb.min.x, bb.max.y - bb.min.y, bb.max.z - bb.min.z, 1e-4);
  const weld = span * 2e-5;
  const weldMap = new Map();
  const remap = new Int32Array(srcPos.count);
  const vx = [], vy = [], vz = [], vu = [], vv = [];
  const srcSkinI = geometry.attributes.skinIndex;
  const srcSkinW = geometry.attributes.skinWeight;
  const rep = []; // original vertex kept for each welded id, so skin weights survive
  for (let i = 0; i < srcPos.count; i++) {
    const x = srcPos.getX(i), y = srcPos.getY(i), z = srcPos.getZ(i);
    const key = Math.round(x / weld) + ',' + Math.round(y / weld) + ',' + Math.round(z / weld);
    let id = weldMap.get(key);
    if (id == null) {
      id = vx.length;
      weldMap.set(key, id);
      vx.push(x); vy.push(y); vz.push(z);
      vu.push(srcUv ? srcUv.getX(i) : 0);
      vv.push(srcUv ? srcUv.getY(i) : 0);
      rep.push(i);
    }
    remap[i] = id;
  }

  const faces = [];
  const rawTris = srcIndex ? srcIndex.count / 3 : srcPos.count / 3;
  for (let t = 0; t < rawTris; t++) {
    const ia = srcIndex ? srcIndex.getX(t * 3) : t * 3;
    const ib = srcIndex ? srcIndex.getX(t * 3 + 1) : t * 3 + 1;
    const ic = srcIndex ? srcIndex.getX(t * 3 + 2) : t * 3 + 2;
    const a = remap[ia], b = remap[ib], c = remap[ic];
    if (a === b || b === c || a === c) continue;
    faces.push(a, b, c);
  }

  const vCount = vx.length;
  let liveFaces = faces.length / 3;
  if (liveFaces <= targetTris || vCount < 4) return geometry;

  const deadV = new Uint8Array(vCount);
  const deadF = new Uint8Array(liveFaces);
  const quadrics = new Float64Array(vCount * 10);
  const vertFaces = Array.from({ length: vCount }, () => []);
  const edgeUse = new Map();
  const edgeKey = (a, b) => (a < b ? a + ':' + b : b + ':' + a);

  const addFaceQuadric = (fi) => {
    const a = faces[fi * 3], b = faces[fi * 3 + 1], c = faces[fi * 3 + 2];
    const abx = vx[b] - vx[a], aby = vy[b] - vy[a], abz = vz[b] - vz[a];
    const acx = vx[c] - vx[a], acy = vy[c] - vy[a], acz = vz[c] - vz[a];
    let nx = aby * acz - abz * acy;
    let ny = abz * acx - abx * acz;
    let nz = abx * acy - aby * acx;
    const nl = Math.hypot(nx, ny, nz);
    if (nl < 1e-12) return;
    nx /= nl; ny /= nl; nz /= nl;
    const d = -(nx * vx[a] + ny * vy[a] + nz * vz[a]);
    const area = nl * 0.5;
    addQuadric(quadrics, a * 10, nx, ny, nz, d, area);
    addQuadric(quadrics, b * 10, nx, ny, nz, d, area);
    addQuadric(quadrics, c * 10, nx, ny, nz, d, area);
  };

  for (let fi = 0; fi < liveFaces; fi++) {
    const a = faces[fi * 3], b = faces[fi * 3 + 1], c = faces[fi * 3 + 2];
    vertFaces[a].push(fi); vertFaces[b].push(fi); vertFaces[c].push(fi);
    addFaceQuadric(fi);
    for (const [u, v] of [[a, b], [b, c], [c, a]]) {
      const k = edgeKey(u, v);
      edgeUse.set(k, (edgeUse.get(k) || 0) + 1);
    }
  }

  for (const [k, n] of edgeUse) {
    if (n !== 1) continue;
    const [sa, sb] = k.split(':');
    const a = Number(sa), b = Number(sb);
    let ex = vx[b] - vx[a], ey = vy[b] - vy[a], ez = vz[b] - vz[a];
    const el = Math.hypot(ex, ey, ez) || 1;
    ex /= el; ey /= el; ez /= el;
    let px = ey, py = -ex, pz = 0;
    if (Math.hypot(px, py, pz) < 1e-5) { px = 0; py = ez; pz = -ey; }
    const pl = Math.hypot(px, py, pz) || 1;
    px /= pl; py /= pl; pz /= pl;
    const d = -(px * vx[a] + py * vy[a] + pz * vz[a]);
    addQuadric(quadrics, a * 10, px, py, pz, d, 80);
    addQuadric(quadrics, b * 10, px, py, pz, d, 80);
  }

  const heap = [];
  const stamp = new Uint32Array(vCount);
  let stampNow = 1;
  const consider = (a, b) => {
    if (a === b || deadV[a] || deadV[b]) return;
    const q = new Float64Array(10);
    for (let i = 0; i < 10; i++) q[i] = quadrics[a * 10 + i] + quadrics[b * 10 + i];
    const mid = [(vx[a] + vx[b]) * 0.5, (vy[a] + vy[b]) * 0.5, (vz[a] + vz[b]) * 0.5];
    const p = solveQuadric(q, 0, mid);
    const cost = Math.max(0, quadricError(q, 0, p[0], p[1], p[2]));
    heapPush(heap, { a, b, cost, p, sa: stamp[a], sb: stamp[b] });
  };

  const seen = new Set();
  for (let fi = 0; fi < liveFaces; fi++) {
    const a = faces[fi * 3], b = faces[fi * 3 + 1], c = faces[fi * 3 + 2];
    for (const [u, v] of [[a, b], [b, c], [c, a]]) {
      const k = edgeKey(u, v);
      if (seen.has(k)) continue;
      seen.add(k);
      consider(u, v);
    }
  }

  const collapse = (keep, drop, p) => {
    vx[keep] = p[0]; vy[keep] = p[1]; vz[keep] = p[2];
    // Keep the surviving vertex UV so atlas islands do not smear across seams.
    for (let i = 0; i < 10; i++) quadrics[keep * 10 + i] += quadrics[drop * 10 + i];
    deadV[drop] = 1;
    stamp[keep] = ++stampNow;
    stamp[drop] = stampNow;
    const affected = vertFaces[drop].concat(vertFaces[keep]);
    const nextKeep = [];
    for (const fi of affected) {
      if (deadF[fi]) continue;
      let a = faces[fi * 3], b = faces[fi * 3 + 1], c = faces[fi * 3 + 2];
      if (a === drop) a = keep;
      if (b === drop) b = keep;
      if (c === drop) c = keep;
      if (a === b || b === c || a === c) {
        deadF[fi] = 1;
        liveFaces--;
        continue;
      }
      faces[fi * 3] = a; faces[fi * 3 + 1] = b; faces[fi * 3 + 2] = c;
      nextKeep.push(fi);
    }
    vertFaces[keep] = nextKeep;
    vertFaces[drop] = [];
    const neigh = new Set();
    for (const fi of nextKeep) {
      neigh.add(faces[fi * 3]); neigh.add(faces[fi * 3 + 1]); neigh.add(faces[fi * 3 + 2]);
    }
    neigh.delete(keep);
    for (const n of neigh) consider(keep, n);
  };

  let guard = 0;
  const maxGuard = Math.max(1000, (faces.length / 3) * 4);
  while (liveFaces > targetTris && heap.length && guard++ < maxGuard) {
    const item = heapPop(heap);
    if (!item) break;
    if (deadV[item.a] || deadV[item.b]) continue;
    if (item.sa !== stamp[item.a] || item.sb !== stamp[item.b]) continue;
    collapse(item.a, item.b, item.p);
  }

  if (liveFaces > targetTris * 1.35) return clusterDecimateGeometry(geometry, targetTris);

  const used = new Int32Array(vCount);
  used.fill(-1);
  const outP = [], outU = [], outI = [];
  const outSI = [], outSW = [];
  const keepSkin = !!(srcSkinI && srcSkinW);
  let next = 0;
  for (let fi = 0; fi < faces.length / 3; fi++) {
    if (deadF[fi]) continue;
    for (let k = 0; k < 3; k++) {
      const id = faces[fi * 3 + k];
      if (used[id] < 0) {
        used[id] = next++;
        outP.push(vx[id], vy[id], vz[id]);
        outU.push(vu[id], vv[id]);
        if (keepSkin) {
          const oi = rep[id];
          outSI.push(srcSkinI.getX(oi), srcSkinI.getY(oi), srcSkinI.getZ(oi), srcSkinI.getW(oi));
          outSW.push(srcSkinW.getX(oi), srcSkinW.getY(oi), srcSkinW.getZ(oi), srcSkinW.getW(oi));
        }
      }
      outI.push(used[id]);
    }
  }
  if (outI.length < 9) return clusterDecimateGeometry(geometry, targetTris);
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(outP, 3));
  out.setAttribute('uv', new THREE.Float32BufferAttribute(outU, 2));
  if (keepSkin) {
    // Normalize surviving weights so vertex skinning never shrinks or explodes.
    for (let i = 0; i < outSW.length; i += 4) {
      const s = outSW[i] + outSW[i + 1] + outSW[i + 2] + outSW[i + 3];
      if (s > 1e-6) {
        const inv = 1 / s;
        outSW[i] *= inv; outSW[i + 1] *= inv; outSW[i + 2] *= inv; outSW[i + 3] *= inv;
      } else {
        outSW[i] = 1;
      }
    }
    out.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(outSI, 4));
    out.setAttribute('skinWeight', new THREE.Float32BufferAttribute(outSW, 4));
  }
  out.setIndex(outI);
  out.computeVertexNormals();
  return out;
}

/** Vertex-cluster a BufferGeometry down toward targetTris. Keeps UVs so PBR maps stay aligned. */
export function clusterDecimateGeometry(geometry, targetTris) {
  if (!geometry?.attributes?.position) return geometry;
  const src = geometry.index ? geometry.toNonIndexed() : geometry;
  const pos = src.attributes.position;
  const nrm = src.attributes.normal;
  const uv = src.attributes.uv;
  const triCount = pos.count / 3;
  if (triCount <= targetTris) return src === geometry ? geometry : src;

  src.computeBoundingBox();
  const bb = src.boundingBox;
  const size = new THREE.Vector3();
  bb.getSize(size);
  const maxDim = Math.max(size.x, size.y, size.z, 0.001);

  const build = (res) => {
    const cell = maxDim / Math.max(4, res);
    const clusters = new Map();
    const remap = new Int32Array(pos.count);
    const srcSkinI = src.attributes.skinIndex;
    const srcSkinW = src.attributes.skinWeight;
    let next = 0;
    for (let i = 0; i < pos.count; i++) {
      const x = Math.floor((pos.getX(i) - bb.min.x) / cell);
      const y = Math.floor((pos.getY(i) - bb.min.y) / cell);
      const z = Math.floor((pos.getZ(i) - bb.min.z) / cell);
      const key = x + ',' + y + ',' + z;
      let c = clusters.get(key);
      if (!c) {
        c = { i: next++, px: 0, py: 0, pz: 0, nx: 0, ny: 0, nz: 0, u: 0, v: 0, n: 0, src: i };
        clusters.set(key, c);
      }
      c.px += pos.getX(i); c.py += pos.getY(i); c.pz += pos.getZ(i);
      if (nrm) { c.nx += nrm.getX(i); c.ny += nrm.getY(i); c.nz += nrm.getZ(i); }
      if (uv) { c.u += uv.getX(i); c.v += uv.getY(i); }
      c.n += 1;
      remap[i] = c.i;
    }
    const idx = [];
    for (let t = 0; t < pos.count; t += 3) {
      const a = remap[t], b = remap[t + 1], c = remap[t + 2];
      if (a === b || b === c || a === c) continue;
      idx.push(a, b, c);
    }
    return { clusters, idx, tris: idx.length / 3 };
  };

  let lo = 6, hi = 128, best = build(48);
  for (let i = 0; i < 8; i++) {
    const mid = Math.round((lo + hi) / 2);
    const cand = build(mid);
    if (cand.tris > targetTris) hi = mid - 1;
    else { best = cand; lo = mid + 1; }
  }
  if (best.tris > targetTris * 1.35) best = build(Math.max(6, lo - 1));

  const n = best.clusters.size;
  const pArr = new Float32Array(n * 3);
  const nArr = new Float32Array(n * 3);
  const uArr = uv ? new Float32Array(n * 2) : null;
  const keepSkin = !!(src.attributes.skinIndex && src.attributes.skinWeight);
  const siArr = keepSkin ? new Uint16Array(n * 4) : null;
  const swArr = keepSkin ? new Float32Array(n * 4) : null;
  for (const c of best.clusters.values()) {
    const inv = 1 / Math.max(1, c.n);
    pArr[c.i * 3] = c.px * inv; pArr[c.i * 3 + 1] = c.py * inv; pArr[c.i * 3 + 2] = c.pz * inv;
    let nx = c.nx * inv, ny = c.ny * inv, nz = c.nz * inv;
    const nl = Math.hypot(nx, ny, nz) || 1;
    nArr[c.i * 3] = nx / nl; nArr[c.i * 3 + 1] = ny / nl; nArr[c.i * 3 + 2] = nz / nl;
    if (uArr) { uArr[c.i * 2] = c.u * inv; uArr[c.i * 2 + 1] = c.v * inv; }
    if (keepSkin) {
      const si = src.attributes.skinIndex, sw = src.attributes.skinWeight;
      for (let k = 0; k < 4; k++) {
        siArr[c.i * 4 + k] = si.getComponent(c.src, k);
        swArr[c.i * 4 + k] = sw.getComponent(c.src, k);
      }
    }
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pArr, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nArr, 3));
  if (uArr) out.setAttribute('uv', new THREE.BufferAttribute(uArr, 2));
  if (keepSkin) {
    out.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(siArr, 4));
    out.setAttribute('skinWeight', new THREE.Float32BufferAttribute(swArr, 4));
  }
  out.setIndex(best.idx);
  out.computeVertexNormals();
  if (src !== geometry) src.dispose();
  return out;
}

/**
 * Simplify every mesh of a skinned NPC toward targetTris while keeping its skeleton bindings.
 * Returns the resulting triangle count.
 */
export function decimateSkinnedToBudget(root, targetTris) {
  if (!root) return 0;
  const meshes = [];
  let total = 0;
  root.traverse((o) => {
    if (!o.isMesh || !o.geometry) return;
    const t = geometryTris(o.geometry);
    meshes.push({ mesh: o, tris: t });
    total += t;
  });
  if (total > targetTris && meshes.length) {
    const ratio = targetTris / total;
    for (const { mesh, tris } of meshes) {
      const want = Math.max(80, Math.round(tris * ratio));
      if (want >= tris * 0.96) continue;
      const next = simplifyGeometryQEM(mesh.geometry, want);
      if (next && next !== mesh.geometry) {
        mesh.geometry.dispose();
        mesh.geometry = next;
      }
    }
  }
  return countObjectTris(root);
}
/** Downscale PBR maps in-place so phone texture memory stays inside the Gold budget. */
export function downscaleObjectMaps(root, maxSize = 512) {
  if (!root || typeof document === 'undefined') return root;
  const seen = new Set();
  root.traverse((o) => {
    if (!o.isMesh || !o.material) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of mats) {
      if (!m) continue;
      for (const key of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'aoMap']) {
        const tex = m[key];
        if (!tex || seen.has(tex.uuid) || !tex.image) continue;
        seen.add(tex.uuid);
        const w = tex.image.width || tex.image.videoWidth || 0;
        const h = tex.image.height || tex.image.videoHeight || 0;
        if (!w || !h || (w <= maxSize && h <= maxSize)) continue;
        try {
          const scale = maxSize / Math.max(w, h);
          const cw = Math.max(1, Math.round(w * scale));
          const ch = Math.max(1, Math.round(h * scale));
          const canvas = document.createElement('canvas');
          canvas.width = cw;
          canvas.height = ch;
          const g = canvas.getContext('2d');
          g.drawImage(tex.image, 0, 0, cw, ch);
          tex.image = canvas;
          tex.needsUpdate = true;
        } catch (err) {
          console.error('[floor027] texture downscale failed', key, err);
        }
      }
    }
  });
  return root;
}

