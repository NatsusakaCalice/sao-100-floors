// 五境中景的花叢。近處二十多公尺是一株一株的花，再遠換成一叢一叢的薄片，一直鋪到近百公尺外，走過去才不會一路冒出花來。
import { T, tau, sin, cos, random } from './kit.js';
import { hash } from './field-plan.js';
import { bed, planting, profiles, region, thin } from './realm-plan.js';
import { realmFloor } from './wild.js';
import { shore } from './lava-plan.js';
import { clearing, sparse } from './quarry-plan.js';
import { clearway as railway } from './rail-plan.js';
import { breeze, currentGLSL, flow } from './petal-drift.js';
import { clock } from './field-events.js';
import { culled, fieldEye } from './bloom.js';
import { swathe } from './reach-plan.js';

const SPACING = 1.5,
  MOST = 6000,
  RING = 256;
// 一叢十來朵，花形照那一境的花：穗花是兩片交叉的細菱形，其他是五瓣。底下帶幾片葉子。
function tuft(i) {
  const pos = [],
    kind = [],
    mood = [],
    idx = [],
    rng = random(811 + i * 37),
    spike = profiles[i][6] === 1,
    afloat = i === 1,
    tall = profiles[i][7];
  const pt = (x, y, z, k, m) => (pos.push(x, y, z), kind.push(k), mood.push(m), pos.length / 3 - 1);
  for (let j = 0; j < 12; j++) {
    const x = ((j % 4) + rng()) * 0.42 - 0.84,
      z = (Math.floor(j / 4) + rng()) * 0.54 - 0.81,
      h = afloat ? 0.13 + 0.05 * rng() : (spike ? 0.34 : 0.3) * tall * (0.75 + 0.5 * rng()),
      a = rng() * tau,
      m = rng();
    if (!afloat) {
      const v = pt(x - 0.02 * cos(a), -0.06, z + 0.02 * sin(a), 0, 0.3);
      pt(x + 0.02 * cos(a), -0.06, z - 0.02 * sin(a), 0, 0.3);
      pt(x, h, z, 0, 0.9);
      idx.push(v, v + 1, v + 2);
    }
    // 兩片葉子往外彎。浮在水上的是貼著水面的圓葉。
    for (let q = 0; q < 2; q++) {
      const b = a + q * 2.6,
        l = (afloat ? 0.2 : 0.17) * (0.8 + 0.5 * rng()),
        w = afloat ? 0.15 : 0.035,
        y = afloat ? 0.03 : h * 0.55,
        k = pt(x, afloat ? 0.03 : -0.02, z, 0, 0.4);
      pt(x + l * 0.55 * sin(b) + w * cos(b), y, z + l * 0.55 * cos(b) - w * sin(b), 0, 0.8);
      pt(x + l * 0.55 * sin(b) - w * cos(b), y, z + l * 0.55 * cos(b) + w * sin(b), 0, 0.7);
      pt(x + l * sin(b), afloat ? 0.03 : h * 0.72, z + l * cos(b), 0, 1);
      idx.push(k, k + 1, k + 2, k + 2, k + 1, k + 3);
    }
    if (spike) {
      const up = 0.24 + 0.14 * rng(),
        w = 0.036 + 0.016 * rng();
      for (const b of [a, a + tau / 4]) {
        const k = pt(x, h - 0.03, z, 1, m);
        pt(x + w * sin(b), h + up * 0.27, z + w * cos(b), 1, m);
        pt(x - w * sin(b), h + up * 0.33, z - w * cos(b), 1, m);
        pt(x, h + up, z, 1, m * 0.8);
        idx.push(k, k + 1, k + 2, k + 2, k + 1, k + 3);
      }
    } else {
      const w = (afloat ? 0.1 : 0.06) + 0.035 * rng(),
        k = pt(x, h - 0.012, z, 1, m * 0.6);
      for (let q = 0; q < 5; q++) {
        const b = (tau * q) / 5 + a;
        pt(x + w * sin(b), h + 0.028 * sin(q * 7 + j), z + w * cos(b), 1, m);
        idx.push(k, k + 1 + q, k + 1 + ((q + 1) % 5));
      }
    }
  }
  const geo = new T.InstancedBufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new T.Float32BufferAttribute(pos.map((_, k) => +(k % 3 === 1)), 3));
  geo.setAttribute('organ', new T.Float32BufferAttribute(kind, 1));
  geo.setAttribute('mood', new T.Float32BufferAttribute(mood, 1));
  geo.setIndex(idx);
  return geo;
}
function cloth(i) {
  const m = new T.MeshLambertMaterial({ side: T.DoubleSide }),
    hue = (k) => ({ value: new T.Color(profiles[i][k]) });
  const edge = { value: new T.Vector4() };
  m.userData.edge = edge;
  m.customProgramCacheKey = () => 'realm-drift-' + i;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { gardenTime: clock, breeze, flow, fieldEye, edge, hue: hue(3), paleHue: hue(4), deepHue: hue(5) });
    s.vertexShader =
      currentGLSL +
      `attribute vec4 plot;attribute vec2 gene;attribute float organ,mood;uniform vec3 fieldEye,hue,paleHue,deepHue;uniform vec4 edge;varying vec3 vTone;varying float vPetal;
` +
      s.vertexShader.replace('#include <beginnormal_vertex>', 'vec3 objectNormal=vec3(0.,1.,0.);').replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
 vec2 w=plot.xz;float d=distance(w,fieldEye.xz),show=smoothstep(edge.x,edge.y,d)*(1.-smoothstep(edge.z,edge.w,d));
 float a=gene.x*6.283185,c=cos(a),n=sin(a);transformed.xz=mat2(c,-n,n,c)*transformed.xz;
 // 每一朵自己進場，先後差一點，不會整叢一起站起來。
 float own=clamp(show*1.6-.6*fract(mood*7.3+gene.x*3.1),0.,1.);
 vec2 slope=(vec2(mod(plot.w,256.),floor(plot.w/256.))-128.)/96.;
 float y=position.y*own*(.78+.5*gene.y);transformed.y=y-.16*(1.-own)+dot(slope,transformed.xz);
 transformed.xz+=y*vec2(.21,-.107)*${i === 1 ? '0.' : 'current(w+transformed.xz)'};
 ${i === 1 ? 'transformed.y+=.019+.018*sin(gardenTime*2.+plot.z*2.+plot.x*.81);' : ''}
 if(own<=0.)transformed*=0.;
 transformed+=plot.xyz;
 float q=fract(mood*3.7+gene.y);vec3 bloom=mix(hue,mix(deepHue,paleHue,step(.5,q)),.8*abs(2.*q-1.));
 vTone=organ>.5?bloom*(.78+.32*mood):mix(vec3(.10,.135,.035),vec3(.26,.34,.10),mood)${i === 1 ? '*vec3(.35,.8,.8)' : ''};vPetal=organ;`,
      );
    s.fragmentShader =
      'varying vec3 vTone;varying float vPetal;\n' +
      s.fragmentShader
        .replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb*=vTone;')
        .replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;')
        .replace('#include <opaque_fragment>', `outgoingLight+=diffuseColor.rgb*vPetal*${i === 3 ? '1.08' : i === 1 ? '.39' : '.16'};\n #include <opaque_fragment>`);
  };
  return m;
}

// 這一點長不長花叢。和單株的花同一條規則，少了每株自己的籤。
function grows(i, x, r) {
  if (!region(i, x, r, 1)) return false;
  if (i === 0 && railway(x, r, 1)) return false;
  if (i === 2 && thin(x, r, 0.4)) return false;
  if (i === 3 && shore(x, r) < 1.6) return false;
  if (i === 4 && (clearing(x, r) || sparse(x, r, 0.35))) return false;
  return true;
}

export function createDrifts(parent) {
  const sets = new Map(),
    plot = new T.InstancedBufferAttribute(new Float32Array(MOST * 4), 4).setUsage(T.DynamicDrawUsage),
    gene = new T.InstancedBufferAttribute(new Uint8Array(MOST * 2), 2, true).setUsage(T.DynamicDrawUsage),
    // 算過的格子留著，轉身和來回走時不重算。每格是 x、高度、-r、坡度、兩個籤，最後一個記有沒有花。
    tags = new Float64Array(RING * RING),
    cells = new Float32Array(RING * RING * 7);
  let mesh = null,
    last = -1,
    seed = null,
    ox = Infinity,
    or = 0,
    lean = null;
  const dress = (i) => {
    if (sets.has(i)) return sets.get(i);
    const geo = tuft(i);
    geo.setAttribute('plot', plot);
    geo.setAttribute('gene', gene);
    const m = new T.Mesh(geo, cloth(i));
    m.name = 'realm-drift-' + i;
    m.frustumCulled = false;
    m.receiveShadow = false;
    sets.set(i, m);
    return m;
  };
  function look(i, u, v) {
    const k = ((u & (RING - 1)) * RING + (v & (RING - 1))) | 0,
      o = k * 7,
      tag = (u + 20000) * 65536 + (v + 20000) + 1;
    if (tags[k] === tag) return o;
    tags[k] = tag;
    const n = hash(u, v, planting[i].seed + 733 + i),
      x = (u + 0.08 + (0.84 * (n & 255)) / 255) * SPACING,
      r = (v + 0.08 + (0.84 * ((n >>> 8) & 255)) / 255) * SPACING;
    cells[o + 6] = 0;
    // 花帶濃的地方一叢挨一叢，淡的地方偶爾一叢。
    if (!grows(i, x, r) || ((n >>> 16) & 255) / 256 > bed(i, x, r) * planting[i].density * 1.25) return o;
    const h = realmFloor(i, x, r),
      steep = i === 1 ? 0 : Math.hypot(realmFloor(i, x + 0.7, r) - h, realmFloor(i, x, r - 0.7) - h) / 0.7;
    // 陡壁上站不住花。
    if (steep > 0.95) return o;
    const axis = (q) => Math.min(255, Math.max(0, Math.round(q * 96 + 128)));
    cells[o] = x;
    cells[o + 1] = h;
    cells[o + 2] = -r;
    cells[o + 3] = i === 1 ? 32896 : axis((realmFloor(i, x + 0.7, r) - h) / 0.7) + 256 * axis((realmFloor(i, x, r - 0.7) - h) / 0.7);
    cells[o + 4] = (n >>> 24) & 255;
    cells[o + 5] = (n >>> 4) & 255;
    cells[o + 6] = 1;
    return o;
  }
  return {
    understudy: (i, where) => {
      const m = dress(i).clone(),
        g = new T.Group();
      m.geometry = m.geometry.clone();
      m.geometry.instanceCount = 1;
      m.userData.where = where;
      g.add(m);
      return g;
    },
    update(i, x, r, budget, view, fresh) {
      if (i !== last) {
        if (mesh) parent.remove(mesh);
        mesh = dress(i);
        parent.add(mesh);
      }
      const o = swathe.realm(budget);
      if (!fresh && i === last && Math.hypot(x - ox, r - or) < o.step) return mesh.geometry.instanceCount;
      if (i !== last || seed !== planting[i].seed || lean !== planting[i].density) tags.fill(0);
      last = i;
      seed = planting[i].seed;
      lean = planting[i].density;
      ox = x;
      or = r;
      mesh.material.userData.edge.value.set(o.near, o.near + o.blend, o.far - o.step - o.fall, o.far - o.step);
      const R = Math.ceil(o.far / SPACING),
        a = Math.floor(x / SPACING),
        d = Math.floor(r / SPACING),
        out = plot.array,
        own = gene.array,
        // 走動途中還會靠近，貼身的那一圈少留一點。
        inner = Math.max(0, o.near - o.step) ** 2;
      let n = 0;
      for (let u = a - R; u <= a + R; u++)
        for (let v = d - R; v <= d + R; v++) {
          const dx = (u + 0.5) * SPACING - x,
            dr = (v + 0.5) * SPACING - r,
            ds = dx * dx + dr * dr;
          if (ds < inner || ds > o.far * o.far || n >= MOST || culled(view, dx, dr, ds, 8)) continue;
          const c = look(i, u, v);
          if (!cells[c + 6]) continue;
          out.set(cells.subarray(c, c + 4), n * 4);
          own[n * 2] = cells[c + 4];
          own[n * 2 + 1] = cells[c + 5];
          n++;
        }
      mesh.geometry.instanceCount = n;
      mesh.visible = n > 0;
      for (const q of [plot, gene]) {
        q.clearUpdateRanges();
        if (n) q.addUpdateRange(0, n * q.itemSize);
        q.needsUpdate = true;
      }
      return n;
    },
  };
}
