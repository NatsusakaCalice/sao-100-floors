import { Front } from './front.js';
import { T, thrift } from './kit.js';
import { sparse, ladder, laddered } from './sparse.js';
import { proxies } from './proxy.js';

// 全場固定擺設的繪製總管。搭建時每棟樓、每個攤位各自成批，直接畫要上千道指令。
// 這裡把同形狀、同材質的實例集中到共用的池子裡，逐個檢查後只放進看得到的，一次畫完。
// 原來的批次保留完整資料供間接光取樣，自己不再上畫面。走到哪裡都是同一套規則。
// 陰影用另一組只分形狀的池子，畫到哪一圈就換上那一圈照得到的名單。
const TURN = Math.cos((6 * Math.PI) / 180),
  STRIDE = 1.5,
  PIXELS = 0.3,
  // 多一次繪製大約等於多算這麼多頂點。
  CALL = 6000;

// 街坊或小動物換過網格時加一，下一幀重新挑選。
// veil 標出已換成近景店面的路段，遠景門面在那一段讓位。
// detail 只代表腳邊街區換了遠近版本，陰影可以分幾幀補畫。busy 表示還有擺設等著搭建。
// frame 每畫一次加一，同一幀裡的主畫面和陰影共用一份清點結果。
export const scenery = { revision: 0, detail: 0, frame: 0, busy: false, veil: null };
const veiled = (c, { a, side }, veil) => {
  if (!veil || veil.a !== a || (veil.side && veil.side !== side)) return false;
  const d = c.x * Math.sin(a) - c.z * Math.cos(a),
    house = 150 + 22.3 * Math.round((d - 150) / 22.3);
  return Math.abs(house - veil.r) <= 50;
};
const IDENTITY = new T.Matrix4();
// 建築群只有平移和繞豎軸的轉動時，記下位置與轉角，磚縫木紋仍按原來的方向排。
// 沒帶這項資料的網格，著色器讀到的預設值是 (0,0,0,1)，正好代表原地不轉。
function frameOf(matrix) {
  const e = matrix.elements;
  const upright = Math.abs(e[5] - 1) < 1e-5 && Math.abs(e[1]) + Math.abs(e[4]) + Math.abs(e[6]) + Math.abs(e[9]) < 1e-5;
  if (!upright || Math.abs(Math.hypot(e[0], e[2]) - 1) > 1e-5 || e[0] * e[10] - e[8] * e[2] < 0) return null;
  return [e[12], e[13], e[14], 1 + Math.atan2(e[8], e[0])];
}
export function instanceCulling(scene) {
  const books = new WeakMap(),
    pools = new Map(),
    shadePools = new Map(),
    shells = new Map(),
    root = new T.Group();
  root.name = 'floor43_pools';
  root.matrixWorldAutoUpdate = false;
  scene.add(root);
  const eye = new T.PerspectiveCamera(),
    view = new T.Frustum(),
    vp = new T.Matrix4(),
    m = new T.Matrix4(),
    ball = new T.Sphere();
  const at = new T.Vector3(1e9, 0, 0),
    way = new T.Vector3(),
    apex = new T.Vector3(),
    axis = new T.Vector3(),
    ray = new T.Vector3(),
    look = new T.Vector3();
  let lens = '',
    revision = '',
    pace = 0,
    calls = 0,
    STEP = STRIDE,
    serial = 0,
    round = 0;
  const sides = new Float64Array(24);

  function hullOf(s) {
    const lo = [Infinity, Infinity, Infinity],
      hi = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < s.length; i += 4)
      for (let k = 0; k < 3; k++) {
        lo[k] = Math.min(lo[k], s[i + k] - s[i + 3]);
        hi[k] = Math.max(hi[k], s[i + k] + s[i + 3]);
      }
    return new T.Box3(new T.Vector3(...lo), new T.Vector3(...hi));
  }
  // 頂點資料相同就是同一個形狀，各批的外殼不同沒有關係。
  const ids = new WeakMap();
  const idOf = (o) => ids.get(o) ?? (ids.set(o, ++serial), serial);
  const shapeOf = (geo) => idOf(geo.attributes.position) + '.' + (geo.index ? idOf(geo.index) : 0);

  function book(mesh) {
    if (books.has(mesh)) return books.get(mesh);
    const { geometry: geo, material } = mesh,
      { matrix, color } = mesh.userData.whole ?? { matrix: mesh.instanceMatrix.array, color: mesh.instanceColor?.array };
    // 大樹、岩壁的深度預繪與顏色共用同一批可見實例。動態物件仍自行管理。
    const layered = mesh.children.length === 1 && mesh.children[0] instanceof Front && material.userData?.local;
    const usable =
      !mesh.userData.live && mesh.frustumCulled && !mesh.morphTexture && !geo.isInstancedBufferGeometry && !Array.isArray(material) && (!mesh.children.length || layered);
    if (!usable) {
      books.set(mesh, null);
      return null;
    }
    if (!geo.boundingSphere) geo.computeBoundingSphere();
    mesh.updateWorldMatrix(true, false);
    const total = mesh.userData.whole ? matrix.length / 16 : mesh.count,
      spheres = new Float32Array(total * 4),
      world = new Float32Array(total * 16),
      // 每個實例第二長的半邊，也就是截面有多粗。
      girth = new Float32Array(total);
    if (!geo.boundingBox) geo.computeBoundingBox();
    const half = geo.boundingBox.getSize(new T.Vector3()).toArray();
    for (let i = 0; i < total; i++) {
      m.fromArray(matrix, i * 16).premultiply(mesh.matrixWorld).toArray(world, i * 16);
      ball.copy(geo.boundingSphere).applyMatrix4(m);
      spheres[i * 4] = ball.center.x;
      spheres[i * 4 + 1] = ball.center.y;
      spheres[i * 4 + 2] = ball.center.z;
      spheres[i * 4 + 3] = ball.radius;
      const e = m.elements,
        [u, v, w] = [0, 4, 8].map((k, n) => (half[n] / 2) * Math.hypot(e[k], e[k + 1], e[k + 2]));
      girth[i] = u + v + w - Math.max(u, v, w) - Math.min(u, v, w);
    }
    const frame = frameOf(mesh.matrixWorld),
      // 透明物要按前後排序。紋理跟著自身座標走又沒有另外處理的材質，也留在原來的座標裡。
      merge = !material.transparent && !material.userData.local && (frame || !material.userData.framed);
    const b = {
      total,
      spheres,
      girth,
      world,
      local: merge ? null : matrix.slice(0, total * 16),
      color: color?.slice(0, total * 3),
      frame,
      id: serial + 1,
      mask: mesh.userData.span?.far ? 1 : mesh.layers.mask,
      hull: hullOf(spheres),
      big: spheres.reduce((most, v, i) => (i % 4 === 3 && v > most ? v : most), 0),
      pool: null,
      levels: [],
      cast: null,
    };
    // 間接光取樣用寬鬆的外殼先排除遠處的整批。
    mesh.userData.hull = b.hull.clone().expandByScalar(b.big * 2.1 + 0.1);
    // 編號連續排下去，名單只存編號就能比對有沒有變。
    serial += total + 1;
    const key = [
      merge ? '' : mesh.uuid,
      material.uuid,
      !!color,
      mesh.receiveShadow,
      mesh.renderOrder,
      b.mask,
    ].join();
    b.pool = poolFor(shapeOf(geo) + '/' + key, geo, mesh, merge, !!color);
    b.pool.room += total;
    b.key = key;
    grade(b, mesh);
    // 換到池子裡以後，原來的批次不再直接上畫面。
    mesh.layers.mask = 0;
    books.set(mesh, b);
    return b;
  }
  // 遠看時換用的各級形狀。精簡面要花時間算，開場前先不等，之後由 refine 補上。
  const owed = new Map();
  let hurried = true;
  function grade(b, mesh) {
    const { geometry: geo, material } = mesh,
      tinted = b.pool.tinted;
    b.levels = [];
    if (!b.pool.merge) return;
    const plain = thrift.get(geo.attributes.position),
      leafy = plain ? [] : sparse(geo, material),
      wait = hurried && !leafy.length && !plain && !laddered(geo);
    if (wait) {
      const id = shapeOf(geo);
      if (!owed.has(id)) owed.set(id, { geo, meshes: [] });
      owed.get(id).meshes.push(mesh);
    }
    for (const { geo: far, px, thin = false } of leafy.length ? leafy : [...proxies(geo), ...(plain ? [plain] : wait ? [] : ladder(geo))]) {
      const pool = poolFor(shapeOf(far) + '/' + b.key, far, mesh, true, tinted);
      pool.room += b.total;
      b.levels.push({ pool, px, thin });
      pool.owners.add(b.pool);
    }
    // 由細到粗排好，數量太少的一級併回較細的一級。
    b.pool.kin = [b.pool, ...b.levels.map((l) => l.pool).reverse()];
  }
  // 開場以後每次補一種形狀，每次幾毫秒。
  async function refine() {
    hurried = false;
    for (const [id, { geo, meshes }] of owed) {
      owed.delete(id);
      ladder(geo);
      for (const mesh of meshes) if (books.get(mesh)) grade(books.get(mesh), mesh);
      await new Promise((next) => setTimeout(next, 24));
    }
    lens = '';
  }
  // 畫一次要算幾個頂點。精簡面只換索引，實際用到的頂點較少，以三角面數為上限。
  const weigh = (geo) => Math.min(geo.attributes.position.count, (geo.index ?? geo.attributes.position).count);
  function poolFor(key, geo, source, merge, tinted) {
    if (pools.has(key)) return pools.get(key);
    const own = new T.BufferGeometry();
    Object.assign(own.attributes, geo.attributes);
    own.index = geo.index;
    own.boundingSphere = geo.boundingSphere;
    const mesh = new T.InstancedMesh(own, source.material, 0);
    mesh.name = source.name;
    mesh.receiveShadow = source.receiveShadow;
    mesh.renderOrder = source.renderOrder;
    mesh.frustumCulled = false;
    mesh.matrixAutoUpdate = mesh.matrixWorldAutoUpdate = false;
    if (!merge) mesh.matrixWorld.copy(source.matrixWorld);
    // 間接光只認原件。
    mesh.userData.live = mesh.userData.lively = true;
    mesh.layers.mask = 0;
    if (source.children[0] instanceof Front) {
      const depth = new Front(mesh);
      depth.matrixAutoUpdate = depth.matrixWorldAutoUpdate = false;
      depth.matrixWorld.copy(mesh.matrixWorld);
      mesh.add(depth);
    }
    root.add(mesh);
    const pool = { key, mesh, merge, tinted, framed: merge && !!source.material.userData.framed, room: 0, size: 0, shown: new Int32Array(0), have: 0, list: new Int32Array(64), n: 0, weight: weigh(geo), owners: new Set(), kin: null, order: [], used: 0, echo: false };
    pools.set(key, pool);
    return pool;
  }
  // 影子只看外形。不鏤空的東西共用一種材質，同形狀的全部併成一次繪製。
  function castFor(b, mesh) {
    if (b.cast) return b.cast;
    const { material, geometry: geo } = mesh,
      cut = material.alphaTest > 0,
      side = material.shadowSide ?? material.side,
      key = shapeOf(geo) + '/' + (mesh.customDepthMaterial?.uuid ?? (cut ? material.uuid : 'side' + side));
    if (!shadePools.has(key)) {
      if (!shells.has(side)) shells.set(side, new T.MeshBasicMaterial({ side }));
      const own = new T.BufferGeometry();
      Object.assign(own.attributes, geo.attributes);
      own.index = geo.index;
      const body = new T.InstancedMesh(own, cut ? material : shells.get(side), 0);
      body.name = 'shade';
      body.customDepthMaterial = mesh.customDepthMaterial;
      body.castShadow = true;
      body.frustumCulled = false;
      body.matrixAutoUpdate = body.matrixWorldAutoUpdate = false;
      body.userData.live = body.userData.lively = true;
      body.layers.mask = 0;
      root.add(body);
      shadePools.set(key, { key, mesh: body, merge: true, tinted: false, framed: false, room: 0, size: 0, shown: new Int32Array(0), have: 0, list: new Int32Array(64), n: 0, weight: weigh(geo), owners: new Set(), kin: null, order: [], used: 0 });
    }
    b.cast = shadePools.get(key);
    b.cast.room += b.total;
    return b.cast;
  }
  function grow(pool) {
    const { mesh } = pool,
      n = Math.max(pool.n, Math.min(pool.room, Math.ceil(pool.n * 1.6) + 8)),
      fresh = (size) => new T.InstancedBufferAttribute(new Float32Array(n * size), size).setUsage(T.DynamicDrawUsage);
    mesh.dispose();
    mesh.instanceMatrix = fresh(16);
    if (mesh.children[0] instanceof Front) mesh.children[0].instanceMatrix = mesh.instanceMatrix;
    if (pool.tinted) mesh.instanceColor = fresh(3);
    if (pool.framed) mesh.geometry.setAttribute('frame', fresh(4));
    pool.size = n;
  }
  function write(pool) {
    const { mesh, list, shown, n, have } = pool;
    mesh.layers.mask = n ? pool.mask ?? 1 : 0;
    mesh.count = n;
    // 前面沒變的不重寫，只補後半段。
    const same = Math.min(n, have);
    let first = 0;
    while (first < same && list[first] === shown[first]) first++;
    if (n) pool.used = round;
    // 兩張名單輪流用，這一張下次拿來比對。
    pool.list = shown;
    pool.shown = list;
    pool.have = n;
    if (first === n) return;
    if (n > pool.size) {
      grow(pool);
      first = 0;
    }
    const to = mesh.instanceMatrix.array,
      hue = mesh.instanceColor?.array,
      frame = pool.framed ? mesh.geometry.attributes.frame : null;
    let end = n;
    if (n === have && first > 0)
      while (end > first && list[end - 1] === shown[end - 1]) end--;
    let b = null;
    for (let i = first, slot = 0; i < end; i++) {
      // 名單按批次排列，換批時才查一次。
      while (!b || list[i] < b.id || list[i] >= b.id + b.total) b = pool.order[slot++];
      const from = b.local && !pool.merge ? b.local : b.world,
        j = (list[i] - b.id) * 16;
      for (let k = 0; k < 16; k++) to[i * 16 + k] = from[j + k];
      if (hue) for (let k = 0; k < 3; k++) hue[i * 3 + k] = b.color[(list[i] - b.id) * 3 + k];
      if (frame) for (let k = 0; k < 4; k++) frame.array[i * 4 + k] = b.frame[k];
    }
    for (const attr of [mesh.instanceMatrix, mesh.instanceColor, frame]) {
      if (!attr) continue;
      const begin = Math.min(first * attr.itemSize, attr.updateRanges[0]?.start ?? Infinity);
      const stop = attr.updateRanges.length ? n : end;
      attr.clearUpdateRanges();
      attr.addUpdateRange(begin, stop * attr.itemSize - begin);
      attr.needsUpdate = true;
    }
  }
  // 同一組裡同色的管線併成一個網格。原件留著供間接光取樣。
  function weld() {
    const sets = new Map();
    scene.traverse((o) => {
      if (!o.userData.weld) return;
      const key = o.parent.uuid + o.material.uuid;
      if (!sets.has(key)) sets.set(key, []);
      sets.get(key).push(o);
    });
    for (const list of sets.values()) {
      for (const o of list) o.userData.weld = false;
      if (list.length < 2) continue;
      const names = ['position', 'normal', 'uv'],
        count = list.reduce((n, o) => n + o.geometry.attributes.position.count, 0),
        geo = new T.BufferGeometry(),
        index = [];
      for (const name of names) {
        const size = name === 'uv' ? 2 : 3,
          to = new Float32Array(count * size);
        let at = 0;
        for (const o of list) {
          o.updateMatrix();
          const from = o.geometry.attributes[name].clone();
          if (name === 'position') from.applyMatrix4(o.matrix);
          if (name === 'normal') from.applyNormalMatrix(new T.Matrix3().getNormalMatrix(o.matrix));
          to.set(from.array, at);
          at += from.array.length;
        }
        geo.setAttribute(name, new T.BufferAttribute(to, size));
      }
      let base = 0;
      for (const o of list) {
        for (const i of o.geometry.index.array) index.push(base + i);
        base += o.geometry.attributes.position.count;
      }
      geo.setIndex(index);
      const whole = new T.Mesh(geo, list[0].material);
      whole.castShadow = whole.receiveShadow = whole.userData.lively = whole.userData.privateGeo = true;
      whole.layers.mask = list[0].layers.mask;
      list[0].parent.add(whole);
      for (const o of list) {
        o.layers.mask = 0;
        o.castShadow = false;
      }
    }
  }
  // 看得見的實例批次。一幀清點一次。
  let roll = [],
    counted = -1;
  function roster() {
    if (counted === scenery.frame) return roll;
    counted = scenery.frame;
    roll = [];
    scene.traverseVisible((o) => o.isInstancedMesh && o.parent !== root && roll.push(o));
    return roll;
  }
  const contains = (frustum, { min, max }) =>
    frustum.planes.every(
      ({ normal: n, constant }) =>
        n.x * (n.x > 0 ? min.x : max.x) + n.y * (n.y > 0 ? min.y : max.y) + n.z * (n.z > 0 ? min.z : max.z) + constant >= 0,
    );
  // 六個面攤成一排數字，逐件判斷時不必經過物件。
  const touches = ({ min, max }, pad) => {
    for (let p = 0; p < 24; p += 4) {
      const a = sides[p],
        b = sides[p + 1],
        c = sides[p + 2];
      if (a * (a > 0 ? max.x + pad : min.x - pad) + b * (b > 0 ? max.y + pad : min.y - pad) + c * (c > 0 ? max.z + pad : min.z - pad) + sides[p + 3] < 0) return false;
    }
    return true;
  };
  const within = (x, y, z, r) => {
    for (let p = 0; p < 24; p += 4) if (sides[p] * x + sides[p + 1] * y + sides[p + 2] * z + sides[p + 3] < -r) return false;
    return true;
  };
  const open = (set) => {
    for (const pool of set.values()) {
      pool.n = 0;
      pool.order.length = 0;
      pool.echo = false;
    }
  };
  // 久未使用的池子收掉。街坊重建後，換下來的形狀和材質不再佔記憶體。
  function sweep(set) {
    for (const [key, pool] of set) {
      if (pool.n || round - pool.used < 400) continue;
      const { mesh } = pool,
        { geometry: geo } = mesh;
      root.remove(mesh);
      mesh.dispose();
      // 頂點資料是大家共用的，先拆下來才能丟掉外殼。
      for (const name of Object.keys(geo.attributes)) if (name !== 'frame') delete geo.attributes[name];
      geo.index = null;
      geo.dispose();
      set.delete(key);
      pool.gone = true;
    }
  }
  const enter = (pool, b, id) => {
    const { order } = pool;
    if (order.length === 0 || order[order.length - 1] !== b) order.push(b);
    if (pool.n >= pool.list.length) {
      const wider = new Int32Array(Math.max(64, pool.n * 2));
      wider.set(pool.list);
      pool.list = wider;
    }
    pool.list[pool.n++] = id;
  };
  // 分了級以後，有些級只剩幾件。多畫幾千個面比多一次繪製便宜，就併過去。
  function gather(kin) {
    for (let i = kin.length - 1; i > 0; i--) {
      const from = kin[i];
      if (!from.n || from.owners.size > 1) continue;
      let k = i - 1;
      while (k >= 0 && !kin[k].n) k--;
      if (k < 0 || kin[k].owners.size > 1 || from.n * (kin[k].weight - from.weight) > CALL) continue;
      const to = kin[k], size = to.n + from.n;
      if (size > to.list.length) {
        const grown = new Int32Array(Math.max(size, to.list.length * 2));
        grown.set(to.list);
        to.list = grown;
      }
      to.list.set(from.list.subarray(0, from.n), to.n);
      to.n = size;
      to.order.push(...from.order);
      to.echo ||= from.echo;
      from.n = 0;
      from.order.length = 0;
      from.echo = false;
    }
  }
  // mirrorY 為反射面高度，沒有倒影時傳 null。
  // above 是俯瞰。鏡頭每次移動很遠，容許的誤差隨高度放大。
  function update(camera, height, mirrorY, above = false) {
    camera.getWorldDirection(look);
    const optic = [camera.fov, camera.aspect, camera.zoom, camera.far, height, mirrorY, above].join();
    calls++;
    const stamp = scenery.revision + '/' + scenery.detail;
    const settled =
      lens === optic &&
      revision === stamp &&
      at.distanceTo(camera.position) < STEP &&
      way.dot(look) > TURN;
    if (settled) return false;
    round++;
    lens = optic;
    if (revision !== stamp) weld();
    revision = stamp;
    // 走得快時放寬容許的位移，不必每幀重新挑選。
    pace = Math.min(1, at.distanceTo(camera.position) / Math.max(1, calls));
    calls = 0;
    at.copy(camera.position);
    way.copy(look);

    STEP = above ? Math.max(STRIDE, at.y * 0.03) : Math.max(STRIDE, Math.min(7, pace * 14));
    const half = Math.atan(Math.tan((camera.fov * Math.PI) / 360) / camera.zoom);
    eye.copy(camera, false);
    eye.clearViewOffset();
    eye.zoom = 1;
    eye.fov = Math.min(150, (half * 360) / Math.PI + 16);
    eye.updateProjectionMatrix();
    eye.updateMatrixWorld();
    view.setFromProjectionMatrix(vp.multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse));
    view.planes.forEach(({ normal: n, constant }, i) => sides.set([n.x, n.y, n.z, constant], i * 4));
    // 倒影只出現在圓台上。從水面下的倒影鏡頭看，穿不過圓台的物件不必畫。
    apex.copy(at);
    if (mirrorY !== null) apex.y = 2 * mirrorY - at.y;
    axis.set(0, mirrorY ?? 0, 0).sub(apex);
    const reach = axis.length(),
      wide = reach > 4.6 + STEP ? Math.asin((4.6 + STEP) / reach) + 0.06 : Math.PI;
    axis.normalize();
    const pixel = Math.tan(half) / (height / 2),
      smallest = PIXELS * pixel;

    open(pools);
    for (const mesh of roster()) {
      // 白天不亮的燈光不清點。
      if (mesh.userData.lively === true && !mesh.userData.span || mesh.material.visible === false) continue;
      let b = book(mesh);
      if (!b) continue;
      if (b.pool.gone || b.levels.some((l) => l.pool.gone)) {
        books.delete(mesh);
        mesh.layers.mask = b.mask;
        b = book(mesh);
      }
      const s = b.spheres,
        { pool, levels } = b,
        absent = mesh.userData.absent,
        mirrored = mirrorY !== null && (b.mask & 4) > 0,
        { near = Infinity, far = 0 } = mesh.userData.span ?? {};
      pool.mask = pool.mask & 4 ? pool.mask : b.mask & ~4;
      for (const { pool: far } of levels) far.mask = far.mask & 4 ? far.mask : b.mask & ~4;
      if (!mirrored && (!touches(b.hull, STEP) || b.big < (b.hull.distanceToPoint(at) - STEP) * smallest)) continue;
      const all = !mirrored && contains(view, b.hull);
      const facade = mesh.userData.facade;
      for (let i = 0, k = 0; i < b.total; i++, k += 4) {
        if (absent?.[i]) continue;
        const x = s[k],
          y = s[k + 1],
          z = s[k + 2],
          r = s[k + 3],
          off = Math.sqrt((x - at.x) ** 2 + (y - at.y) ** 2 + (z - at.z) ** 2),
          d = off - r - STEP;
        // 遠近各畫一份，不重複也不遺漏。
        if (off > near || off <= far || r < d * smallest) continue;
        let seen = false;
        if (mirrored) {
          ray.set(x, y, z).sub(apex);
          const gap = ray.length();
          seen = gap <= r + STEP || Math.acos(ray.dot(axis) / gap) < wide + Math.asin((r + STEP) / gap);
        }
        if (!all && !within(x, y, z, r + STEP)) {
          if (!seen || !within(x, 2 * mirrorY - y, z, r + STEP)) continue;
        }
        if (facade && veiled(ball.center.set(x, y, z), facade, scenery.veil)) continue;
        let to = pool;
        for (const level of levels)
          if ((level.thin ? b.girth[i] : r) < d * pixel * level.px) {
            to = level.pool;
            break;
          }
        to.echo ||= seen;
        enter(to, b, b.id + i);
      }
    }
    for (const { kin } of pools.values()) if (kin) gather(kin);
    for (const pool of pools.values()) {
      pool.mask = pool.echo ? pool.mask | 4 : (pool.mask ?? 1) & ~4;
      write(pool);
      pool.mask &= ~4;
    }
    if (round % 120 === 0) {
      sweep(pools);
      sweep(shadePools);
    }
    return true;
  }
  // 換上這一圈陰影照得到的名單。least 是一格陰影的大小，更小的東西投不出影子。
  // 近處兩圈用原件，遠處兩圈用輕量網格。
  function shade(frustum, ring, least) {
    const coarse = ring > 1;
    open(shadePools);
    for (const mesh of roster()) {
      if (mesh.material.visible === false) continue;
      const span = mesh.userData.span;
      if (!(span?.casts ?? mesh.castShadow) || mesh.userData.live) continue;
      let b = book(mesh);
      if (!b || (span && !!span.far !== coarse) || b.big < least || !frustum.intersectsBox(b.hull)) continue;
      if (b.cast?.gone) b.cast = null;
      const s = b.spheres,
        absent = mesh.userData.absent,
        facade = mesh.userData.facade,
        pool = castFor(b, mesh),
        all = contains(frustum, b.hull);
      for (let i = 0; i < b.total; i++) {
        const r = s[i * 4 + 3];
        if (r < least || absent?.[i]) continue;
        ball.center.set(s[i * 4], s[i * 4 + 1], s[i * 4 + 2]);
        if (facade && veiled(ball.center, facade, scenery.veil)) continue;
        ball.radius = r;
        if (all || frustum.intersectsSphere(ball)) enter(pool, b, b.id + i);
      }
    }
    for (const pool of shadePools.values()) write(pool);
  }
  // 陰影畫完，影子用的池子收起來。
  function lit() {
    for (const pool of shadePools.values()) pool.mesh.layers.mask = 0;
  }
  // 開場前趁等待編譯時先清點，第一幀就不必一口氣做完。
  async function ahead(alive = () => true) {
    let since = performance.now();
    for (const mesh of roster().slice()) {
      if (mesh.material.visible === false) continue;
      const b = book(mesh);
      if (b && !mesh.userData.live && (mesh.userData.span?.casts ?? mesh.castShadow)) castFor(b, mesh);
      if (performance.now() - since < 12) continue;
      await new Promise((next) => setTimeout(next));
      if (!alive()) return;
      since = performance.now();
    }
  }
  return { update, shade, lit, ahead, refine, pools, shadePools };
}
