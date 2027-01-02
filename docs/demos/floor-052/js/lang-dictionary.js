// N05 published Floor 052 sources at upstream 67e5a863; untranslated fields remain absent.
import {COMMON_BUNDLES} from "../../../shared/i18n/common.mjs";
import {terms} from "./lang-terms.mjs";
export const SOURCE_TERMS = {
  "boss-floor-052": {
    "zh-Hant": "司秤獸・鐵頷",
    "en": "Ironjaw, Keeper of the Scale"
  },
  "floor052.floor": {
    "zh-Hant": "第 52 層：懸穀城與逆秤糧廊",
    "en": "Floor 52: Hanging Granaries"
  },
  "acc-f052-zero-weight": {
    "zh-Hant": "零點砝碼"
  },
  "eq-f052-balancer-sword": {
    "zh-Hant": "平衡者長劍"
  },
  "eq-f052-band": {
    "zh-Hant": "搬運腕帶"
  },
  "eq-f052-boots": {
    "zh-Hant": "巡倉短靴"
  },
  "eq-f052-carry-frame": {
    "zh-Hant": "揹架"
  },
  "eq-f052-vest": {
    "zh-Hant": "鉚釘護胸"
  },
  "eq-f052-windproof-cloak": {
    "zh-Hant": "防風斗篷"
  },
  "mat-f052-awn": {
    "zh-Hant": "麥芒麻"
  },
  "mat-f052-cold-iron": {
    "zh-Hant": "鏽秤冷鐵"
  },
  "mat-f052-gum": {
    "zh-Hant": "韌木樹脂"
  },
  "mat-f052-iron-tooth": {
    "zh-Hant": "倉鼠鐵齒"
  },
  "mat-f052-ore": {
    "zh-Hant": "河床銅砂"
  },
  "mat-f052-weevil-shell": {
    "zh-Hant": "穀象硬殼"
  },
  "use-f052-bell-pin": {
    "zh-Hant": "風鈴的銷子"
  },
  "use-f052-healing-potion": {
    "zh-Hant": "回復藥水"
  },
  "char-f052-marta": {
    "zh-Hant": "瑪塔",
    "en": "Marta"
  },
  "char-f052-nilo": {
    "zh-Hant": "尼洛",
    "en": "Nilo"
  },
  "char-f052-osla": {
    "zh-Hant": "烏絲菈",
    "en": "Osla"
  },
  "char-f052-sig": {
    "zh-Hant": "希格",
    "en": "Sig"
  },
  "char-f052-yandi": {
    "zh-Hant": "雁荻",
    "en": "Yandi"
  },
  "quest-f052-eight-ledger-pages": {
    "zh-Hant": "對不上的帳",
    "en": "Eight Pages That Do Not Add Up"
  },
  "quest-f052-old-weevil": {
    "zh-Hant": "舊秤場的老穀象",
    "en": "The Old Weevil of the Scale Yard"
  },
  "quest-f052-one-sack-short": {
    "zh-Hant": "少一袋的冬天",
    "en": "One Sack Short of Winter"
  },
  "quest-f052-wind-bell-pins": {
    "zh-Hant": "風鈴的銷子",
    "en": "Pins for the Wind Bells"
  },
  "f052_hopper_drop_thrust": {
    "zh-Hant": "落斗突刺",
    "en": "Hopper-Drop Thrust"
  },
  "f052_scale_breaker": {
    "zh-Hant": "斷秤斬",
    "en": "Scale Breaker"
  }
};
export const sourceBundles = Object.fromEntries(Object.keys(COMMON_BUNDLES).map(locale=>[locale,Object.fromEntries(Object.entries(SOURCE_TERMS).filter(([,row])=>row[locale]).map(([id,row])=>[id,row[locale]]))]));
const from=(z,e)=>Object.fromEntries(Object.entries(z).filter(([id])=>e[id]).map(([id,zh])=>[zh,e[id]]));
export const dictionaryEnglish=Object.freeze({...from(terms['zh-Hant'],terms.en),...from(COMMON_BUNDLES['zh-Hant'],COMMON_BUNDLES.en),...from(sourceBundles['zh-Hant'],sourceBundles.en)});
