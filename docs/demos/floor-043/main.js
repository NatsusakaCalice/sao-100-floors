import { town, index as addresses, townView, uses, wards, shops as parcels } from './town-plan.js';
let address = null,
  angleMode = 'street';
function visit(id, view = 'street') {
  const q = addresses.get(id);
  if (!q || !['street', 'back', 'roof'].includes(view)) return false;
  if (q.type === 0 && q.store >= 0 && view === 'street') {
    inspect(q.store);
    return true;
  }
  go('M02', -1, q, view);
  return true;
}
import { biomes, habitatIds, state, habitats } from './habitats.js';
import { retail, shopLots, streets, shopCamera, closestShop } from './districts.js';
import { clock, weather, tick, gust } from './field-events.js';
import { locate } from './field-plan.js';
import { flow } from './petal-drift.js';
import { realmScenes, floorAt as footing } from './realm.js';
import { worlds } from './realm-plan.js';
import { cadence, performanceMeter, screenBudget, shareGovernor } from './viewer-performance.js';
import { meadows, fields } from './bloom.js';
import { phases, crownHall } from './crown-hall.js';
import { eggDuration, shellState, stages } from './hatch.js';
import { floor as hallFloor } from './flight.js';
import { duskStreet } from './evening.js';
import { waterfront } from './harbor.js';
import { boulevards } from './boulevard.js';
import { overhead } from './spire.js';
import { openWater } from './horizon.js';
import { wheelCourt } from './yard.js';
import { reliefs, relieve, dock } from './crew.js';
import { painted, apartFrom } from './artisan.js';
import { resume } from './chance.js';
import { studio } from './studio.js';
import { instanceCulling, scenery } from './cull.js';
import { signs } from './plaque.js';
import { sample } from './town-mesh.js';
import { front } from './front.js';
import { umbra } from './umbra.js';
import { whereabouts } from './whereabouts.js';
import { LAYER } from './critters.js';
import { T, pi, cos, sin } from './kit.js';
import { step, point, center, tower } from './layout.js';
import { climate, time } from './sky.js';
import { buildTower } from './tower.js';
import { buildCity } from './city.js';
import { wild, swatches } from './wild.js';
import { hide } from './beacon.js';
import { views } from './views.js';
import { blossom } from './nectar.js';
import { arrival, prefs, store } from './entry.js';
import { actionAdapter, grades, writePrefs } from './passage.js';
import { setOut } from './walk.js';
import { camp, entrance } from './duel-plan.js';
// 鏡頭此刻所在的地方。選單的機位是 current，走開以後兩者可以不同。
const place = whereabouts();
let macro = null;
// 步行模式。第一次按下才載入。
let trek = null,
  // 互動、對話和任務，與角色一起載入。
  meet = null,
  // 戰鬥的規則和畫面，以及介面。
  clash = null,
  gauge = null;
const afoot = () => !!trek?.on;
function closely() {
  if (afoot()) halt();
  const i = fields.indexOf(place.id);
  if (i < 0) return false;
  if (macro) {
    camera.position.copy(macro.eye);
    camera.rotation.copy(macro.angles);
    camera.zoom = macro.zoom;
    pivot.copy(macro.pivot);
    macro = null;
  } else {
    const [x, r] = locate(i, camera.position);
    const q = blossom(i, x, r + 1.3, 2.35);
    if (!q) return false;
    macro = {
      eye: camera.position.clone(),
      angles: camera.rotation.clone(),
      zoom: camera.zoom,
      pivot: pivot.clone(),
    };
    const a = (i + 0.5) * step;
    pivot.fromArray(point(a, q.r, q.x + 0.095, q.y + (i === 1 ? -0.16 : 0.018)));
    camera.position.fromArray(point(a, q.r - 0.59, q.x + 0.058, q.y + (i === 1 ? 0.19 : 0.415)));
    camera.lookAt(pivot);
    camera.zoom = i === 1 ? 2.02 : 2.98;
  }
  camera.updateProjectionMatrix();
  modes();
  dirty = true;
  return true;
}
let shop = -1;
// 漫步時兩側的近景店面以前方一段為中心，走出一段路才更新。
let stroll = -1;
function strolling(p) {
  const i = Number(place.id[2]) - 1,
    a = i * step,
    ahead = camera.getWorldDirection(new T.Vector3()),
    r = p.x * sin(a) - p.z * cos(a),
    way = Math.sign(ahead.x * sin(a) - ahead.z * cos(a)) || 1;
  if (stroll < 0 || shopLots[stroll].i !== i || Math.abs(shopLots[stroll].r - (r + way * 20)) > 44) {
    let best = Infinity;
    shopLots.forEach((q, n) => {
      const d = Math.abs(q.r - (r + way * 20));
      if (q.i === i && d < best) [best, stroll] = [d, n];
    });
  }
  return stroll;
}
// 看得到五條大街的地方。塔前、水門和暮街另有布景。
let avenues = null;
const alongStreet = () =>
  current.id === 'M02' ||
  onAvenue() ||
  (!atlas && !/^[STEFW]0[2-9]/.test(place.id) && !/^[TFWE]/.test(place.id) && Math.hypot(camera.position.x, camera.position.z) < 1100);
function inspect(n) {
  if (!Number.isInteger(n)) return;
  const idx = ((n % shopLots.length) + shopLots.length) % shopLots.length;
  go('M02', idx);
}
let quality = 'auto',
  budget = innerWidth < 790 ? 0.67 : 1;
// 五條大街的漫步機位。
const onAvenue = () => /^A0/.test(place.id) && !address && shop < 0;
const isGarden = (id) => worlds.includes(id) || fields.includes(id);
function sendGust() {
  if (!isGarden(place.id)) return false;
  gust();
  if (!motion) advance(2.3);
  dirty = true;
  return true;
}
function advance(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0 || seconds > 90) return false;
  flow.value += seconds * weather(clock.value + seconds * 0.5);
  tick(seconds);
  time.value += seconds;
  dirty = true;
  return true;
}
let phase = 0,
  hall,
  elapsedEgg = 0,
  previewEgg = false;
const inEgg = () => current.id === 'T02' && eggDuration(phase) > 0;
function toggleEgg() {
  previewEgg = !previewEgg;
  last = 0;
  dirty = true;
  modes();
}
function advanceEgg(dt) {
  if (!inEgg() || !previewEgg) return;
  elapsedEgg = Math.min(eggDuration(phase), elapsedEgg + dt);
  const state = shellState(phase, elapsedEgg);
  if (!state.remaining) {
    showPhase(state.next);
    return;
  }
  dirty = true;
}
function showEggTime() {
  const node = by('eggClock');
  if (!node) return;
  const t = Math.ceil(eggDuration(phase) - elapsedEgg);
  const label = t + (en ? ' s' : ' 秒');
  if (node.textContent !== label) node.textContent = label;
}
const topView = (id) => id === 'T02' || id === 'T03';
function modes() {
  // 走遠以後按所在的地區列出，不再留著進場那一處的按鈕。
  const id = place.roamed && (current.id !== place.id) && !atlas ? place.id : current.id,
    bar = by('modes');
  bar.replaceChildren();
  const option = ([zh, eng], active, fn) => {
    const btn = document.createElement('button');
    btn.textContent = en ? eng : zh;
    btn.setAttribute('aria-pressed', active);
    btn.onclick = () => {
      fn();
      if (!panel.open) canvas.focus();
    };
    bar.append(btn);
  };
  const index = habitatIds.indexOf(id);
  if (index >= 0) {
    const picker = document.createElement('select');
    picker.setAttribute('aria-label', en ? 'Realms' : '五境');
    for (const [i, row] of biomes.entries())
      picker.add(new Option(row[+en], worlds[i], false, i === index));
    picker.onchange = () => go(picker.value);
    bar.append(picker);
    option(['陣風 G', 'Gust G'], false, sendGust);
    option([motion ? '暫停 P' : '播放 P', motion ? 'Pause P' : 'Play P'], !motion, () => {
      motion = !motion;
      dirty = true;
      modes();
    });
    option(['花海', 'Meadow'], false, () => go(['F07', 'F01', 'F09', 'F08', 'F06'][index]));
    option(['五行地圖', 'Atlas'], false, () => go('M01'));
  } else if (id === 'M01') {
    biomes.forEach(([zh, eng], i) =>
      option([zh[0] + '境', eng.split(' ')[0]], false, () => go(habitatIds[i])),
    );
  } else if (['F02', 'M03', 'F03', 'F04', 'F05'].includes(id)) {
    option(['瀏覽五行世界', 'Explore realm'], false, () =>
      go(habitatIds[['F02', 'M03', 'F03', 'F04', 'F05'].indexOf(id)]),
    );
  }
  if (topView(id)) {
    for (const i of stages) option(phases[i], id === 'T02' && i === phase, () => showPhase(i));
    option(['上行門', 'Ascent'], id === 'T03', () => go('T03'));
    if (inEgg()) {
      const label = previewEgg
        ? ['暫停 P', 'Pause P']
        : elapsedEgg
          ? ['繼續 P', 'Resume P']
          : ['預覽孵化 P', 'Hatch P'];
      option(label, previewEgg, toggleEgg);
      const timer = document.createElement('span');
      timer.id = 'eggClock';
      bar.append(timer);
      showEggTime();
      if (elapsedEgg > 0 && !previewEgg)
        option(['重看', 'Restart'], false, () => {
          elapsedEgg = 0;
          toggleEgg();
        });
    }
  }
  if (fields.includes(id)) {
    option(['五行世界', 'Realms'], false, () => go(worlds[[1, 4, 0, 3, 2][fields.indexOf(id)]]));
    const colors = document.createElement('select');
    colors.setAttribute('aria-label', en ? 'Meadow' : '花海');
    for (const v of fields) {
      const item = views.find((q) => q.id === v);
      colors.add(new Option(name(item), v, false, id === v));
    }
    colors.onchange = () => go(colors.value);
    bar.append(colors);
    option(['陣風 G', 'Gust G'], false, sendGust);
    option([motion ? '暫停 P' : '播放 P', motion ? 'Pause P' : 'Play P'], !motion, () => {
      motion = !motion;
      dirty = true;
      modes();
    });
    option(macro ? ['返回 N', 'Back N'] : ['賞花 N', 'Close-up N'], !!macro, closely);
  }
  if (onAvenue()) {
    streets.forEach(([zh, english], i) => option([zh + '街', english], place.id === 'A0' + (i + 1), () => go('A0' + (i + 1))));
    option(['逛店鋪', 'Shops'], false, () => inspect(strolling(camera.position)));
    option(['日暮', 'Dusk'], hour === 1, () => turn(hour === 1 ? 0 : 1));
    option(['夜晚', 'Night'], hour === 2, () => turn(hour === 2 ? 0 : 2));
    option([motion ? '暫停 P' : '播放 P', motion ? 'Pause P' : 'Play P'], !motion, () => {
      motion = !motion;
      dirty = true;
      modes();
    });
  }
  if (id === 'M02') {
    option(['地籍與樹木', 'Town index'], !!address, () => directory());
    if (address) {
      option(['‹', '‹'], false, () => adjacent(-1));
      option(['正面', 'Front'], angleMode === 'street', () => visit(address.id));
      if (address.rear) option(['配套', 'Yard'], false, () => visit(address.rear));
      option(
        address.type === 4 ? ['另一側', 'Other side'] : ['背巷', 'Rear'],
        angleMode === 'back',
        () => visit(address.id, 'back'),
      );
      option(address.type === 4 ? ['樹冠', 'Canopy'] : ['屋頂', 'Above'], angleMode === 'roof', () =>
        visit(address.id, 'roof'),
      );
      const supplier = parcels.find((s) => s.rear === address.id);
      if (supplier || address.owner)
        option(['前店', 'Shop'], false, () => visit(supplier?.id ?? address.owner));
      option(['›', '›'], false, () => adjacent(1));
      option(['俯瞰', 'City'], false, () => go('M02'));
    } else {
      const menu = document.createElement('select');
      menu.setAttribute('aria-label', en ? 'Shop directory' : '店鋪名錄');
      menu.add(new Option(en ? 'All shops' : '全部店鋪', '-1'));
      for (const [n, q] of shopLots.entries()) {
        menu.add(new Option(n + 1 + ' · ' + streets[q.i][+en] + ' / ' + q.title[+en], String(n)));
      }
      menu.value = String(shop);
      menu.onchange = () => {
        if (menu.value === '-1') go('M02');
        else inspect(Number(menu.value));
        canvas.focus();
      };
      bar.append(menu);
      if (shop >= 0) option(['‹', '‹'], false, () => inspect(shop - 1));
      streets.forEach(([zh, english], i) =>
        option([zh + '街', english], shopLots[shop]?.i === i, () =>
          inspect(shopLots.findIndex((q) => q.i === i && q.j >= 10)),
        ),
      );
      if (shop >= 0) {
        const q = parcels.find((v) => v.store === shop);
        option(['漫步', 'Stroll'], false, () => go('A0' + (shopLots[shop].i + 1)));
        option(['後門', 'Rear'], false, () => visit(q.id, 'back'));
        if (q.rear) option(['後街', 'Yard'], false, () => visit(q.rear));
        option(['›', '›'], false, () => inspect(shop + 1));
        option(['俯瞰', 'City'], false, () => go('M02'));
      }
    }
  }
  bar.hidden = !bar.childElementCount;
}
function showPhase(i) {
  const reset = current.id !== 'T02' || !!eggDuration(i) !== inEgg();
  phase = i;
  elapsedEgg = 0;
  previewEgg = false;
  if (reset) go('T02');
  else wording();
}
const canvas = document.querySelector('canvas');
const $ = (s) => document.querySelector(s),
  by = (id) => document.getElementById(id);
if (!canvas.getContext('webgl2', { alpha: true, antialias: true })) {
  by('loading').textContent = '需要啟用 WebGL 2 · Please enable WebGL 2';
  throw Error('WebGL 2 unavailable');
}
const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.info.autoReset = false;
dock.send = (texture) => renderer.initTexture(texture);
const meter = performanceMeter(renderer);
renderer.setSize(innerWidth, innerHeight, false);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(52, innerWidth / innerHeight, 0.22, 18000);
const shops = retail(scene);
const flowers = meadows(scene),
  landforms = habitats(scene);
const realms = realmScenes(scene, landforms);
const light = climate(scene, renderer, camera);
const crowd = instanceCulling(scene);
// 會投影的東西分兩批名單：固定的實例由 crowd 管，大街的擺設自己管。
const shades = umbra(renderer, scene, light.sun, [
  crowd,
  { shade: (...a) => avenues?.shade(...a), lit: () => avenues?.lit() },
]);
scene.matrixWorldAutoUpdate = false;
const finish = studio(renderer, scene, (p) => footing(place.id, p) ?? 0);
finish.onlight = signs.written = () => (dirty = true);
if (!/^#[MTX]/.test(location.hash)) {
  const opening = location.hash.slice(1);
  light.set(0, false);
  finish.prime(scene, camera, [light.sea, ...swatches(opening, hide(worlds.indexOf(opening)))], opening);
}
const spire = buildTower(scene);
const background = new T.Group();
scene.add(background);
let city;
// 地形還在背景計算，先搭不相干的部分。
// 水輪院、水門和塔橋各有專屬機位，去到才搭。其他機位不必等它們。
const annex = () => {
  const g = new T.Group();
  g.visible = false;
  scene.add(g);
  return g;
};
const yard = annex(),
  harbor = annex(),
  deck = annex(),
  ocean = openWater(scene);
// 各區開始取亂數的位置。固定下來，先搭後搭都是同一批花木、瓦片和紋理。
const spots = {
  yard: { artisan: 826819427, garden: 2532408029, joinery: 3363743826, patina: 4222638543, market: 3751752380 },
  harbor: { artisan: 309497898 },
  deck: { artisan: 3428516225 },
  city: { artisan: 4200587633, garden: 792418920, joinery: 2060133297, patina: 2155100863, market: 435444792 },
};
function erect(id) {
  if (id === 'C02' && !yard.children.length) apartFrom(spots.yard, () => wheelCourt(yard));
  if (id === 'S02' && !harbor.children.length) apartFrom(spots.harbor, () => waterfront(harbor));
  if ((id === 'S02' || id === 'S04') && !deck.children.length) apartFrom(spots.deck, () => overhead(deck));
}
erect(location.hash.slice(1));
resume(spots.city);
const breath = () => new Promise((next) => setTimeout(next));
// 搭地形一段要幾百毫秒。趁停下來時搭，走動和轉身不受影響。走遠了就不再等。
async function calm() {
  do await breath();
  while ((keys.size || pointers.size) && !warming && !cold && camera.position.length() < 300);
}
// 直接開在廣場或望塔街時，城牆擋住外面的地形，街景先顯示，地形隨後搭建。
const swift = /^#(C01|S01)$/.test(location.hash) && (await finish.baked(true, location.hash.slice(1)));
const land = new T.Group();
land.visible = !swift;
scene.add(land);
let landscape = null,
  raising = null;
const raise = () =>
  (raising ??= reliefs()
    .then((shapes) => wild(land, shapes, swift ? calm : undefined))
    .then((update) => (landscape = update)));
if (!swift) await raise();
let eveningAvenue,
  compressed = true;
const third = ['S05', 'S06', 'T01'];
const sites = ['C02', 'S02', 'S04'];

const text = {
  title: ['星芒花海與孤塔', 'Starbloom Fields and the Lone Tower'],
  home: ['全層地圖', 'Floor atlas'],
  sun: ['白天、日暮、夜晚', 'Day / dusk / night'],
  clock: ['跟隨塔鐘（日本時間）', 'Follow the tower clock (JST)'],
  names: ['地圖標記', 'Map labels'],
  lens: ['切換構圖與實距（L）', 'Toggle compressed / true distance (L)'],
  walk: ['步行（V）', 'Walk (V)'],
  help: ['操作說明', 'Controls'],
  system: ['系統選單', 'System menu'],
  plus: ['放大', 'Zoom in'],
  minus: ['縮小', 'Zoom out'],
  reset: ['重設視角', 'Reset view'],
  close: ['關閉', 'Close'],
  next: ['下一機位', 'Next view'],
  back: ['上一機位', 'Previous view'],
  pick: ['選擇機位', 'Choose view'],
  map: ['直徑 5.80 km　／　11 區', '5.80 km　/　11 zones'],
  inspect: ['自由鏡頭　·　拖曳環視', 'Free camera　·　Drag to look'],
  afoot: ['步行', 'Walking'],
  instructions: [
    '地圖環境瀏覽　·　Esc 開系統選單\n從首頁進入且已有共用存檔時，只記錄去過的機位。\n選擇下方地名切換機位。五梭城可查門牌、商店、後巷及樹木。\n\n拖曳環視，滾輪或雙指縮放。全景可右鍵拖移。WASD 移動，Q / E 升降，Shift 加速。\n花海按 N 賞花。花海和五境按 G 喚起陣風。P 暫停或播放環境動畫。\n方向鍵左右切換機位，R 重設鏡頭，H 隱藏介面，暮色望塔街按 L 切換實距。\n\n按 V 或上方的人形按鈕開始步行，再按一次回到地圖。WASD 走動，Shift 疾跑，拖曳轉鏡頭，滾輪調整遠近，R 回到起點。走近人或物件按 F 互動，J 查看任務。\n\n戰鬥在淺紫花海。左鍵攻擊，E 劍技，Q 水平四方斬，Space 閃避，按住右鍵或 C 格擋，Tab 鎖定，Z 藥水，X 結晶。按 E 時的方向鍵決定用哪一招。刀落下前一瞬格擋就是彈反。\n城裡、四境山地和五片花海走得進去，海面和塔內還不行。\n\n塔頂圓廳可選黑蛋與黑白蛋，按 P 預覽孵化或暫停。\n自由鏡頭沒有碰撞限制。',
    'Environment viewer · Esc opens the system menu\nFrom the entry page, visited views are recorded if you already have a shared save.\nChoose a view below. Open the city to inspect shops, back lanes and trees.\n\nDrag to look, pinch or scroll to zoom. Right-drag to pan the atlas. Move with WASD, Q / E for height, Shift for speed.\nUse N for a meadow close-up and G for wind in meadows and realms. P pauses or resumes motion.\nArrows change views. R resets, H hides controls, L switches distance at dusk on Tower Avenue.\n\nPress V or the figure button to walk, and again to return to the map. WASD moves, Shift sprints, drag turns the camera, scroll changes its distance and R returns to the start. Press F near people or objects, and J for quests.\n\nFight in the lilac meadow. Click to attack, E for a sword skill, Q for Horizontal Square, Space to dodge, hold the right button or C to guard, Tab to lock on, Z for a potion and X for a crystal. The direction held when you press E picks the skill. Guard the instant a blow lands to parry.\nThe city, four realms and five meadows are walkable. The sea and the tower interior are not yet.\n\nIn the Crown Hall select an egg and press P to preview or pause hatching.\nFree camera without collision.',
  ],
};
let en = new URLSearchParams(location.search).get('lang') === 'en',
  current = views[0],
  atlas = true,
  evening = false,
  // 0 白天，1 日暮，2 夜晚。
  hour = 0,
  labels = true,
  dirty = true;
const t = (k) => text[k][+en],
  name = (v) => (en ? v.name_en : v.name_zh);
const panel = by('panel'),
  pins = [],
  keys = new Set(),
  pointers = new Map(),
  pivot = new T.Vector3();
const marker = (id, a, r, color) => {
  const el = document.createElement('button'),
    v = views.find((s) => s.id === id);
  el.style.setProperty('--t', color);
  by('pins').append(el);
  el.onclick = () => go(v.id);
  pins.push([el, v, new T.Vector3(...point(a, r))]);
};
marker('M02', 0, 0, '#ffe2a1');
['F02', 'M03', 'F03', 'F04', 'F05'].forEach((id, i) =>
  marker(
    id,
    step * i,
    i === 1 ? 1935 : 1710,
    ['#ffce55', '#73d9ff', '#99db71', '#ff7c41', '#f4b783'][i],
  ),
);
['F01', 'F06', 'F07', 'F08', 'F09'].forEach((id, i) =>
  marker(id, step * (i + 0.5), 2180, ['#a5cfff', '#c8a3ff', '#fff9df', '#ffbc77', '#ffa5bc'][i]),
);
function wording() {
  modes();
  document.documentElement.lang = en ? 'en' : 'zh-Hant';
  document.title = '043 · ' + t('title') + (en ? ' · Environment viewer' : ' · 地圖瀏覽');
  by('kind').textContent = en ? 'MAP VIEWER' : '地圖瀏覽';
  $('h1').textContent = t('title');
  by('lang').textContent = en ? '繁' : 'EN';
  for (const el of document.querySelectorAll('[data-i]')) {
    el.title = t(el.dataset.i);
    el.setAttribute('aria-label', el.title);
  }
  for (const [el, v] of pins)
    el.textContent = v.id === 'M03' ? (en ? 'Mirror Sea' : '水 · 鏡堤') : name(v);
  $('#pick b').textContent = current.id;
  $('#pick span').textContent = name(current);
  if (shop >= 0)
    $('#pick span').textContent =
      shopLots[shop].title[+en] + '  ' + (shop + 1) + ' / ' + shopLots.length;
  if (address) $('#pick span').textContent = address.id + ' · ' + address.name + ' · ' + address.form;
  by('pick').title = t('pick');
  by('info').textContent = atlas ? t('map') : t('inspect');
  if (inEgg())
    by('info').textContent = en ? 'Shell study · P to play or pause' : '孵化預覽 · P 播放或暫停';
  if (sites.includes(current.id))
    by('info').textContent = en ? '4 YARD　5 QUAY　6 SPIRE' : '4 製輪院　5 水門　6 暮塔';
  if (['C01', 'S01', 'S03'].includes(current.id))
    by('info').textContent = en ? '1 PLAZA　2 AVENUE　3 GATE' : '1 廣場　2 望塔街　3 五紋銅門';
  if (third.includes(current.id))
    by('info').textContent = en ? '7 GATE　8 DUSK　9 STAIRS' : '7 開門　8 暮街　9 雙梯';
  if (onAvenue()) by('info').textContent = en ? 'WASD · Stroll　P · Pause' : 'WASD · 漫步　P · 暫停';
  if (fields.includes(place.id))
    by('info').textContent = en ? 'N · Close-up　G · Gust' : 'N · 賞花　G · 陣風';
  if (afoot()) by('info').textContent = t('afoot');
  by('walk').setAttribute('aria-pressed', afoot());
  by('lens').hidden = current.id !== 'S06';
  by('lens').setAttribute('aria-pressed', compressed);
  if (current.id === 'S06')
    by('info').textContent = compressed
      ? en
        ? 'L · COMPRESSED VIEW'
        : 'L · 參考圖構圖'
      : en
        ? 'L · TRUE DISTANCE'
        : 'L · 實際距離';
  by('pins').hidden = !labels || current.id !== 'M01';
  by('names').hidden = current.id !== 'M01';
  by('names').setAttribute('aria-pressed', labels);
  by('sun').setAttribute('aria-pressed', evening);
  by('clock').setAttribute('aria-pressed', light.sky.live);
  dirty = true;
}
// 俯瞰直接畫到螢幕，其餘都走同一套後製。
const closeView = () => !atlas;
function resize() {
  governor.ease();
  if (quality === 'auto') budget = innerWidth < 790 ? 0.67 : 1;
  const a = innerWidth / innerHeight;
  const ratio = screenBudget(innerWidth, innerHeight, devicePixelRatio, quality, budget);
  if (
    renderer.getPixelRatio() !== ratio ||
    canvas.width !== Math.floor(innerWidth * ratio) ||
    canvas.height !== Math.floor(innerHeight * ratio)
  )
    renderer.setDrawingBufferSize(innerWidth, innerHeight, ratio);
  camera.aspect = a;
  camera.fov =
    (2 *
      Math.atan(
        Math.tan(((afoot() ? 58 : address ? (angleMode === 'roof' ? 56 : 81) : current.fov) * pi) / 360) /
          Math.min(
            1,
            atlas ? a * 1.12 : Math.max(0.65, ['S04', 'T01'].includes(current.id) ? a / 0.8 : a),
          ),
      ) *
      180) /
    pi;
  camera.clearViewOffset();
  if (current.id === 'S02' || current.id === 'S04') {
    const offset =
      (current.id === 'S02' ? 0.142 : -0.282) *
      Math.min(1, Math.tan((current.fov * pi) / 360) / Math.tan((camera.fov * pi) / 360));
    camera.setViewOffset(innerWidth, innerHeight, 0, innerHeight * offset, innerWidth, innerHeight);
  }
  if (['S03', 'S05'].includes(current.id)) {
    const offset = (0.5 * (6.74 / 81)) / Math.tan((camera.fov * pi) / 360);
    camera.setViewOffset(innerWidth, innerHeight, 0, -innerHeight * offset, innerWidth, innerHeight);
  }
  camera.updateProjectionMatrix();
  dirty = true;
}
function release() {
  keys.clear();
  pointers.clear();
  if (afoot()) clash?.command('guard-off');
  if (document.pointerLockElement) document.exitPointerLock();
}
function go(id, storeIndex = -1, site = null, angle = 'street') {
  if (afoot()) halt();
  cold = true;
  macro = null;
  previewEgg = false;
  elapsedEgg = 0;
  last = 0;
  address = site;
  angleMode = angle;
  shop = storeIndex;
  const v = views.find((s) => s.id === id) || views[0];
  current = v;
  id = v.id;
  if (id === 'S06') compressed = true;
  document.body.classList.toggle('atlas', id === 'M01');
  atlas = id.startsWith('M') && shop < 0 && !site;
  // 逛到別處時，夜晚和塔鐘保持不變。
  hour = light.sky.live ? light.sky.hour : hour === 2 ? 2 : +v.dusk;
  evening = hour > 0;
  release();
  const view = site ? townView(site, angle) : shop >= 0 ? shopCamera(shop) : v;
  place.enter(id, view.eye);
  finish.renew();
  camera.position.fromArray(view.eye);
  pivot.fromArray(view.target);
  if (inEgg()) {
    camera.position.fromArray(point(step, tower - 10.6, 0, hallFloor + 4.18));
    pivot.fromArray(point(step, tower, 0, hallFloor + 2.48));
  }
  camera.rotation.order = 'YXZ';
  camera.lookAt(pivot);
  camera.near = atlas ? 5 : address || shop >= 0 ? 0.32 : 0.16;
  camera.zoom = 1;
  spire.open(+(id === 'S05' || id === 'T01'));
  spire.upper(+(id === 'T03'));
  stroll = -1;
  light.set(hour, atlas);
  canvas.focus({ preventScroll: true });
  wording();
  resize();
  shared?.moved(id);
}
const projected = new T.Vector3();
// 共用選單與存檔，第一幕出現以後才載入。
let shared = null;
let cold = true,
  warming = false,
  gathering = false,
  pending = false,
  arriving = false,
  later = null,
  visits = 0;
window.floor43 = Object.freeze({
  get performance() {
    return meter.read();
  },
  // 進場後仍在背景準備鏡頭外的物件。
  get pending() {
    return pending || warming || arriving || !light.sky.whole;
  },
});
let lastGardenShadow = -1;
// 陰影以外的地方加進新東西時加一，四圈陰影一起重畫。
let swap = 0;
// 廣場的小動物。走遠以後停下，不佔資源。
let fauna = null,
  opened = false;
// 上次畫陰影時的時段，以及上一幀程式運算用掉的毫秒數。
let shaded = null,
  labour = 0;
const frameSize = new T.Vector2();
camera.layers.enable(LAYER);
let hudX, hudY, hudZ, bearing;
function render(waterOnly) {
  const walled =
    swift && ['C01', 'S01'].includes(current.id) && !address && shop < 0 && camera.position.length() < 300;
  // 地形搭好了但還在預備著色器時，去到看得見它的地方就直接顯示。
  if (landscape && !walled) land.visible = true;
  if (cold && !landscape && !walled) {
    // 花草和鏡頭都貼著地形走。地形還沒搭好就換到別處時，先等它。
    by('loading').hidden = false;
    raise().then(() => {
      land.visible = true;
      dirty = true;
    });
    dirty = false;
    return;
  }
  renderer.info.reset();
  const p = camera.position;
  const was = place.id,
    here = place.at(p, atlas || !!address || shop >= 0);
  // 走進另一區，說明列和按鈕跟著換。
  if (here !== was) wording();
  const zone = habitatIds.indexOf(here);
  landforms(p, zone);
  const inside = Math.hypot(p.x - center[0], p.z - center[2]) < 65;
  spire.spray.visible = here === 'S03' || here === 'S05';
  spire.roof.visible = !atlas && p.y < 380 && !['C01', 'S03', 'S05'].includes(here) && !onAvenue();
  spire.stair.visible = inside || here === 'S05' || here === 'T01';
  spire.hall.visible = inside || here === 'S05';
  light.dome.visible = current.id !== 'M01';
  // 跟隨塔鐘時，日落月升會換上對應的街燈與配色。
  if (light.sky.live && light.sky.hour !== hour) turn(light.sky.hour, true);
  const easing = light.focus(p, address || shop >= 0 ? 'shop' : onAvenue() ? 'avenue' : here, here, motion, place.roamed);
  erect(here);
  yard.visible = here === 'C02';
  harbor.visible = here === 'S02';
  deck.visible = harbor.visible || here === 'S04';
  spire.distant(deck.visible);
  if (here === 'S06') eveningAvenue ??= duskStreet(scene);
  if (eveningAvenue) eveningAvenue(here === 'S06', evening, p);
  spire.showInterior(here);
  ocean(here);
  if (sites.includes(here) || ['T01', 'S06'].includes(here)) spire.roof.visible = false;
  const top = topView(here);
  spire.root.visible = !top;
  if (top) {
    hall ??= crownHall(scene);
    spire.roof.visible = false;
  }
  if (hall) {
    const egg = inEgg() ? shellState(phase, elapsedEgg) : null;
    if (egg) showEggTime();
    hall(
      top,
      here === 'T02' ? (egg ? (egg.dual ? 3 : 1) : phase) : 0,
      here === 'T03',
      p,
      egg,
    );
  }
  if (onAvenue()) shops(strolling(p), true);
  else shops(shop);
  const inField = fields.includes(here);
  background.visible =
    (!inField && zone < 0) ||
    Math.hypot(p.x, p.z) < 1100 ||
    p.y > 80 ||
    p.x * sin(camera.rotation.y) + p.z * cos(camera.rotation.y) > 0;
  let herd = null;
  if (background.visible) {
    // 搭好一段就先送出它的著色器，顯示卡不必等整座城搭完才開工。
    city ??= buildCity(background, light.sun, () => {
      if (swift && !visits) finish.eager(scene, camera, closeView(), here);
    });
    herd = city(p, atlas, address ? 'town' : shop >= 0 ? 'shop' : here, compressed, swift);
  }
  // 廣場和望塔街先開門，行道樹隨後送到。其他地方一起出現。
  if (alongStreet() && !(swift && !opened)) {
    if (!avenues) {
      avenues = boulevards(scene);
      if (swift && visits === 1) {
        const { root } = avenues;
        avenues.held = true;
        avenues.update(camera, { show: true, inner: false });
        root.visible = false;
        arrivals.push([
          root,
          () => {
            avenues.held = false;
            root.visible = true;
            swap++;
            dirty = true;
          },
        ]);
        settle();
      }
    }
  }
  if (avenues && !avenues.held) avenues.update(camera, { show: alongStreet(), above: atlas, inner: !['C01', 'S01'].includes(here) });
  fauna = herd?.zoo ?? null;
  fauna?.write(camera, renderer.getDrawingBufferSize(frameSize));
  flowers(p, here, budget, evening, camera);
  realms.update(zone, p, budget, camera);
  if (address || shop >= 0 || /^[FEW]/.test(here)) spire.roof.visible = false;
  // 從廣場向外看，視錐止於市區霧層內，天空同步縮入遠裁面。
  const localPlaza = here === 'C01' && p.length() < 126 && p.y < 30;
  const localTown = !!address || shop >= 0 || onAvenue();
  const far = localTown && p.y < 30 ? 1280 : localPlaza ? 820 : 18000;
  if (camera.far !== far) {
    camera.far = far;
    camera.updateProjectionMatrix();
  }
  renderer.shadowMap.enabled = !atlas;
  camera.updateMatrixWorld();
  landscape?.(p, atlas, here, camera);
  // 廣場上看不到城外。地形遠在霧後，不必送去繪製。
  if (landscape && localPlaza) land.visible = false;
  scene.userData.lightRegion = address
    ? address.id + angleMode + hour
    : shop >= 0
      ? 'lot' + shop
      : onAvenue()
        ? 'avenue' + here
      : zone >= 0
        ? 'field' + zone + '-' + Math.round(state[zone].power * 2) + '-' + state[zone].revision
        : '';
  scene.userData.townInspection = !!address;
  scene.userData.flowerFocus = macro ? camera.position.distanceTo(pivot) : 0;
  scene.userData.roamed = place.roamed;
  scene.userData.meadowEco = (inField || zone >= 0) && budget < 0.75;
  // 花影隨風擺動，近處的陰影隔一小段時間重畫。
  if ((inField || zone >= 0) && clock.value - lastGardenShadow > (budget < 0.75 ? 0.4 : 0.18)) {
    lastGardenShadow = clock.value;
    waterOnly = false;
  }
  const mode = localTown ? 'shop' : here;
  // 位置一幀只算一次，主畫面、倒影和陰影共用。
  scenery.frame++;
  scene.updateMatrixWorld();
  if (!warming && !cold) {
    const scenes = [hour, shop, address?.id, background.visible, scenery.revision, land.visible, avenues?.root.visible, swap].join('/');
    shades.refresh(camera, scenes, lastGardenShadow, scenery.detail, place.roamed && hour === shaded);
    shaded = hour;
    crowd.update(camera, canvas.height, mode === 'C01' ? 0.642 : null, atlas);
  }
  front.on = mode[0] === 'W';
  if (cold) {
    // 著色器在背景編譯，介面照常回應，舊畫面保留到新場景可以完整繪製。
    cold = false;
    const visit = ++visits;
    by('loading').hidden = false;
    const alive = () => visit === visits;
    const early = swift && visit === 1 && !!herd;
    if (early) {
      // 擺設、動物、城外地形依次到齊，才算全部備妥。
      arriving = true;
      herd.all
        .then(raise)
        .then(() => {
          arrivals.push([
            land,
            () => {
              land.visible = true;
              dirty = true;
            },
          ]);
          settle();
        })
        .catch((e) => console.error('[floor-043] arrivals', e))
        .finally(() => settle().then(() => (arriving = false)).then(foresee));
    }
    // 其他情況下動物先組裝好，與街景一起編譯、一起出現。
    gathering = !early;
    const together = async () => {
      // 街景搭好才收單，搭建途中用到的紋理也交給背景。
      const filled = painted().then(relieve);
      if (!early) await filled;
      if (!alive()) return;
      if (herd && !early) {
        // 擺設會擋光，放好才取樣。動物不影響間接光，可以同時進行。
        await herd.props;
        if (!alive()) return;
        if (['C01', 'S01'].includes(mode)) {
          await finish.baked(closeView(), mode);
          if (!alive()) return;
          finish.light(camera, closeView(), mode)?.catch(() => {});
          // 動物還沒做好，先編譯其餘的著色器。
          await Promise.all([finish.ahead(scene, camera, closeView(), mode, alive), herd.all]);
        }
      }
      if (!alive()) return;
      gathering = false;
      const warmed = finish.warm(scene, camera, closeView(), mode, { alive, filled });
      // 材質清單已經列好。等編譯的空檔先清點街景。
      await crowd.ahead(alive);
      return warmed;
    };
    // 準備工作出錯也要進場，由渲染器在繪製時補編，不可停在載入畫面。
    const entered = together().catch((e) => {
      console.error('[floor-043] entry', e);
      gathering = false;
    });
    entered.then((rest) => {
      if (!alive()) return;
      warming = false;
      dirty = true;
      later = rest;
    });
    warming = true;
  }
  if (warming) return;
  finish.movers(afoot() ? trek.patches(camera) : [], afoot() && trek.brisk);
  finish(scene, camera, closeView(), mode, waterOnly);
  if (!opened) {
    opened = true;
    light.sky.show();
    crowd.refine();
    window.dispatchEvent(new CustomEvent('floor43-open'));
  }
  by('loading').hidden = true;
  if (later) {
    const rest = later;
    later = null;
    pending = true;
    const visit = visits;
    rest(() => {
      // 剛亮出來的物件還沒挑選過，下一幀一併檢查。
      scenery.revision++;
      dirty = true;
    }).finally(() => {
      if (visit === visits) pending = false;
    });
    settle().then(foresee);
  }
  meter.record(here, quality, budget, scene.userData.mainStats, closeView() ? finish.share : 1);
  const east = Math.round(p.x), north = Math.round(-p.z), height = Math.round(p.y);
  if (east !== hudX || north !== hudZ || height !== hudY) {
    hudX = east;
    hudZ = north;
    hudY = height;
    by('coord').textContent = 'E ' + east + '　N ' + north + '　↥ ' + height + ' m';
  }
  if (bearing !== camera.rotation.y) {
    bearing = camera.rotation.y;
    $('#compass svg').style.transform = 'rotate(' + bearing + 'rad)';
  }
  if (current.id === 'M01' && labels)
    for (const [el, v, pos] of pins) {
      const q = projected.copy(pos).project(camera);
      el.hidden =
        !labels || current.id !== 'M01' || Math.abs(q.x) > 0.94 || Math.abs(q.y) > 0.87 || q.z > 1;
      el.style.left = (q.x + 1) * 50 + '%';
      el.style.top = (1 - q.y) * 50 + '%';
    }
  dirty = easing || finish.restless || scenery.busy || shades.behind;
}
// ---- 步行 ----
let boarding = false,
  hud = null,
  // 上次記下的位置，以及站定的時刻。
  kept = null,
  stood = 0;
const tell = (zh, eng) => {
  const el = by('notice');
  el.textContent = en ? eng : zh;
  el.hidden = false;
  clearTimeout(tell.fade);
  tell.fade = setTimeout(() => (el.hidden = true), 3600);
};
async function board() {
  const [{ createTrek }, { createEncounter }, { createClash }, { createGauge }, rules] = await Promise.all([
    import('./trek.js'),
    import('./encounter.js'),
    import('./clash.js'),
    import('./gauge.js'),
    fetch(new URL('../../shared/stats/stats-rules.json', import.meta.url)).then((r) => r.json()),
  ]);
  // 走近才載入的人、物件和怪物，同樣先備妥著色器。
  const admit = (root, appear) => {
    arrivals.push([root, () => ((dirty = true), appear())]);
    settle();
  };
  const made = await createTrek({ scene, camera, sun: light.sun, admit });
  meet ??= createEncounter({
    get en() {
      return en;
    },
    release,
    focus: () => canvas.focus({ preventScroll: true }),
    tell,
    pay: async () => (await systems).pay(),
    check: async () => (await systems).check(),
  });
  const rank = () => shared?.rank ?? { level: 56, exp: 0, name: 'PLAYER' };
  gauge = createGauge({
    get en() {
      return en;
    },
    get pad() {
      return hud;
    },
    name: () => rank().name,
    exp: () => rank().exp,
    marks: () => meet.marks,
    press: fight,
    revive() {
      clash.revive();
      trek.to(entrance, Math.atan2(camp[0].x - entrance.x, camp[0].z - entrance.z) + Math.PI);
      canvas.focus({ preventScroll: true });
    },
  });
  clash = createClash({
    scene,
    camera,
    sun: light.sun,
    trek: made,
    admit,
    rules,
    gauge,
    host: {
      level: () => rank().level,
      quiet: () => !motion,
      hitRealm: (i, hit) => realms.hit(i, hit, motion, false),
      sound: () => prefs,
      async earn(gain) {
        await shared?.earn(gain);
        const lv = rank().level;
        if (lv <= clash.duel.hero.level) return;
        clash.raise(lv);
        gauge.rank(lv);
      },
    },
  });
  made.fight = clash;
  // 先備妥著色器再現身，走動途中不會停住。
  arrivals.push([made.root, () => ((dirty = true), made.appear())]);
  return made;
}
// 步行時的一個戰鬥動作。回傳有沒有做成。
function fight(name) {
  if (!afoot() || !clash || meet.open || clash.dead) return false;
  // 附近沒有怪物時，滑鼠左鍵留給轉鏡頭。
  if (name === 'attack' && !hud && !clash.hot) return false;
  // 觸控沒有鎖定鍵，出手時自動鎖定最近的對手。
  if (hud && ['attack', 'skill', 'burst'].includes(name) && !clash.focus) clash.command('lock');
  return clash.command(name, trek.wayOf(keys));
}
// 由目前看的地方走起。spot 是存檔裡上次走到的位置。
async function walk(spot = null) {
  if (boarding || !opened) return;
  boarding = true;
  by('walk').disabled = true;
  if (!trek) tell('正在載入角色', 'Loading the character');
  try {
    trek ??= await board();
    const located = !!address || shop >= 0,
      // 走開過的鏡頭和指定的門牌就地走起，其餘從機位的起點出發。
      from = spot ?? (located || (place.roamed && !atlas) ? { ...camera.position } : null),
      look = spot?.yaw ?? camera.rotation.y,
      plan = setOut(current.id, from);
    if (atlas || located || current.id !== plan.id) go(plan.id);
    const p = plan.spot ?? { x: camera.position.x, y: 0, z: camera.position.z };
    if (!trek.begin(p, plan.here ? look : camera.rotation.y)) throw Error('no ground near ' + plan.id);
    // 觸控按鍵晚一步才到，互動先接上。
    meet.begin(trek, null);
    if (plan.afar) tell('海面和塔裡還不能步行，先從水門出發', 'The sea and the tower are not walkable yet. Starting at the water gate');
    else by('notice').hidden = true;
    document.body.classList.add('afoot');
    clash.level(shared?.rank.level ?? 56);
    gauge.root.classList.toggle('calm', !motion);
    gauge.begin();
    document.body.classList.remove('clean');
    if (matchMedia('(pointer: coarse)').matches) {
      const { mountTouch } = await import('./trek.js');
      const mounted = await mountTouch(actionAdapter(host.controls), (dx, dy) => trek.turn(dx, dy)).catch((e) => console.error('[floor-043] touch', e));
      if (afoot()) hud = mounted;
      else mounted?.destroy();
    }
    document.body.classList.toggle('pad', !!hud);
    if (hud) {
      meet.begin(trek, hud);
      gauge.begin();
    }
    release();
    wording();
    resize();
    settle();
  } catch (e) {
    console.error('[floor-043] walk', e);
    if (afoot()) halt();
    tell('角色載入失敗，仍可瀏覽地圖', 'The character failed to load. The map still works');
  } finally {
    boarding = false;
    by('walk').disabled = false;
  }
}
// 回到地圖瀏覽，鏡頭留在原地。
function halt() {
  meet.leave();
  gauge.leave();
  if (document.pointerLockElement) document.exitPointerLock();
  shared?.walked(trek.at);
  trek.end();
  hud?.destroy();
  hud = null;
  document.body.classList.remove('afoot', 'pad');
  release();
  pivot.copy(camera.position).add(camera.getWorldDirection(new T.Vector3()));
  wording();
  resize();
}
function change(n) {
  go(views[(views.indexOf(current) + n + views.length) % views.length].id);
}
function zoom(f) {
  if (afoot()) return trek.zoom(1 / f);
  camera.zoom = T.MathUtils.clamp(camera.zoom * f, 0.68, atlas ? 12 : 5);
  camera.updateProjectionMatrix();
  dirty = true;
}
function grade(level) {
  quality = level;
  budget = quality === 'eco' || (quality === 'auto' && innerWidth < 790) ? 0.67 : 1;
  resize();
}
function show(help) {
  release();
  $('h2').textContent = t(help ? 'help' : 'pick');
  const list = $('section');
  list.replaceChildren();
  if (help) {
    const p = document.createElement('p');
    p.textContent = t('instructions');
    const label = document.createElement('label');
    label.textContent = en ? 'Graphics　' : '畫質　';
    const qualityList = document.createElement('select');
    for (const [key, zh, english] of [
      ['auto', '自動', 'Auto'],
      ['high', '高畫質', 'High'],
      ['eco', '節能', 'Eco'],
    ])
      qualityList.add(new Option(en ? english : zh, key, false, quality === key));
    qualityList.onchange = () => {
      grade(qualityList.value);
      prefs.quality = Object.keys(grades).find((k) => grades[k] === quality);
      writePrefs(store, prefs);
    };
    label.append(qualityList);
    list.append(label);
    list.append(p);
  } else
    for (const v of views) {
      const btn = document.createElement('button'),
        num = document.createElement('b');
      num.textContent = v.id;
      btn.append(num, name(v));
      if (v === current) btn.className = 'current';
      btn.onclick = () => {
        panel.close();
        go(v.id);
      };
      list.append(btn);
    }
  canvas.focus();
  panel.showModal();
}
function turn(next, live = false) {
  if (!live && light.sky.live) light.sky.follow(false);
  hour = next;
  evening = hour > 0;
  light.set(hour, atlas);
  wording();
}
const actions = {
  lens: () => {
    compressed = !compressed;
    wording();
  },
  help: () => show(true),
  walk: () => (afoot() ? halt() : walk()),
  system: () => systems.then((s) => s.open()).catch(() => {}),
  pick: () => show(false),
  close: () => panel.close(),
  lang: () => {
    en = !en;
    wording();
  },
  names: () => {
    labels = !labels;
    wording();
  },
  sun: () => {
    turn((hour + 1) % 3);
  },
  clock: () => {
    const on = !light.sky.live,
      now = light.sky.follow(on);
    if (on) turn(now, true);
    else turn(+current.dusk);
  },
  home: () => go('M01'),
  reset: () => (afoot() ? trek.home() : go(current.id, shop, address, angleMode)),
  next: () => change(1),
  back: () => change(-1),
  plus: () => zoom(1.28),
  minus: () => zoom(1 / 1.28),
};
for (const [id, fn] of Object.entries(actions))
  by(id).onclick = () => {
    fn();
    if (!panel.open) canvas.focus();
  };
panel.addEventListener('cancel', (e) => {
  e.preventDefault();
  panel.close();
  canvas.focus();
});
panel.addEventListener('close', () => canvas.focus());
panel.addEventListener('click', (e) => {
  if (e.target === panel) panel.close();
});
function pan(dx, dz, dy = 0) {
  if (current.id === 'S06' && compressed) {
    compressed = false;
    wording();
  }
  const a = camera.rotation.y,
    delta = new T.Vector3(dx * cos(a) + dz * sin(a), dy, -dx * sin(a) + dz * cos(a));
  const y = footing(place.id, camera.position);
  if (!dy) {
    const next = footing(place.id, camera.position.clone().add(delta));
    // 貼著地面走。從城裡走進花海或山地時，自動站到地面上。
    if (next !== null) {
      if (y !== null && camera.position.y - y < 3.25 && camera.position.y > y + 0.4) delta.y = next - y;
      else if (camera.position.y < next + 0.4) delta.y = next + 1.72 - camera.position.y;
    }
  }
  camera.position.add(delta);
  pivot.add(delta);
  if (shop >= 0) {
    const next = closestShop(shop, camera.position);
    if (next !== shop) {
      shop = next;
      wording();
    }
  }
  dirty = true;
}
canvas.oncontextmenu = (e) => e.preventDefault();
canvas.onwheel = (e) => {
  e.preventDefault();
  zoom(Math.exp(-0.001 * e.deltaY));
};
canvas.onpointerdown = (e) => {
  canvas.focus();
  clash?.wake();
  if (afoot() && e.pointerType === 'mouse') {
    if (e.button === 2) fight('guard');
    // 進入戰鬥後滑鼠歸鏡頭管，移動就能轉，左鍵只管出劍。
    if (e.button === 0 && !controlled() && fight('attack') && !document.pointerLockElement) canvas.requestPointerLock?.()?.catch?.(() => {});
    if (document.pointerLockElement) return;
  }
  try {
    canvas.setPointerCapture(e.pointerId);
  } catch {
    // 滑鼠剛交給鏡頭鎖定時不能再抓指標，也不需要。
    return;
  }
  pointers.set(e.pointerId, e);
};
canvas.onpointerup =
  canvas.onpointercancel =
  canvas.onlostpointercapture =
    (e) => {
      pointers.delete(e.pointerId);
      if (afoot() && !(e.buttons & 2)) fight('guard-off');
    };
document.addEventListener('pointerlockchange', () => pointers.clear());
canvas.onpointermove = (e) => {
  if (document.pointerLockElement === canvas) {
    if (afoot()) trek.turn(e.movementX * 0.6, e.movementY * 0.6);
    return;
  }
  const prev = pointers.get(e.pointerId);
  if (!prev) return;
  pointers.set(e.pointerId, e);
  if (pointers.size > 1) {
    const other = [...pointers.values()].find((o) => o !== e),
      dist = (q) => Math.max(2, Math.hypot(q.clientX - other.clientX, q.clientY - other.clientY));
    zoom(dist(e) / dist(prev));
    return;
  }
  const dx = e.clientX - prev.clientX,
    dy = e.clientY - prev.clientY;
  if (afoot()) {
    trek.turn(dx, dy);
    return;
  }
  if (atlas) {
    if (e.buttons === 2) {
      const f = camera.position.distanceTo(pivot) / innerHeight / camera.zoom;
      pan(-dx * f, -dy * f);
    } else {
      const sph = new T.Spherical().setFromVector3(camera.position.clone().sub(pivot));
      sph.theta -= dx * 0.006;
      sph.phi = T.MathUtils.clamp(sph.phi - dy * 0.005, 0.0001, 1.48);
      camera.position.setFromSpherical(sph).add(pivot);
      camera.lookAt(pivot);
    }
  } else {
    camera.rotation.y -= (dx * 0.004) / camera.zoom;
    camera.rotation.x = T.MathUtils.clamp(camera.rotation.x - (dy * 0.004) / camera.zoom, -1.565, 1.565);
  }
  dirty = true;
};
// 試行共用鍵位時，滑鼠攻擊由共用模組送來。
const controlled = () => prefs.desk;
// 步行時的戰鬥按鍵。
const moves = { e: 'skill', q: 'burst', ' ': 'dodge', c: 'guard', tab: 'lock', z: 'potion', x: 'crystal' };
canvas.onkeydown = (e) => {
  if (
    panel.open ||
    e.isComposing ||
    e.ctrlKey ||
    e.altKey ||
    e.metaKey ||
    document.activeElement !== canvas
  )
    return;
  const k = e.key.toLowerCase();
  if (afoot() && moves[k]) {
    e.preventDefault();
    if (!e.repeat) fight(moves[k]);
    return;
  }
  if (['w', 's', 'a', 'd', 'q', 'e', 'shift'].includes(k)) {
    keys.add(k);
    return;
  }
  if (e.repeat) return;
  if (k === 'escape') {
    // 不攔下的話，瀏覽器會用同一次 Esc 把剛開的選單關掉。
    e.preventDefault();
    actions.system();
  }
  if (k === 'v') actions.walk();
  if (k === 'j') systems.then((s) => s.open('journal')).catch(() => {});
  if (k === 'f' && afoot()) meet.use({ id: 'world.interact', target: meet.target });
  if (k === 'h') document.body.classList.toggle('clean');
  if (k === 'r') actions.reset();
  // 步行時不用單鍵換機位，免得走到一半被帶走。
  if (afoot() && k !== 'g' && k !== 'p') return;
  if (['1', '2', '3'].includes(k)) go(['C01', 'S01', 'S03'][Number(k) - 1]);
  if (['7', '8', '9'].includes(k)) go(third[Number(k) - 7]);
  if (['4', '5', '6'].includes(k)) go(sites[Number(k) - 4]);
  if (k === 'arrowright') change(1);
  if (k === 'arrowleft') change(-1);
  if (fields.includes(place.id) && k === 'n') closely();
  if (k === 'g') sendGust();
  if (k === 'p' && inEgg()) toggleEgg();
  if (
    k === 'p' &&
    (onAvenue() ||
      shop >= 0 ||
      ['C01', 'S01', 'S02', 'S04', 'S03', 'S05', 'F04', 'F05', 'E01', ...worlds, ...fields].includes(current.id))
  ) {
    motion = !motion;
    dirty = true;
  }
  if (k === 'p' && isGarden(place.id)) {
    modes();
  }
  if (k === 'l' && current.id === 'S06') actions.lens();
};
canvas.onkeyup = (e) => {
  const k = e.key.toLowerCase();
  keys.delete(k);
  if (k === 'c' && afoot()) fight('guard-off');
};
canvas.onblur = release;
window.addEventListener('blur', release);
document.addEventListener('visibilitychange', () => {
  release();
  last = 0;
  governor.ease();
});
window.addEventListener('resize', resize);
const governor = shareGovernor(),
  due = cadence(),
  animatedViews = new Set(['S02', 'S04', 'S03', 'S05', 'F04', 'E01', ...worlds, ...fields]);
let last = 0,
  lastWave = 0,
  moved = 0,
  motion = !prefs.quiet;
const sheet = by('window');
function frame(now) {
  const frameDt = last ? Math.max(0, (now - last) / 1000) : 0,
    dt = Math.min(0.05, frameDt);
  last = now;
  // 登入動畫還在播時，場景先搭好第一幕，然後停下讓路。
  if (panel.open || sheet.open || document.hidden || (arrival.pending && opened)) {
    last = 0;
    requestAnimationFrame(frame);
    return;
  }
  advanceEgg(Math.min(0.35, frameDt));
  if (afoot()) {
    // 換了地方還在準備時先站著等。
    if (!warming && !cold) {
      if (trek.advance(dt, keys, motion)) dirty = true;
      meet.update(trek.at);
      // 打完一會兒就把滑鼠還給玩家。
      if (document.pointerLockElement && !clash.hot) document.exitPointerLock();
    }
    if (trek.speed) stood = now;
    else if (now - stood > 1500 && (!kept || Math.hypot(kept.x - trek.at.x, kept.z - trek.at.z) > 3)) {
      kept = trek.at;
      shared?.walked(kept);
    }
  } else if (keys.size) {
    const speed =
        (atlas
          ? 830
          : address || shop >= 0 || onAvenue()
            ? 4.3
            : fields.includes(current.id)
              ? 2.6
              : worlds.includes(current.id)
                ? 4.5
                : 18) *
        dt *
        (keys.has('shift') ? 5 : 1),
      down = (k) => (keys.has(k) ? speed : 0);
    pan(down('d') - down('a'), down('s') - down('w'), down('e') - down('q'));
  }
  const coast = onAvenue() || shop >= 0 || animatedViews.has(place.id);
  const playing = coast && motion && !document.hidden && !panel.open;
  if (playing) time.value += dt;
  if (motion && !document.hidden && !panel.open) {
    const elapsed = Math.min(0.35, frameDt);
    flow.value += weather() * elapsed;
    tick(elapsed);
  }
  // 完整的天空編好了，正在淡入。
  if (light.sky.dawning) dirty = true;
  let astir = false,
    pace = 0;
  const company = fauna || afoot();
  if (company && motion && !warming && !cold) {
    // 步行時動物看的是人，不是鏡頭。
    fauna?.advance(frameDt, afoot() ? trek.eye : camera.position);
    // 鏡頭剛停下的片刻不接手，拖曳視角途中不必為此多畫一次街景。
    if (!dirty && !playing && now - moved > 120 && now - lastWave >= 1000 / 31) {
      pace = Math.max(fauna?.write(camera) ?? 0, afoot() ? 31 : 0);
      astir = pace > 0 && now - lastWave >= 1000 / pace;
    }
  }
  if ((dirty || playing) && due(now, isGarden(place.id) ? 60 : 25, dirty)) {
    // 只採用連續繪製的樣本，靜止期間的限幀與休眠不是 GPU 壓力。
    const continuous = !warming && !cold && now - lastWave <= frameDt * 1000 + 0.5;
    finish.share = governor.next(continuous ? frameDt : 0, labour, quality);
    lastWave = moved = now;
    const start = performance.now();
    render(!dirty);
    labour = performance.now() - start;
  } else if (astir) {
    lastWave = now;
    finish.stir(scene, camera, closeView(), address || shop >= 0 ? 'shop' : place.id, [
      ...(fauna?.patches ?? []),
      ...(afoot() ? trek.patches(camera) : []),
    ]);
    // 間接光開始換新的一份，底圖也要跟著換，不能只換動物周圍。
    if (finish.restless) dirty = true;
  } else if (!pace && opened && !warming && !cold && !playing && now - moved > (company && motion ? 160 : 0)) {
    // 停下來以後補畫十幾幀，把畫面疊細，然後完全停下，不佔用顯示卡。
    finish.rest(scene, camera, closeView(), address || shop >= 0 || onAvenue() ? 'shop' : place.id);
  }
  requestAnimationFrame(frame);
}
window.addEventListener('hashchange', () => go(location.hash.slice(1) || 'M01'));
// 街景顯示以後，依次把做好的擺設、動物和城外地形放進來。
const arrivals = [];
let settling = null;
const settle = () => (settling ??= arrange().finally(() => (settling = null)));
async function arrange() {
  while (arrivals.length && !warming && !cold) {
    // 同時到的一起送編譯，背景的執行緒可以同時處理。編好一件亮一件。
    const batch = arrivals.splice(0).map(([detail, appear]) => {
      // 地形先按目前位置決定哪些要顯示，再準備。
      if (detail === land) landscape(camera.position, atlas, place.id, camera);
      // 只為避免停頓。失敗也要出現，由渲染器在繪製時補編。
      return [Promise.resolve(finish.warm(scene, camera, closeView(), current.id, { root: detail })).catch(() => {}), appear];
    });
    for (const [ready, appear] of batch) {
      await ready;
      appear();
      await breath();
    }
  }
}
// 開場都到齊以後，把別區的著色器也備好。只做一次，換機位時讓路。
let foreseen = false;
async function foresee() {
  if (foreseen || !land.visible || arriving) return;
  foreseen = true;
  await breath();
  await finish.afar(scene, camera, closeView(), () => !warming && !cold, () => !keys.size && !pointers.size && performance.now() - moved > 600, sample()).catch((e) => console.warn('[floor-043] afar', e));
}
// 晚到的小動物先隱藏，著色器備妥才出現，避免走動途中停頓。
window.addEventListener('floor43-props-built', ({ detail }) => {
  const appear = () => {
    detail.visible = true;
    // 逐件到齊，陰影分幾幀補上，不必每件都整張重畫。
    if (opened) scenery.detail++;
    else scenery.revision++;
    dirty = true;
    window.dispatchEvent(new CustomEvent('floor43-props-ready'));
  };
  if (gathering) appear();
  else {
    arrivals.push([detail, appear]);
    settle();
  }
});
const host = {
  canvas,
  views,
  name,
  go,
  release,
  help: () => show(true),
  focus: () => canvas.focus(),
  get en() {
    return en;
  },
  get current() {
    return current.id;
  },
  get busy() {
    return panel.open || arrival.pending || !!meet?.open;
  },
  get target() {
    return afoot() ? meet.target : inEgg() ? 'egg' : undefined;
  },
  get quality() {
    return quality;
  },
  set quality(level) {
    grade(level);
  },
  get motion() {
    return motion;
  },
  set motion(on) {
    motion = on;
    dirty = true;
    gauge?.root.classList.toggle('calm', !on);
    modes();
  },
  get afoot() {
    return afoot();
  },
  walk,
  // 讀到存檔以後補上等級，打開聲音時順便解鎖音效。
  ranked: () => clash?.level(shared?.rank.level ?? 56),
  sounding: () => clash?.wake(),
  controls: {
    keys,
    fight,
    get afoot() {
      return afoot();
    },
    release,
    zoom,
    help: () => show(true),
    reset: () => actions.reset(),
    walk: () => actions.walk(),
    hatch: toggleEgg,
    interact: (e) => meet.use(e),
    pause: () => (host.motion = !motion, true),
    gust: sendGust,
  },
};
const systems = new Promise((ready) => window.addEventListener('floor43-open', ready, { once: true }))
  .then(() => import('./systems.js'))
  .then((m) => (shared = m.connect(host)));
systems.catch((e) => {
  // 共用模組打不開時地圖照常使用，把原因寫在按鈕上。
  console.error('[floor-043] systems', e);
  by('system').disabled = true;
  text.system = ['系統選單載入失敗，請重新整理', 'System menu failed to load. Please refresh'];
  wording();
});
const args = new URLSearchParams(location.search);
if (!args.has('quality') && prefs.quality !== 'auto') {
  quality = grades[prefs.quality];
  budget = quality === 'eco' ? 0.67 : 1;
}
if (args.get('quality') === 'high') {
  quality = 'high';
  budget = 1;
}
if (args.get('quality') === 'eco') {
  budget = 0.67;
  quality = 'eco';
}
const entryField = fields.indexOf(location.hash.slice(1));
const phaseIndex = Number(args.get('phase'));
if (Number.isInteger(phaseIndex) && phaseIndex >= 0 && phaseIndex < phases.length) phase = phaseIndex;
const storeNumber = Number(args.get('shop'));
const located = args.has('lot') && visit(args.get('lot'), args.get('view') || 'street');
if (!located) {
  if (Number.isInteger(storeNumber) && storeNumber >= 1 && storeNumber <= shopLots.length)
    inspect(storeNumber - 1);
  else go(location.hash.slice(1) || 'F01');
}
if (entryField >= 0 && args.get('macro') === '1') closely();
if (args.get('time') === 'live') actions.clock();
if (args.get('time') === 'night') turn(2);
requestAnimationFrame(frame);
// 塔鐘走動時，靜止的畫面也定期更新天色。
setInterval(() => {
  if (light.sky.live) dirty = true;
}, 20000);
function adjacent(d) {
  const set = town.filter((q) => q.type === address.type && q.i === address.i);
  visit(set[(set.indexOf(address) + d + set.length) % set.length].id, angleMode);
}
function directory() {
  release();
  const list = $('section');
  list.replaceChildren();
  $('h2').textContent = en ? 'Town index' : '五梭城地籍與樹木';
  const row = document.createElement('div');
  row.className = 'filters';
  const selects = [wards, uses].map((items, j) => {
    const node = document.createElement('select');
    node.setAttribute('aria-label', en ? (j ? 'Use' : 'Ward') : j ? '用途' : '街區');
    node.add(new Option(en ? (j ? 'All uses' : 'All wards') : j ? '全部用途' : '五街', ''));
    items.forEach((item, i) => node.add(new Option(item, '' + i)));
    row.append(node);
    return node;
  });
  const input = document.createElement('input');
  input.placeholder = en ? 'Address, species or use' : '門牌、樹種或用途';
  input.type = 'search';
  const total = document.createElement('span');
  row.append(input, total);
  list.append(row);
  const draw = () => {
    while (list.lastChild !== row) list.lastChild.remove();
    const [i, type] = selects.map((el) => el.value);
    const result = town.filter(
      (q) =>
        (i === '' || q.i === +i) &&
        (type === '' || q.type === +type) &&
        (q.id + q.name + q.form).includes(input.value.trim().toUpperCase()),
    );
    total.textContent = result.length + (en ? ' results' : ' 筆');
    let start = 0;
    const more = document.createElement('button');
    more.textContent = en ? 'More ↓' : '更多 ↓';
    function page() {
      more.remove();
      for (const q of result.slice(start, start + 54)) {
        const btn = document.createElement('button');
        btn.textContent = q.id + ' · ' + q.name + '  ' + q.form;
        btn.onclick = () => {
          panel.close();
          visit(q.id);
        };
        list.append(btn);
      }
      start += 54;
      if (start < result.length) list.append(more);
    }
    more.onclick = page;
    page();
  };
  input.oninput = draw;
  for (const node of selects) node.onchange = draw;
  draw();
  panel.showModal();
  input.focus();
}
