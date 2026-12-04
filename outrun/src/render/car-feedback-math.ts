/** Original art is moved gently around its ground anchor; no driving state is written. */
export interface CarFeedbackState {
  enabled:boolean;initialized:boolean;lastStep:number;routeEpoch:number;acceptedCount:number;speed:number;
  lean:number;lift:number;kick:number;impactTime:number;impactDir:number;impactAxis:number;
  leftAge:number;rightAge:number;leftType:number;rightType:number;leftClock:number;rightClock:number;
  surfaceDepth:number;surfaceRoughness:number;surfaceLift:number;surfaceLean:number;settleTime:number;leftSurface:number;rightSurface:number;
}
export interface CarFeedbackInput {
  step:number;routeEpoch:number;acceptedCount:number;active:boolean;paused:boolean;crashing:boolean;
  speed:number;steering:number;braking:boolean;skidding:boolean;leftEffect:number;rightEffect:number;
  impactDirection:number;impactStrength?:number;impactAxis?:number;slideSlip?:number;gripWarning?:number;brakePressure?:number;trailTurnIn?:number;
  surfaceDepth?:number;surfaceRoughness?:number;leftEdge?:number;rightEdge?:number;leftSurface?:number;rightSurface?:number;surfaceEdgeEffect?:number;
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
    lean:0,lift:0,kick:0,impactTime:0,impactDir:0,impactAxis:0,leftAge:1,rightAge:1,leftType:0,rightType:0,leftClock:0,rightClock:0,surfaceDepth:0,surfaceRoughness:0,surfaceLift:0,surfaceLean:0,settleTime:0,leftSurface:0,rightSurface:0};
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
  if(burst||(wanted!==0&&(clock===0||(wanted>=2&&wanted!==type)))){age=0;type=burst?1:wanted;clock=period;}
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
  // A small additional load into the actual steering direction precedes a
  // slide. The original sprite/ground anchor stays intact; no oscillating shake.
  const gripLoad=clamp(input.gripWarning??0,0,1)*(slideIntensity===0?1:0);
  const trailLoad=slideIntensity===0?clamp((input.trailTurnIn??0)/.18,0,1):0;
  const rollTarget=clamp(clamp(input.steering/Math.max(.5,input.speed/60),-1,1)*(.035+gripLoad*.004+trailLoad*.004)*clamp(input.speed/35,0,1)-slide*.012,-.04,.04);
  const naturalLift=acceleration>=0?-clamp(acceleration/(100/6.5),0,1)*1.25:clamp(-acceleration/50,0,1)*1.5;
  // The recorded pressure carries a small nose load through brake release.
  // Existing pose smoothing settles it; wheel effects retain their road anchors.
  const brakeLoad=clamp(input.brakePressure??0,0,1)*clamp(input.speed/35,0,1);
  const liftTarget=brakeLoad>0?Math.max(naturalLift,brakeLoad*1.6):naturalLift;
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
  const suspension=base.lift-previousHop-base.surfaceLift;
  const surfaceDepth=clamp(input.surfaceDepth??0,0,1),surfaceRoughness=clamp(input.surfaceRoughness??0,0,1);
  const leftSurface=input.leftSurface??0,rightSurface=input.rightSurface??0;
  const surfaceChanged=!reset&&(leftSurface!==base.leftSurface||rightSurface!==base.rightSurface);
  const reentered=!reset&&base.surfaceDepth>.01&&surfaceDepth<=.01;
  const settleTime=(surfaceChanged||reentered) ? .24 : Math.max(0,base.settleTime-elapsed);
  const moving=clamp(input.speed/55,0,1),edge=clamp((input.leftEdge??0)+(input.rightEdge??0),0,1);
  // Driveable sand/mud describes the wheel material, not continuous obstacles.
  // Chassis rumble grows with actual off-road penetration; road edges retain
  // their own feedback. Wheel material, cadence and ground anchors stay intact.
  const phase=input.step%6<3?1:-1;
  const rumble=(surfaceRoughness*surfaceDepth*.45+edge*.2)*moving;
  const settle=settleTime>0?Math.sin((1-settleTime/.24)*Math.PI*2)*(settleTime/.24)*.8:0;
  const surfaceLift=phase*rumble+settle*moving;
  const surfaceLean=phase*((input.leftEdge??0)-(input.rightEdge??0))*.003*moving;
  const smoke=input.speed>12&&(input.braking||input.skidding||slideIntensity>=.12)?1:0;
  const edgeEffect=input.surfaceEdgeEffect??0;
  const wantedLeft=input.speed>2?(input.leftEffect||((input.leftEdge??0)>.2?edgeEffect:0)||smoke):0;
  const wantedRight=input.speed>2?(input.rightEffect||((input.rightEdge??0)>.2?edgeEffect:0)||smoke):0;
  // Still the same two source puff slots; a slide only shortens their cadence.
  const period=wheelPuffPeriod(input.speed)*(1-slideIntensity*.25)*(1-surfaceRoughness*.35);
  // A light scrape puffs the struck wheel; firmer contact puffs both wheels.
  const left=puff(base.leftAge,base.leftType,base.leftClock,wantedLeft,elapsed,period,bump&&(strength>=.5||impactDir>0));
  const right=puff(base.rightAge,base.rightType,base.rightClock,wantedRight,elapsed,period,bump&&(strength>=.5||impactDir<0));
  return {enabled:true,...counters,lean:(base.lean-base.surfaceLean)+(rollTarget-(base.lean-base.surfaceLean))*blend+surfaceLean,
    lift:clamp(suspension+(liftTarget-suspension)*blend+bounce+surfaceLift,-1.5,3.5),kick,impactTime,impactDir,impactAxis,
    leftAge:left.age,rightAge:right.age,leftType:left.type,rightType:right.type,leftClock:left.clock,rightClock:right.clock,
    surfaceDepth,surfaceRoughness,surfaceLift,surfaceLean,settleTime,leftSurface,rightSurface};
}
