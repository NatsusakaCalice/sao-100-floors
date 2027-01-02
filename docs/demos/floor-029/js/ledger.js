// Shared coordinates for scenery, interaction, navigation and the ferry log.
// IDs are saved. A station can be visited in more than one story.
export const sites = {};
function site(id, x, z, name_zh, name_en, kind = 'post') {
  return sites[id] = { id, x, z, name_zh, name_en, kind };
}
site('post', -7, 145, '雪郵所', 'Snow post', 'hut');
site('west', -119, 126, '雪線驛', 'Snowline relay', 'hut');
site('bell', 43, -21, '聽冰鐘', 'Sounding bell', 'bell');
site('pier', -6, 99, '渡口藥箱', 'Dispensary', 'case');
site('east', 127, 112, '東岸風棚', 'Lee shelter', 'hut');
site('bay', 213, 27, '擱淺的救生艇', 'Stranded tender', 'skiff');
site('camp', -254, -28, '守夜人的茶爐', 'Watch stove', 'case');
site('pine', -197, 69, '林間風鈴', 'Pine chime', 'bell');
site('weigh', 10, 124, '公秤亭', 'Weigh house', 'hut');
site('cargo', 53, 138, '纜工的貨架', 'Rigger’s rack', 'case');
site('north', 49, -349, '鋼柱下的郵筒', 'Pillar mailbox');
site('south', 32, -183, '塔背信標', 'Tower beacon', 'bell');
site('crib', -43, 146, '織網架', 'Net loom', 'case');
export const stamps = [
  [8, 150, '第一班船', 'First sailing', '繫舟鎮廣場東南', '開船那刻，站在岸上的人也有一瞬間覺得自己在動。'],
  [-35, 138, '補網針', 'Net needle', '西街出口', '新線永遠比舊線亮。塔維說，這樣才知道下回該補哪裡。'],
  [9, 91, '半張票', 'Half ticket', '碼頭東岸', '回程票印了兩次去程。船長說，兩岸都是人家的家。'],
  [-144, 110, '雪橇', 'Sleigh', '雪線驛西坡', '車轍旁多一雙腳印。那天有人把座位讓給了藥箱。'],
  [-269, -29, '茶漬', 'Tea stain', '第三渡隊營地西南', '杯底壓了一個圓。第三個圓沒乾，任務單就送來了。'],
  [-102, 22, '水底星', 'Sunken star', '西淺灘外側', '夜裡有人在冰下找星星。他說看見了，原來是對岸的燈。'],
  [64, 102, '霧號', 'Foghorn', '霧燈塔東側', '看不見港口的日子，我們把耳朵借給船。'],
  [177, 74, '漂木', 'Driftwood', '東岸小徑', '這塊木頭來回漂了五次。第六次，有人把它釘成了門牌。'],
  [233, -6, '歸帆', 'Homeward sail', '沉舟灣東南', '小艇沒有名字。每次出航，都把要接的人寫在船頭。'],
  [66, -106, '深度尺', 'Sounding line', '塔前東冰面', '量繩結到第九個結，底下仍然是空的。'],
  [-35, -205, '逆風', 'Upwind', '升船塔西北', '旗尾破了。補旗的人把自己的袖口拆下來一截。'],
  [80, -352, '留白', 'Blank', '繫船柱東南', '最後一枚沒有圖。你呵了口氣，金屬上浮出你自己的指紋。']
].map(([x,z,zh,en,hint,text],i) => Object.assign(site('s'+i,x,z,zh,en,'stamp'), {hint,text}));
export const seams = [
  [-13,139,'resin'],[-82,136,'resin'],[-217,48,'resin'],[-272,-49,'resin'],
  [12,66,'salt'],[-48,48,'salt'],[91,21,'salt'],[205,38,'salt'],
  [31,143,'wire'],[118,108,'wire'],[223,16,'wire'],[-13,-109,'wire']
].map(([x,z,mat],i) => Object.assign(site('m'+i,x,z,...({
  resin:['霜松脂','Frost resin'], salt:['藍晶鹽','Blue salt'], wire:['船銅絲','Hull wire']
})[mat], 'seam'), {mat}));
export const legs = [
  {id:'mail', name_zh:'寄給明天的信', name_en:'Letter to tomorrow', fee:1100, items:{wire:3},
    note:'第三渡隊有一封退信。跟著郵差的路，去看收件欄寫了誰。', steps:[
      ['post','取下退信','郵袋底有封硬邦邦的信。收件人那行，寫著「明天第一個上冰的人」。背面蓋著塔北的轉遞章。'],
      ['south','抄下轉遞暗記','銅鈴上刻著一條細線，指向北方的鋼柱。你從鈴舌上解下一把半截鑰匙。'],
      ['north','打開鋼柱郵筒','兩截鑰匙在鎖孔裡合攏。筒裡是一疊空白的退信，每張都只印了一句話。','「今天量過的冰，明天要再量一次。」每晚，都得有人把它寄回原處。'],
      ['post','決定信的下一站','郵筒旁有一盒新信封，還有塊可以釘在碼頭的松木板。']],
    later:['post','再看一眼郵筒','新的信封已經封好了。收件人那行還是那句話，筆跡換了一個人。','木板上有十一個時刻，最新的一個墨還沒乾。最底下留了一行空白，寫著「明天」。'],
    ends:[['重新封緘','用舊路線傳下去，獲得 2 瓶藥水','明晨還有人等那封信。', {pot:2}],['刻上木板','把提醒留在碼頭，多得 400 珂爾','等船的人開始在板上記下各自量冰的時刻。',{col:400}]]},
  {id:'tea',name_zh:'一壺分兩岸', name_en:'One flask, two shores',fee:700,items:{resin:3},
    note:'一張藥單，兩處領藥人。先查收兩邊的存量，再決定藥該送去哪裡。',steps:[
      ['pier','領取暖身藥','箱底只有一瓶濃藥。東邊的棚子和西邊的營地都簽了名，得先查查兩邊還剩什麼。'],
      ['east','查看風棚的爐灰','茶壺裡還有熱水，杯子排了五個。紙條上寫著「藥分五份就好，別讓西邊斷了」。'],
      ['camp','查看營地的杯子','守夜人把茶杯倒扣著，杯底寫滿了名字。一旁的食譜說，松脂能讓爐子燒上一整夜。']],
    later:['camp','再看一眼茶杯','杯子都翻過來了，每一個都有喝過的痕跡。最邊上多了一個新的，杯底是空白的，留給你。','兩個空瓶倒扣在爐邊，一個綁紅線，一個綁藍線。中間那截線還連著，沒有人剪。'],
    ends:[['松火煨茶，藥送東岸','替兩邊煮茶，多得藍晶鹽 ×3','你用餘燼煨好茶，托回程的雪橇捎去整瓶藥。',{salt:3}],['分裝給兩岸','留下半瓶，獲得 4 瓶藥水','瓶口繫上兩種顏色的線。打結的那頭朝西。',{pot:4}]]},
  {id:'rope',name_zh:'秤上少了一人', name_en:'The missing weight',fee:650,items:{wire:2,salt:2},
    note:'公秤的指針短了三格。沿東岸追查貨單，找出失蹤的乘客。',steps:[
      ['weigh','檢查空秤','秤上留了貨單。銅纜五格，救生艇三格，濕網兩格。出港只記七格，有人把「一名乘客」劃掉了。'],
      ['cargo','核對纜捲','纜捲下壓著一行歪歪扭扭的小字。「我不夠高，算貨物就好。」角落畫了一艘朝東的小艇。'],
      ['bay','找救生艇的乘客','艇身刻著十幾道逐年長高的記號，最後一道是昨天。旁邊有張新貨單。「謝謝，那天搭便船的小孩現在是舵手了。」'],
      ['weigh','重配回港砝碼','銅纜跟濕網還在船上，救生艇已經放下水。舵手佔一格。秤上要留幾格？']],
    later:['weigh','再看一眼貨單','「乘客」那一欄填了四個名字。最後一個寫著：「舵手，一格。回來的時候也算我。」'],
    puzzle:[['六格','八格','十格'],1,'銅纜五格，濕網兩格，舵手一格。','指針回到了那條紅線。從今天起，貨單上多了一欄「乘客」。']},
  {id:'song',name_zh:'回聲的第三拍',name_en:'The third beat',fee:850,items:{salt:3,resin:2},
    note:'補網人把求救的拍子編進繩結。學會後，在湖上的銅鐘回話。',steps:[
      ['crib','解開網上的活結','繩網裡編了三組結。開頭是一個短結，收尾也一樣。中間那段被刀切走了。'],
      ['pine','聽林間的鈴聲','松枝一推，鈴聲停了很久才散。被切掉的那段長結，還繫在鈴上。'],
      ['bell','在冰上回鈴','拍子藏在網梭和樹鈴裡。第一拍和末拍相同，只有中間那拍長。']],
    later:['crib','再看一眼織網架','被切走的那段補回來了，用的是紅線。補網的人在旁邊多打了三個結，短、長、短，給眼睛看的。'],
    rhythm:true}
];
export const gear = [
  ['wlv','巡線者長劍','Linewalker sword','每級增加 14% 基礎攻擊'],
  ['coat','藏風外套','Windbreak coat','每級減少 5% 所受傷害',[350,{resin:2}],[650,{resin:3,wire:2}],[1200,{resin:4,salt:3}]],
  ['cuff','繫纜護腕','Rigger cuffs','每級增加 10% 耐力回復',[300,{wire:2}],[600,{wire:3,salt:2}],[1050,{wire:4,resin:3}]],
  ['sole','冰紋鞋底','Ice tread','每級減少 8% 冰面負擔，與釘鞋相乘',[300,{salt:2}],[550,{salt:3,resin:2}],[1100,{salt:4,wire:3}]]
].map(([key,name_zh,name_en,tip,...list])=>({key,name_zh,name_en,tip,recipes:list.map(([col,need])=>({col,need}))}));
