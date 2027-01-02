// 鎮上的物價。玩家替誰做過事，價錢就跟著動。每一筆都說得出理由
const RULES={
 potion:[300,[[g=>!!g.crossing?.s?.end,240,'八條航線通了，藥不用再從塔那邊繞'],[g=>g.tales.done('sled'),270,'郵驛的藥橇每天準時到']]],
 spikes:[900,[[g=>g.tales.done('grit'),720,'風車又轉了，冰上有砂，釘鞋沒那麼搶手']]],
 trout:[180,[]], // 班諾說價錢不變，這不是魚的錯
 inn:[480,[[g=>g.lampQ>=2,420,'湖上有燈，敢過夜的渡客多了']]]
};
// 各處的店。sell 是店裡賣的，buy 是店裡收的。本地出的東西便宜，收購價大約是售價的三分之一
export const STALLS={
 ...{
 "orlo": {
  "zh": "回秤皮行",
  "en": "Second Weigh",
  "note": "曬乾才收，雪水的分量不算錢。",
  "sell": {
   "resin": 160
  },
  "buy": {
   "fang": 115
  }
 },
 "nemi": {
  "zh": "雪靴鋪",
  "en": "Snow Boots",
  "note": "一卷銅線能補四雙鞋。",
  "sell": {
   "wire": 185
  },
  "buy": {
   "claw": 90
  }
 },
 "lumi": {
  "zh": "藍砂窗",
  "en": "Blueglass",
  "note": "碎片留下來，明早再熔一爐。",
  "sell": {
   "salt": 155
  },
  "buy": {
   "iron": 145
  }
 },
 "kerr": {
  "zh": "油罐車",
  "en": "Oil Cart",
  "note": "回程的空車只載松脂。",
  "sell": {
   "iron": 395
  },
  "buy": {
   "resin": 75
  }
 },
 "renn": {
  "zh": "北嶺銅作",
  "en": "Ridge Copper",
  "note": "每一捲都量過，正好繞屋一圈。",
  "sell": {
   "wire": 175
  },
  "buy": {
   "salt": 70
  }
 }
},
 ika:{zh:'伊珂的松脂攤',en:'Ika’s Resin Stall',note:'同一棵樹只割一刀，所以每天就這麼多。',sell:{resin:170},buy:{claw:80}},
 una:{zh:'烏娜的皮毛棚',en:'Una’s Fur Shed',note:'只收，不賣。她說賣狼牙的人，遲早會去打不該打的狼。',sell:{},buy:{fang:110,claw:95}},
 dirk:{zh:'迪爾克的打撈攤',en:'Dirk’s Salvage Stall',note:'每一件都寫著從哪艘船上拿的。有人認領就退給人家。',sell:{wire:190,iron:420},buy:{iron:140}},
 brit:{zh:'布麗特的磨坊舖',en:'Brit’s Mill Shop',note:'磨砂的磨盤，也磨鹽。',sell:{salt:170},buy:{resin:60}},
 odde:{zh:'西坡郵驛窗口',en:'Westslope Postal Window',note:'藥橇停在這裡，省一段路，就少收一點。',pot:270,sell:{},buy:{wire:65}},
 r0:{zh:'燈市補給舖',en:'Lantern Market Supplies',note:'掛在門口的燈，賣完一盞才換下一盞。',pot:300,sell:{salt:175,wire:200},buy:{fang:95}},
 r1:{zh:'獵人谷皮貨舖',en:'Hunters’ Hollow Furrier',note:'架上的皮都寫了日期，過季的不賣。',pot:300,sell:{fang:280,resin:165},buy:{claw:90,salt:60}},
 r2:{zh:'裂隙繩具舖',en:'Glass Reach Ropeworks',note:'每一捲繩都泡過冰水，斷過的那捲掛在牆上給人看。',pot:300,sell:{wire:180,salt:165},buy:{iron:140}},
 r3:{zh:'暮鴉礁拆船舖',en:'Raven Shoals Breakers',note:'船名牌不賣，其他都可以談。',pot:300,sell:{iron:390,wire:185},buy:{resin:60}},
 r4:{zh:'天門熱湯舖',en:'Bluefall Soup Counter',note:'先喝湯再談價錢。',pot:290,meal:200,sell:{claw:280},buy:{salt:62}},
 r5:{zh:'廢村爐火舖',en:'Nightstead Hearth Shop',note:'櫃檯底下的爐子整夜不熄，老闆睡在上面。',pot:300,sell:{resin:165,fang:280},buy:{wire:66}},
 r6:{zh:'礦脈礦工舖',en:'Echo Mine Canteen',note:'黑岩鐵論塊賣，敲起來聲音悶的退錢。',pot:300,sell:{iron:380},buy:{claw:92,resin:60}},
 r7:{zh:'纜站候車舖',en:'Crown Station Kiosk',note:'上下貨差一班車，價錢就差一點。',pot:320,meal:220,sell:{salt:185,iron:430},buy:{fang:98}}
};
export const goods=Object.keys(RULES);
export function price(g,id){const [base,L]=RULES[id];const r=L.find(([t])=>t(g));return r?{col:r[1],base,why:r[2]}:{col:base,base,why:''}}
// 守層 Boss 的常規掉落，給想把裝備推到 +12 的人
export const SPOILS={iron:6,wire:5,salt:3};
