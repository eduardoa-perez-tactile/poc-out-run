export interface OnCarSignalsVisual {
  initialized:boolean;enabled:boolean;raceEpoch:number;mapEpoch:number;lastStep:number;clockTicks:number;
  indicator:number;indicatorLit:boolean;brake:number;advisory:number;advisoryLit:boolean;boost:number;flameFrame:number;ready:boolean;
}
export interface OnCarSignalsInput {
  step:number;raceEpoch:number;mapEpoch:number;valid:boolean;racing:boolean;frozen:boolean;reducedMotion:boolean;
  direction:number;advice:number;braking:boolean;pressure:number;boosting:boolean;ready?:boolean;
}
export function emptyOnCarSignals():OnCarSignalsVisual {
  return {initialized:false,enabled:false,raceEpoch:0,mapEpoch:0,lastStep:0,clockTicks:0,
    indicator:0,indicatorLit:false,brake:0,advisory:0,advisoryLit:false,boost:0,flameFrame:0,ready:false};
}
/** Read-only visual time. Actual brake lamps never impersonate a requested action. */
export function advanceOnCarSignals(previous:Readonly<OnCarSignalsVisual>,input:Readonly<OnCarSignalsInput>):OnCarSignalsVisual {
  if(!input.valid||!input.racing)return emptyOnCarSignals();
  const same=previous.initialized&&previous.raceEpoch===input.raceEpoch&&previous.mapEpoch===input.mapEpoch&&input.step>=previous.lastStep;
  if(input.frozen)return same?{...previous,lastStep:input.step,
    indicatorLit:input.reducedMotion?previous.indicator!==0:previous.indicatorLit,
    advisoryLit:input.reducedMotion?previous.advisory!==0:previous.advisoryLit,
    flameFrame:input.reducedMotion?0:previous.flameFrame}:emptyOnCarSignals();
  const indicator=input.direction===-1?-1:input.direction===1?1:0;
  const advisory=input.advice===2?2:input.advice===1?1:0;
  const changed=!same||indicator!==previous.indicator||advisory!==previous.advisory;
  const clockTicks=changed?0:(previous.clockTicks+Math.max(0,input.step-previous.lastStep))%240;
  // Slow direction blink; a separate paired advisory pulse conveys urgency.
  const phase=clockTicks%48;
  const advisoryLit=advisory!==0&&(input.reducedMotion||
    (advisory===2?(phase<7||(phase>=13&&phase<20)):phase<24));
  return {initialized:true,enabled:true,raceEpoch:input.raceEpoch,mapEpoch:input.mapEpoch,lastStep:input.step,clockTicks,
    indicator,indicatorLit:indicator!==0&&(input.reducedMotion||clockTicks%60<30),
    brake:input.braking?Math.max(.55,Math.min(1,input.pressure)):0,
    advisory,advisoryLit,boost:input.boosting&&!input.braking?1:0,
    flameFrame:input.reducedMotion?0:Math.floor(clockTicks/4)%3,ready:input.ready===true&&!input.boosting&&!input.braking&&advisory===0};
}
