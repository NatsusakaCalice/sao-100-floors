// Floor 029 published dictionary source records: upstream 67e5a863. Missing translations remain local.
import {COMMON_BUNDLES} from "../../../shared/i18n/common.mjs";
export const FLOOR_TERMS = {
  "boss-floor-029": {
    "zh-Hant": "負舟霜犎・洛德倫",
    "en": "Lodrun, the Hullbearer"
  },
  "floor029.floor": {
    "zh-Hant": "第 29 層：薄冰湖與繫舟鎮",
    "en": "Floor 29: Thin Ice Lake and Moorwick"
  },
  "acc-f029-unsinking-anchor": {
    "zh-Hant": "不沉錨"
  },
  "eq-f029-linewalker-sword": {
    "zh-Hant": "巡線者長劍"
  },
  "eq-f029-spiked-boots": {
    "zh-Hant": "釘鞋"
  },
  "item-f029-postal-marks": {
    "zh-Hant": "船郵戳",
    "en": "Ferry postmarks"
  },
  "item-f029-third-crossing-banner": {
    "zh-Hant": "第三渡隊的旗",
    "en": "Banner of the Third Crossing"
  },
  "mat-f029-gate-iron": {
    "zh-Hant": "閘門黑岩鐵"
  },
  "mat-f029-ice-claw": {
    "zh-Hant": "冰鉗尖"
  },
  "mat-f029-rime-fang": {
    "zh-Hant": "霜鬃狼牙"
  },
  "use-f029-healing-potion": {
    "zh-Hant": "回復藥水"
  },
  "use-f029-lamp-oil": {
    "zh-Hant": "燈油"
  },
  "char-f029-beran": {
    "zh-Hant": "貝蘭",
    "en": "Beran"
  },
  "char-f029-hedda": {
    "zh-Hant": "荷妲",
    "en": "Hedda"
  },
  "char-f029-rowan": {
    "zh-Hant": "洛棠",
    "en": "Rowan"
  },
  "char-f029-tavi": {
    "zh-Hant": "塔維",
    "en": "Tavi"
  },
  "quest-f029-eight-nameplates": {
    "zh-Hant": "八塊船牌",
    "en": "Eight Nameplates"
  },
  "quest-f029-missing-weight": {
    "zh-Hant": "秤上少了一人",
    "en": "The missing weight"
  },
  "quest-f029-old-ice-crab": {
    "zh-Hant": "沉舟灣的老鑿冰蟹",
    "en": "The Old Crab of Wreck Bay"
  },
  "quest-f029-third-beat": {
    "zh-Hant": "回聲的第三拍",
    "en": "The third beat"
  },
  "quest-f029-three-unlit-lamps": {
    "zh-Hant": "三盞沒點的燈",
    "en": "Three Unlit Lamps"
  },
  "quest-f029-tomorrow": {
    "zh-Hant": "寄給明天的信",
    "en": "Letter to tomorrow"
  },
  "quest-f029-two-shores": {
    "zh-Hant": "一壺分兩岸",
    "en": "One flask, two shores"
  },
  "quest-f029-unfinished-crossing": {
    "zh-Hant": "未完的渡線",
    "en": "The Unfinished Crossing"
  },
  "f029_crossing_thrust": {
    "zh-Hant": "渡線突刺",
    "en": "Crossing Thrust"
  },
  "f029_ice_cleaver": {
    "zh-Hant": "破冰斬",
    "en": "Ice Cleaver"
  }
};
export const dictionaryEnglish = Object.freeze({
  ...Object.fromEntries(Object.entries(COMMON_BUNDLES['zh-Hant']).filter(([key])=>COMMON_BUNDLES.en[key]).map(([key,zh])=>[zh,COMMON_BUNDLES.en[key]])),
  ...Object.fromEntries(Object.values(FLOOR_TERMS).filter(row=>row.en).map(row=>[row['zh-Hant'],row.en]))
});
