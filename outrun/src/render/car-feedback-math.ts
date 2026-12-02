/** Original art is moved gently around its ground anchor; no driving state is written. */
export interface CarFeedbackState {
  enabled:boolean;initialized:boolean;lastStep:number;routeEpoch:number;acceptedCount:number;speed:number;
  lean:number;lift:number;kick:number;impactTime:number;impactDir:number;impactAxis:number;
  leftAge:number;rightAge:number;leftType:number;rightType:number;leftClock:number;rightClock:number;
}
export interface CarFeedbackInput {
  step:number;routeEpoch:number;acceptedCount:number;active:boolean;paused:boolean;crashing:boolean;
  speed:number;steering:number;braking:boolean;skidding:boolean;leftEffect:number;rightEffect:number;
  impactDirection:number;impactStrength?:number;impactAxis?:number;slideSlip?:number;
}
export const WHEEL_PUFF_SECONDS=.28;
export const BUMP_FEEDBACK_SECONDS=.22;
const clamp=(v:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,v));
/** A two-tick attack followed by a short, much smaller suspension springback. */
export function impactRecoil(progress:number):number {
  if(progress<=0||progress>=1)return 0;
  if(progress<.13)return progress/.13;
  if(progress<.65){const settle=(.65-progress)/.52;return settle*settle;}
  return -.12*Math.sin((progress-.65)/.35*Math.PI);
}
export function emptyCarFeedback():CarFeedbackState {
  return {enabled:false,initialized:false,lastStep:0,routeEpoch:0,acceptedCount:0,speed:0,
    lean:0,lift:0,kick:0,impactTime:0,impactDir:0,impactAxis:0,leftAge:1,rightAge:1,leftType:0,rightType:0,leftClock:0,rightClock:0};
}
/** More speed emits more frequently, without smoking on clean ordinary asphalt. */
export function wheelPuffPeriod(speed:number):number{return .6-clamp(speed/200,0,1)*.34;}
/** Hold a small original turn silhouette while lateral grip returns. Direct
 * steering/countersteering and crash/arrival silhouettes retain their own poses. */
export function cornerSlidePose(pose:number,sample:number,slip:number):{pose:number;sample:number} {
  const intensity=clamp(Math.abs(slip),0,1);
  if(pose<0||pose>=18||pose%3!==0||intensity<.12)return {pose,sample};
  return {pose:pose+(slip>0?1:2),sample:Math.min(3,Math.floor(intensity*4))};
}
function puff(age:number,type:number,clock:number,wanted:number,dt:number,period:number,burst:boolean){
  age=clamp(age+dt/WHEEL_PUFF_SECONDS,0,1);clock=Math.max(0,clock-dt);
  if(age>=1)type=0;
  if(burst||(wanted!==0&&clock===0)){age=0;type=burst?1:wanted;clock=period;}
  return {age,type,clock};
}
export function advanceCarFeedback(previous:Readonly<CarFeedbackState>,input:Readonly<CarFeedbackInput>):CarFeedbackState {
  const reset=!previous.initialized||previous.routeEpoch!==input.routeEpoch||input.step<previous.lastStep||input.acceptedCount<previous.acceptedCount;
  const base=reset?{...emptyCarFeedback(),initialized:true,lastStep:input.step,routeEpoch:input.routeEpoch,
    acceptedCount:input.acceptedCount,speed:input.speed}:previous;
  const counters={initialized:true,lastStep:input.step,routeEpoch:input.routeEpoch,acceptedCount:input.acceptedCount,speed:input.speed};
  if(!input.active||input.crashing)return {...emptyCarFeedback(),...counters};
  // Pausing advances the observation bookmark only: no puff ageing or pose settling.
  if(input.paused)return {...base,lastStep:input.step};
  if(!reset&&input.step===previous.lastStep)return {...previous};
  const elapsed=reset?1/60:Math.max(0,(input.step-base.lastStep)/60);
  // Pose smoothing limits a large observation jump, but transient lifetimes
  // follow every elapsed simulation tick so skipped renders cannot prolong FX.
  const dt=Math.min(elapsed,1/15);
  const blend=1-Math.exp(-12*dt);
  const acceleration=reset?0:(input.speed-base.speed)/Math.max(dt,1/60);
  const slide=clamp(input.slideSlip??0,-1,1),slideIntensity=Math.abs(slide);
  const rollTarget=clamp(clamp(input.steering/Math.max(.5,input.speed/60),-1,1)*.035*clamp(input.speed/35,0,1)-slide*.012,-.04,.04);
  const liftTarget=acceleration>=0?-clamp(acceleration/(100/6.5),0,1)*1.25:clamp(-acceleration/50,0,1)*1.5;
  const bump=!reset&&input.acceptedCount>base.acceptedCount;
  const impactTime=bump?BUMP_FEEDBACK_SECONDS:Math.max(0,base.impactTime-elapsed);
  // Keep the accepted side and strength for the whole pulse, even if a later
  // presentation frame no longer contains the original contact event.
  const strength=clamp(input.impactStrength??1,.2,1);
  const impactDir=bump?(input.impactDirection<0?-1:1)*strength:base.impactDir;
  const impactAxis=bump?(input.impactAxis===1?1:0):base.impactAxis;
  const progress=1-impactTime/BUMP_FEEDBACK_SECONDS;
  // Physical separation belongs to SIM. This fast, rigid-body recoil reaches
  // its peak immediately, then has one small suspension springback.
  const kick=impactTime>0&&impactAxis===0?impactDir*impactRecoil(progress)*6:0;
  const bounce=impactTime>0?Math.sin(progress*Math.PI)*2*Math.abs(impactDir):0;
  const previousHop=base.impactTime>0?Math.sin((1-base.impactTime/BUMP_FEEDBACK_SECONDS)*Math.PI)*2*Math.abs(base.impactDir):0;
  const suspension=base.lift-previousHop;
  const smoke=input.speed>12&&(input.braking||input.skidding||slideIntensity>=.12)?1:0;
  const wantedLeft=input.speed>2?(input.leftEffect||smoke):0,wantedRight=input.speed>2?(input.rightEffect||smoke):0;
  // Still the same two source puff slots; a slide only shortens their cadence.
  const period=wheelPuffPeriod(input.speed)*(1-slideIntensity*.25);
  // A light scrape puffs the struck wheel; firmer contact puffs both wheels.
  const left=puff(base.leftAge,base.leftType,base.leftClock,wantedLeft,elapsed,period,bump&&(strength>=.5||impactDir>0));
  const right=puff(base.rightAge,base.rightType,base.rightClock,wantedRight,elapsed,period,bump&&(strength>=.5||impactDir<0));
  return {enabled:true,...counters,lean:base.lean+(rollTarget-base.lean)*blend,
    lift:clamp(suspension+(liftTarget-suspension)*blend+bounce,-1.5,3.5),kick,impactTime,impactDir,impactAxis,
    leftAge:left.age,rightAge:right.age,leftType:left.type,rightType:right.type,leftClock:left.clock,rightClock:right.clock};
}
