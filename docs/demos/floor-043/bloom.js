import { spreadRoots, fern } from './understory.js';
import { crown, green, spray } from './grove.js';
import { strata } from './frontier.js';
import { T, pi, tau, cos, sin, group, random, Batch, stone, leaf } from './kit.js';
import { step, corner, half } from './layout.js';
import { soil, scuff, soilMark, scuffOrigin } from './wild.js';
import {
  fields,
  trail,
  species,
  locate,
  pitch,
  margin,
  sample,
  inside,
  hash,
  band,
  recipes,
} from './field-plan.js';
import { reach, reachGLSL } from './reach-plan.js';
import { createSward } from './sward.js';
import { paved } from './pass-plan.js';
import { trodden } from './spread-plan.js';
import { clock, slots, patches, revision } from './field-events.js';
import {
  breeze,
  flow,
  currentGLSL,
  swellGLSL,
  bands,
  gusts,
  vec,
  tide,
  currents,
} from './petal-drift.js';
export { fields };
export const fieldEye = { value: new T.Vector3() };
// 走到兩區交界時花海和五境一起畫，各有各的眼睛位置。
export const realmEye = { value: new T.Vector3() };
// 拔劍時緊貼鏡頭的花壓低，免得擋住對手。0 是原樣，1 是壓到最低。
export const hush = { value: 0 };
// 每一株畫到多遠，花海和五境各一組。著色器和 reach-plan.js 用同一套算法。
const verge = { field: { reach_: { value: new T.Vector4(15, 1.7, 88, 1.2) }, big_: { value: 2 } }, realm: { reach_: { value: new T.Vector4(27, 1.8, 116, 1.33) }, big_: { value: 2 } } };
export function setReach(kind, budget) {
  const o = reach[kind](budget);
  verge[kind].reach_.value.set(o.full, o.pow, o.far, o.step);
  verge[kind].big_.value = o.big;
  return o;
}
export function footing(id, p) {
  const i = fields.indexOf(id);
  if (i < 0) return null;
  const [x, r] = locate(i, p);
  if (!inside(x, r)) return null;
  return i === 2 && Math.abs(r - 1225) < 1.18
    ? Math.max(soil(i, x, r), 3.33 - 0.62 * ((x - 85 * sin(1225 * 0.009)) / 6.08) ** 2)
    : soil(i, x, r);
}
import { profiles, stand } from './realm-plan.js';
import { occupy, strut } from './footprint.js';
import { nectar } from './nectar.js';
import { flower } from './corolla.js';
export function material(i, shadow = false, realm = -1) {
  const m = shadow
    ? new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, side: T.DoubleSide })
    : new T.MeshStandardMaterial({ side: T.DoubleSide, vertexColors: true, roughness: 0.78 });
  m.customProgramCacheKey = () => 'field-' + i + '-' + shadow + '-' + realm;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, {
      gardenTime: clock,
      breeze,
      flow,
      fieldEye: realm < 0 ? fieldEye : realmEye,
      hush,
      ...verge[realm < 0 ? 'field' : 'realm'],
      baseHue: { value: new T.Color(species[i][1]) },
      hue: { value: new T.Color(realm < 0 ? species[i][1] : profiles[realm][3]) },
      paleHue: { value: new T.Color(realm < 0 ? species[i][2] : profiles[realm][4]) },
      deepHue: { value: new T.Color(realm < 0 ? species[i][3] : profiles[realm][5]) },
    });
    s.vertexShader =
      currentGLSL +
      swellGLSL +
      reachGLSL +
      `
 float windAt(vec2 p){return current(p)${realm < 0 ? `+1.15*swell(p,${vec(gusts[i])})` : ''};}
 attribute vec4 plot,gene;
 attribute vec3 hurt,organ;
 uniform vec3 hue,fieldEye,baseHue,paleHue,deepHue;
 uniform float hush;
 varying vec4 petal;
 varying vec2 crown;
 mat2 turn(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
 ` +
      s.vertexShader
        .replace(
          '#include <beginnormal_vertex>',
          `
 #include <beginnormal_vertex>
 objectNormal.xz=turn(gene.x*6.283185)*objectNormal.xz;
 float blowing=windAt(plot.xz);
 vec2 deflection=vec2(.89,-.456)*blowing*(.105+.118*gene.z)+vec2((gene.z-.5)*.39,(gene.x-.5)*.33);
 objectNormal.xz+=objectNormal.y*deflection*clamp(position.y*1.5,0.,1.);
 objectNormal.y-=dot(objectNormal.xz,deflection)*.46;
 `,
        )
        .replace(
          '#include <begin_vertex>',
          `
 #include <begin_vertex>
 vec2 w=plot.xz;
 float d=length(plot.xyz-fieldEye);
 petal=vec4(organ,d);
 float scaleY=(.37+gene.y*1.08)*(1.-.62*hush*(1.-smoothstep(2.4,4.4,d)));
 float h0=${species[i][5].toFixed(3)};
 float head=step(.9,organ.z);
 float f=clamp(position.y/h0,0.,1.);
 float pressure=${shadow ? 'windAt(w)' : 'blowing'};
 float age=gardenTime-hurt.x;
 float ratio=age/max(.001,abs(hurt.y));
 float crush=0.,loss=0.,spring=0.;
 vec2 hitDir=vec2(0.);
 if(abs(hurt.y)>.01&&age>0.&&ratio<1.){
  float tread=1.-step(0.,hurt.y);
  float strike=smoothstep(0.,.13+.12*gene.x,age);
  float delay=.35+.18*gene.w-.12*tread;
  float recoil=sin(age*19.)*exp(-5.*age);
  float recover=smoothstep(delay,.93,ratio);
  crush=strike*min(1.,1.-recover+.18*recoil);
  loss=(1.-.8*tread)*smoothstep(.055,.246,age)*(1.-smoothstep(.64+.15*gene.z,1.,ratio));
  spring=.16*sin(12.*recover)*recover*(1.-recover);
  hitDir=vec2(cos(hurt.z),sin(hurt.z));
 }
 // 花冠先收攏，再隨花托抽高逐瓣展開。踩踏時保留花冠。
 vec3 center=vec3(.069,h0,.019);
 ${i === 1 ? 'center=mix(vec3(.052,.49,.013),center,clamp((position.y-.49)/.42,0.,1.));' : ''}
 vec3 delta=position-center;
 float youth=${realm === 1 ? '1.' : 'smoothstep(.065,.275,gene.y)'};
 float open=(.32+.68*youth)*(.83+.17*gene.z)*(1.-loss);
 float flex=dot(delta.xz,gene.xz-.5)*.88;
 transformed.y+=head*(.013*gene.z-.006)*sin(47.*delta.x+21.*gene.x+gene.w*delta.z*116.)*organ.y;
 transformed.y+=head*(flex*open+length(delta.xz)*(.61*(1.-open)+.085*sin(8.*gene.w+flow*3.)));
 transformed.xz=mix(transformed.xz,center.xz+delta.xz*open,head);
 transformed=mix(transformed,center,head*smoothstep(.55,1.,loss));
 float width=(.55+.55*scaleY)*(.82+.32*gene.z);
 transformed.xz=turn(6.283185*gene.x)*transformed.xz*width;
  ${realm === 1 ? 'transformed.xz*=1.29;transformed.y=mix(.03+.071*position.y,.19+1.35*delta.y,head);scaleY=1.;' : ''}
 float h=max(0.,transformed.y)*scaleY;
 // 花株以根為錨點，側風與撞擊分別作用在彎曲的莖與花頭。
 vec2 windDir=vec2(.89,-.456);
 float whip=(pressure*(.105+.118*gene.z)+.042*breeze*sin(4.7*flow+gene.w*19.+w.x));
 vec2 lean=vec2((gene.z-.5)*.39,(gene.x-.5)*.33)+whip*windDir*(.31+.69*f);
 lean*=1.-.95*crush;
 vec2 fold=hitDir*(.79+.16*gene.y)*crush;
 vec2 offset=(lean+fold*(.65+.35*f))*h;
 vec2 slope=(vec2(mod(plot.w,256.),floor(plot.w/256.))-128.)/96.;
 transformed.y=transformed.y*scaleY*(1.-.39*dot(lean,lean)-crush*(.72+.11*gene.z)+spring);
 transformed.y-=dot(transformed.xz,lean*.78+fold*.33)*f;
 transformed.xz+=offset;
 transformed.y+=dot(slope,transformed.xz)*crush;
 // 遠處抽掉一部分，抽到的縮小，留下的放大補滿。三十公尺內原樣不動。
 float away=distance(plot.xz,fieldEye.xz),kept=shown((gene.x*255.+.5)/256.,away),fill=swellAt(away);
 transformed*=vec3(fill,.55+.45*fill,fill)*kept;
 transformed.y-=.014+.05*(1.-kept);
 transformed+=plot.xyz;
 ${realm === 1 ? 'transformed.y+=.019+.018*sin(gardenTime*2.+plot.z*2.+plot.x*.81);transformed.xz+=vec2(.059,-.07)*sin(gardenTime*1.42+plot.x*.7);' : ''}
 ${
   shadow
     ? ''
     : `
 vec3 accent=mix(deepHue,paleHue,gene.w);
 vec3 pigment=mix(hue,accent,.96*abs(2.*gene.w-1.));
 float tissue=1.-step(.1,abs(organ.z-1.));
 vec3 foliage=vec3(.71+.51*gene.w,.78+.32*gene.z,.7+.34*gene.y);
 vColor.rgb*=mix(mix(foliage,vec3(1.),head),pigment/max(baseHue,vec3(.016)),tissue);
 vColor.rgb*=.91+.107*${realm < 0 ? 'min(pressure,1.5)' : 'pressure'}*head;
 vColor.rgb=mix(vColor.rgb,vec3(.11,.082,.019),crush*.56);
 crown=vec2(f,pressure);
 `
 }
 `,
        );
    if (!shadow) {
      s.fragmentShader =
        'varying vec4 petal; varying vec2 crown;\n' +
        s.fragmentShader.replace(
          '#include <opaque_fragment>',
          `
 float rim=1.-min(1.,abs(normal.z));
 rim*=rim;
 float closeUp=1.-smoothstep(1.8,5.,petal.w);
 float u=petal.x,v=petal.y;
 float tissue=1.-step(.1,abs(petal.z-1.));
 float line=(u*(.88+.12*v)+.027*sin(v*7.+u*11.))*${i === 2 ? '14.' : '25.'};
 float resolve=1.-smoothstep(.65,3.15,fwidth(line));
 if(tissue>.5){
  // 脈紋只在五米內看得到，遠處的花瓣不必算。
  float vein=0.;
  if(closeUp*resolve>0.){
   float stripe=pow(.5+.5*cos(line),6.);
   float side=pow(.5+.5*cos(line*2.33+v*13.),4.);
   float edges=smoothstep(.84,1.,v)+smoothstep(.85,1.,abs(u));
   vein=closeUp*resolve*(.047*sin(line)-.19*stripe-.073*side+.11*edges);
  }
  outgoingLight*=.91+vein;
  outgoingLight+=diffuseColor.rgb*(${realm === 3 ? '1.08' : realm === 1 ? '.39' : '.147'}+.31*rim+.067*crown.y);
  outgoingLight+=vec3(.117,.081,.043)*closeUp*rim*rim;
  outgoingLight*=mix(vec3(${i === 3 ? '.54,.22,.09' : '.96,.81,.65'}),vec3(1.),smoothstep(.0,.55,v));
  #if NUM_DIR_LIGHTS > 0
  // 朝太陽看時，光從花瓣背面透過來，瓣尖比花心薄，透得更亮。
  vec3 sunward=directionalLights[0].direction;
  float behind=.35-dot(normal,sunward);
  if(behind>0.){
   float against=.5-.5*dot(normalize(vViewPosition),sunward);
   outgoingLight+=diffuseColor.rgb*sqrt(max(diffuseColor.rgb,vec3(0.)))*directionalLights[0].color*((.05+.19*against*against*against)*min(behind,1.)*(.35+.65*v));
  }
  #endif
 }else if(petal.z<.2){
  float midrib=1.-smoothstep(.015,.102,abs(u));
  outgoingLight+=diffuseColor.rgb*(.15+.19*rim+.17*midrib*closeUp);
 }
 outgoingLight*=mix(.56,1.,smoothstep(.03,.71,crown.x));
 #include <opaque_fragment>`,
        );
    }
  };
  return m;
}
const farLeaves = new T.PlaneGeometry(1, 1, 2, 2);
function landmark(i, parent) {
  const b = new Batch(),
    rng = random(42);
  if (i < 2) {
    // 潮間帶退至種植邊界以外，岩群按海蝕缺口聚集。
    const rock = strata(4, true),
      rand = random(347 + i);
    for (let n = 0; n < 36; n++) {
      const r = 1131 + 5 * n + rand() * 3,
        side = i ? -1 : 1;
      const length = 1 + 8 * sin(n * 0.813) ** 4;
      for (let k = 0; k < 13; k++) {
        const x = side * ((r - corner) / Math.tan(half) + length * rand());
        const d = rand() * 1.75 + 0.37;
        const at = [
          x,
          -0.19 + rand() * 0.29,
          -r + rand() * 3,
          d,
          0.26 + d * 0.31,
          d * 1.44,
          rand() * 6,
          rand() * 0.3,
          rand() * 0.31,
        ];
        b.add(leaf, rock, k % 2 ? 0x635340 : 0x897458, ...at);
        occupy(i + 0.5, leaf, 0, ...at);
      }
    }
  }
  if (i !== 2 && i !== 4) {
    const rng = random(778 + i);
    for (let n = 0; n < 610; n++) {
      const r = 1143 + rng() * 23,
        x = trail(i, r) + (n % 2 ? 1 : -1) * ((i === 0 ? 0.77 : 0.39) + (rng() - 0.5) * 0.38),
        size = 0.012 + 0.054 * rng() ** 3;
      b.add(
        leaf,
        stone,
        n % 3 ? 0x907049 : 0xbb976a,
        x,
        soil(i, x, r) + 0.003,
        -r,
        size,
        size * 0.53,
        size * 0.79,
        rng() * 6,
      );
    }
  }
  if (i === 1 || i === 2) {
    const forest = random(303 + i);
    const root = strata(2, true),
      groves = [new Batch(), new Batch(), new Batch()];
    for (let j = 0; j < 9; j++) {
      const r = (i === 1 ? 1155 : 1225) + j * 4.7,
        x = i === 1 ? 6.2 + j * 3.5 + forest() * 3 : -93 - forest() * 5 - j * 3.4;
      const y = soil(i, x, r);
      const s = new Batch();
      const h = (i === 1 ? 14 : 8.5) + forest() * 10;
      crown(s, 0, 0, h);
      stand(i + 0.5, x, r, h * 0.045, y + h);
      spreadRoots(s, root, 0, 0, 0, h * 0.021, j);
      for (let m = 0; m < 12; m++) {
        const a = m * 2.4,
          dx = sin(a) * 2.5,
          dz = cos(a) * 2.5;
        fern(s, dx, soil(i, x + dx, r - dz) - y, dz, 0.62 + forest() * 0.8, m + j);
      }
      for (let n = 0; n < 11; n++) {
        const a = n * 2.41;

        for (let k = 0; k < 4; k++)
          s.add(
            spray,
            green,
            0xa9ba76,
            forest() * 6 - 3,
            forest() * 0.89,
            forest() * 5 - 2,
            1.41,
            1.54,
            1.4,
            k,
            0.71,
            0.27 * sin(n),
          );
      }
      // 三株共享一組實例批次，遠樹的彎曲葉簇改用低細分網格。
      const batch = groves[Math.floor(j / 3)];
      for (const { geo, mat, items } of s.data.values()) {
        const geometry = geo === spray && j >= 3 ? farLeaves : geo;
        const target = batch.rows(geometry, mat);
        for (const item of items) {
          const e = item[0].elements;
          e[12] += x;
          e[13] += y;
          e[14] -= r;
          target.push(item);
        }
      }
    }
    for (const batch of groves) batch.finish(parent);
  }
  if (i === 2) {
    for (let k = -16; k <= 16; k++) {
      const r = 1225,
        x = 85 * sin(r * 0.009) + k * 0.38,
        y = 3.23 - 0.62 * (k / 16) ** 2;
      for (let m = -1; m <= 1; m++) {
        b.b(
          stone,
          [0x947d5a, 0xb0a183, 0x8d7860, 0xa1977b][(k + m + 20) % 4],
          x,
          y,
          -r + m * 0.766,
          0.373,
          0.23,
          0.754,
          0,
          0,
          -k * 0.013,
        );
      }
      for (const s of [-1, 1]) {
        b.b(stone, 0x716552, x, y - 0.22, -r + s * 0.98, 0.414, 0.29, 0.28, 0, 0, -k * 0.013);
        b.b(stone, 0x948164, x, y + 0.15, -r + s * 1.055, 0.365, 0.086, 0.193, 0, 0, -k * 0.013);
      }
    }
    for (let k = 0; k < 530; k++) {
      let r = 1217 + rng() * 48,
        x = 85 * sin(0.009 * r) + (k % 2 ? 1 : -1) * (2.65 + rng() * 1.66);
      b.add(
        leaf,
        stone,
        k % 4 ? 0x595947 : 0xb1a071,
        x,
        2.21,
        -r,
        0.13 + rng() * 0.34,
        rng() * 0.225,
        0.24,
        rng() * 6,
      );
    }
  }
  if (i === 4) {
    // 乾砌牆沿等高線鋪短石，層與層錯縫，頂面留苔斑。
    const rock = strata(4, true),
      blocks = [0xbc9968, 0x907249, 0x7b5e45, 0x9b8260];
    const shapes = blocks.map((_, j) => {
      const geo = new T.IcosahedronGeometry(1, 1),
        attr = geo.attributes.position;
      const face = (x) => Math.sign(x) * Math.pow(Math.abs(x), 0.49);
      for (let n = 0; n < attr.count; n++) {
        const x = attr.getX(n),
          y = attr.getY(n),
          z = attr.getZ(n);
        const f = 1 + 0.12 * sin(x * 7 + y * 11 + z * 4 + j);
        attr.setXYZ(n, face(x) * f, face(y) * f, face(z) * f);
      }
      geo.computeVertexNormals();
      return geo;
    });
    // 整道牆一段一段擋路，兩頭繞得過去。
    const crest = (r) => [1.93 + (r - 1147.4) / 6 + 0.17 * sin(0.647 * (r - 1147.4)), soil(i, 1.93 + (r - 1147.4) / 6, r) + 0.5, -r];
    for (let r = 1147.4; r < 1180; r += 1.5) strut(i + 0.5, crest(r), crest(r + 1.5), 0.5, (x, r) => soil(i, x, r));
    for (let h = 0; h < 5; h++) {
      let r = 1147.36 + (h % 2) * 0.24;
      while (r < 1180) {
        const len = 0.18 + 0.18 * rng(),
          x = 1.93 + (r - 1147.4) / 6 + 0.17 * sin(0.647 * (r - 1147.4)),
          y = soil(i, x, r) + 0.166 * h;
        b.add(
          shapes[Math.floor(rng() * 4)],
          rock,
          blocks[Math.floor(rng() * 4)],
          x + 0.04 * sin(9 * r),
          y,
          -r,
          0.26 + 0.051 * rng(),
          0.114,
          len + 0.045,
          -0.16,
          0.21 * rng() - 0.105,
          0.18 * rng() - 0.09,
        );
        if (rng() < 0.46) b.add(leaf, stone, 0x858042, x - 0.217, y + 0.058, -r, 0.063, 0.053, 0.13);
        r += len * 1.88;
      }
    }
  }
  b.finish(parent);
}

// 每株 32 位元組，位置與基因只在換地塊時傳輸，碰撞時間獨立更新。
export function layer(level, capacity) {
  const data = (type, norm = false) =>
    new T.InstancedBufferAttribute(new type(capacity * 4), 4, norm).setUsage(T.DynamicDrawUsage);
  const plot = data(Float32Array),
    gene = data(Uint8Array, true),
    hurt = new T.InstancedBufferAttribute(new Float32Array(capacity * 3), 3).setUsage(
      T.DynamicDrawUsage,
    );
  let geo, mesh;
  const batch = {
    plot,
    gene,
    hurt,
    n: 0,
    mount(parent, i, m, depth, water = false) {
      if (mesh) {
        parent.remove(mesh);
        geo.dispose();
      }
      const shape = flower(i, level);
      if (water) {
        const { position, organ, color } = shape.attributes;
        for (let j = 0; j < position.count; j++) {
          if (organ.getZ(j) > 0.1) continue;
          const x = position.getX(j),
            z = position.getZ(j);
          const t = organ.getX(j);
          position.setXYZ(j, x + z * t * 0.26, position.getY(j), z - x * t * 0.26);
          color.setXYZ(j, 0.018, 0.147 + 0.098 * organ.getY(j), 0.072);
        }
        shape.computeVertexNormals();
      }
      geo = new T.InstancedBufferGeometry();
      for (const [k, a] of Object.entries(shape.attributes)) geo.setAttribute(k, a);
      geo.setIndex(shape.index);
      geo.setAttribute('plot', plot);
      geo.setAttribute('gene', gene);
      geo.setAttribute('hurt', hurt);
      mesh = new T.Mesh(geo, m);
      mesh.frustumCulled = false;
      mesh.receiveShadow = true;
      mesh.castShadow = level >= 2;
      mesh.customDepthMaterial = depth;
      parent.add(mesh);
    },
    commit(budget) {
      mesh.castShadow = level >= 2 && budget > 0.75;
      geo.instanceCount = this.n;
      for (const a of [plot, gene, hurt]) {
        a.clearUpdateRanges();
        if (this.n) a.addUpdateRange(0, this.n * a.itemSize);
        a.needsUpdate = true;
      }
    },
  };
  return batch;
}
// 近處的花是同一批網格，走進哪一區才換上哪一區的材質。先用一株替身把材質帶去編譯，跨過去才不會停住。
// where 是那一區靠城的入口，備料時先備離人最近的。
export function understudy(i, [m, depth], a, water = false) {
  const g = new T.Group();
  layer(2, 1).mount(g, i, m, depth, water);
  g.children[0].userData.where = { x: 895 * sin(a), z: -895 * cos(a) };
  return g;
}
export function setMark(b, j, v) {
  if (v) b.hurt.setXYZ(j, v.start, v.kind === 'step' ? -v.life : v.life, v.angle);
  else b.hurt.setXYZ(j, 0, 0, 0);
}
// 鏡頭後方保留轉身和行走的餘量，俯瞰時不做水平視角裁剪。
export function windowOf(camera, i, offset = 0.5) {
  const a = camera.rotation.y + (i + offset) * step;
  const half = Math.atan(1 / camera.projectionMatrix.elements[0]);
  const wide = Math.abs(camera.rotation.x) + Math.atan(1 / camera.projectionMatrix.elements[5]) > 1.48;
  return {
    a,
    dx: -sin(a),
    dr: cos(a),
    angle: wide ? -1 : cos(Math.min(pi, half + 0.42 + Math.abs(camera.rotation.x) * 0.53)),
  };
}
export function culled(view, x, r, dist, guard) {
  return view.angle > -1 && x * view.dx + r * view.dr + guard < view.angle * Math.sqrt(dist);
}
export function meadows(scene) {
  const root = group(scene),
    sites = new Map(),
    visible = new Map();
  const layers = [layer(0, 38000), layer(1, 9000), layer(2, 2120), layer(3, 520)];
  const air = group(root),
    butterfly = nectar(air),
    sprayWind = currents(air);
  let current = -1,
    anchorX = 0,
    anchorR = 0,
    quality = -1,
    lastScuff = -1,
    stamp = -1,
    scuffed = false;
  let refresh = 0,
    fresh = true,
    ripe = false;
  const stats = {};
  const materialSets = new Map();
  const q = {};
  const sward = createSward({
    size: 20,
    pitch,
    rank: (i, u, v) => (hash(v, u, i + 31 + recipes[i].seed) >>> 16) & 255,
    make(i, u, v) {
      if (!sample(i, u, v, q)) return null;
      const h = soil(i, q.x, q.r);
      // 花門鋪著石板的地方不長花。
      if (h < 0.09 && paved(q.x, q.r - 0.6)) return null;
      // 野怪窩著和來回走的地方，花踩得稀。
      if (((q.gene >>> 2) & 63) / 64 >= trodden(i, q.x, q.r)) return null;
      const encode = (s) => Math.max(0, Math.min(255, 128 + Math.round(s * 96)));
      return {
        id: q.id,
        x: q.x,
        r: q.r,
        gene: q.gene,
        size: q.size,
        h,
        tone: Math.max(0, Math.min(255, q.tone + 69 * tide(i, q.x, -q.r))),
        gradient: encode(soil(i, q.x + 1, q.r) - h) + 256 * encode(soil(i, q.x, q.r - 1) - h),
      };
    },
  });
  function populate(i, x, r, budget, view) {
    refresh++;
    visible.clear();
    anchorX = x;
    anchorR = r;
    const o = setReach('field', budget);
    for (const b of layers) b.n = 0;
    sward.each(x, r, o, (dx, dr, ds, pad) => culled(view, dx, dr, ds, pad), (p, ds) => {
      const n = p.gene,
        coin = ((n >>> 8) & 255) / 256;
      if (ds > 16 && culled(view, p.x - x, p.r - r, ds, 3.36)) return;
      const l =
        ds < (2.5 + 3.25 * coin) * budget * budget
          ? 3
          : ds < (10 + 12 * coin) * budget * budget
            ? 2
            : ds < (70 + 75 * coin) * budget
              ? 1
              : 0;
      const b = layers[l],
        j = b.n;
      if (j >= b.plot.count) return;
      b.plot.setXYZW(j, p.x, p.h, -p.r, p.gradient);
      const g = b.gene.array,
        k = j * 4;
      g[k] = (n >>> 16) & 255;
      g[k + 1] = Math.max(0, Math.min(255, Math.round((p.size - 0.37) * 236)));
      g[k + 2] = n >>> 24;
      g[k + 3] = p.tone;
      // 只有近處看得出倒下的花。
      if (ds < 3600) {
        setMark(b, j, patches[i].get(p.id));
        visible.set(p.id, j * 4 + l);
      } else b.hurt.setXYZ(j, 0, 0, 0);
      b.n++;
    });
    for (const b of layers) b.commit(budget);
    stats.individual = layers.reduce((n, b) => n + b.n, 0);
    stats.macro = layers[3].n;
    stats.near = layers[2].n + stats.macro;
    stats.cacheTiles = sward.count;
    stats.uploadBytes = 32 * stats.individual;
    stats.rebuilds = refresh;
  }
  let cone;
  const wardrobe = (i) => (materialSets.has(i) || materialSets.set(i, [material(i), material(i, true)]), materialSets.get(i));
  return Object.assign(
    // peek：人還在隔壁，只先把花擺好。
    (p, id, budget = 1, night = false, camera, peek = false) => {
      const i = id === 'E01' ? 4 : fields.indexOf(id);
      root.visible = i !== -1;
      air.visible = !peek;
      if (!root.visible) return;
      const [x, r] = locate(i, p);
      fieldEye.value.set(x, p.y, -r);
      if (i !== current) {
        for (const b of layers) b.mount(root, i, ...wardrobe(i));
        root.rotation.y = -(i + 0.5) * step;
        if (!sites.has(i)) {
          const g = group(root);
          landmark(i, g);
          sites.set(i, g);
        }
        for (const [k, g] of sites) g.visible = k === i;
        sward.clear();
        fresh = true;
        current = i;
        quality = -1;
      }
      // 換了地方一次備齊。走近交界時早就開始備，平常每一幀只花幾毫秒。
      if (sward.tend(i, x, r, reach.field(budget), fresh && !peek ? Infinity : 4)) ripe = true;
      fresh = false;
      const view = windowOf(camera, i);
      const turned =
        quality < 0 || !cone || Math.abs(cone.a - view.a) > 0.31 || view.angle < cone.angle - 0.06;
      if (turned) cone = view;
      const rebuild =
        turned ||
        quality !== budget ||
        stamp !== revision ||
        Math.hypot(x - anchorX, r - anchorR) > 1.2 ||
        (ripe && !sward.waiting);
      const dirty = slots[i];
      if (rebuild) (populate(i, x, r, budget, cone), (ripe = false));
      else if (dirty.size) {
        for (const b of layers) {
          b.low = Infinity;
          b.high = -1;
        }
        for (const k of dirty) {
          const ref = visible.get(k);
          if (ref === undefined) continue;
          const b = layers[ref % 4],
            j = ref >> 2;
          setMark(b, j, patches[i].get(k));
          b.low = Math.min(b.low, j);
          b.high = Math.max(b.high, j);
        }
        for (const b of layers)
          if (b.high >= 0) {
            b.hurt.addUpdateRange(b.low * 3, (b.high - b.low + 1) * 3);
            b.hurt.needsUpdate = true;
          }
      }
      if (rebuild || ((scuffed || patches[i].size) && clock.value - lastScuff > 0.13)) {
        scuff(i, anchorX, anchorR, patches[i], clock.value);
        lastScuff = clock.value;
        scuffed = patches[i].size > 0;
      }
      dirty.clear();
      stamp = revision;
      quality = budget;
      Object.assign(stats, peek ? null : sprayWind(i, x, p.y, r, budget, night, view), {
        budget,
        field: fields[i],
        butterfly: peek ? null : butterfly.update(i, x, p.y, r, night),
      });
    },
    {
      stats,
      understudies: () => fields.map((_, i) => understudy(i, wardrobe(i), (i + 0.5) * step)),
      invite() {
        return root.visible && stats.butterfly?.available ? butterfly.invite() : 0;
      },
      invalidate() {
        sward.clear();
        fresh = true;
        quality = -1;
      },
    },
  );
}
