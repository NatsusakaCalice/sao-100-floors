// 共用節奏器把大於 250 ms 的間隔當作中斷。連續慢幀另行降載，
// 不改共用模組。分頁、開選單和改尺寸只重設樣本，不觸發降載。
export function fieldPace(base,on,apply) {
  let slow=0,fast=0,emergency=false;
  // 只計實際遊玩時間。恢復後 15 秒內又降載時，等一分鐘再試。
  let sinceRecovery=Infinity,hold=0;
  return {
    reset(t) { slow=fast=0; base.reset(t); },
    sample(t,ms) {
      if(!on) return;
      const dt=ms>0 && ms<2000?ms:0;
      if(emergency) {
        hold=Math.max(0,hold-dt);
        fast=dt && dt<34?fast+dt:0;
        if(!hold && fast>=3000) {
          sinceRecovery=0;
          emergency=false;slow=fast=0;
          base.reset(t); apply(base.scale,base.level);
        }
        return;
      }
      sinceRecovery+=dt;
      slow=ms>=100 && ms<2000?slow+1:0;
      if(slow>=5) {
        if(sinceRecovery<15000) hold=60000;
        emergency=true;
        apply(Math.min(.6,base.scale),3);
      } else base.sample(t,ms);
    }
  };
}
