import {math} from '@gameengine/runtime';

const q=math.fround;
export const EXIT_MIN_SLIDE_TICKS=12,EXIT_REARM_TICKS=18,EXIT_NOTICE_TICKS=60,EXIT_MIN_SPEED=120;
export interface CornerExitValue {
  initialized:boolean;raceEpoch:number;mapEpoch:number;lastStep:number;completedStep:number;lastImpactCount:number;
  slideTicks:number;peakSlip:number;recovering:boolean;lockedTurn:number;clearTicks:number;
  rewardCount:number;lastRewardStep:number;quality:number;boostTicks:number;extraSpeed:number;noticeTicks:number;
}
export interface CornerExitInput {
  step:number;raceEpoch:number;mapEpoch:number;impactCount:number;admitted:boolean;paused:boolean;blocked:boolean;
  speed:number;turn:number;throttle:boolean;brake:boolean;slip:number;latched:boolean;
}
export function emptyCornerExit(raceEpoch=0,mapEpoch=0,impactCount=0):CornerExitValue {
  return {initialized:true,raceEpoch,mapEpoch,lastStep:0,completedStep:0,lastImpactCount:impactCount,
    slideTicks:0,peakSlip:0,recovering:false,lockedTurn:0,clearTicks:0,
    rewardCount:0,lastRewardStep:0,quality:0,boostTicks:0,extraSpeed:0,noticeTicks:0};
}
const sign=(v:number)=>v<0?-1:v>0?1:0;
function reset(previous:Readonly<CornerExitValue>,input:Readonly<CornerExitInput>):CornerExitValue {
  const next=emptyCornerExit(input.raceEpoch,input.mapEpoch,input.impactCount);
  if(previous.initialized&&previous.raceEpoch===input.raceEpoch&&input.step>=previous.lastStep){
    next.rewardCount=previous.rewardCount;next.lastRewardStep=previous.lastRewardStep;
  }
  return next;
}
function invalid(previous:Readonly<CornerExitValue>,input:Readonly<CornerExitInput>):boolean {
  return !input.admitted||input.blocked||input.brake||input.speed<EXIT_MIN_SPEED||input.impactCount>previous.lastImpactCount;
}
function cancel(previous:Readonly<CornerExitValue>,turn:number):CornerExitValue {
  return {...previous,slideTicks:0,peakSlip:0,recovering:false,boostTicks:0,extraSpeed:0,noticeTicks:0,
    lockedTurn:previous.lockedTurn||((previous.slideTicks>0||previous.boostTicks>0)?sign(turn)||sign(-previous.peakSlip):0),clearTicks:0};
}
/** Shared by route intent and committed collision movement: rewards never add
 * together, and the original slipstream ceiling remains the global ceiling. */
export function combinedCornerExitSpeed(slipstream:number,exit:number):number {
  return q(Math.max(0,Math.min(20,Math.max(slipstream,exit))));
}
/** Existing awards enter the next admitted movement; this function never issues
 * an award from pre-collision slide state. Lifetimes count fixed race ticks. */
export function beginCornerExit(previous:Readonly<CornerExitValue>,input:Readonly<CornerExitInput>):CornerExitValue {
  const fresh=!previous.initialized||previous.raceEpoch!==input.raceEpoch||previous.mapEpoch!==input.mapEpoch||
    input.step<previous.lastStep||input.impactCount<previous.lastImpactCount;
  let next=fresh?reset(previous,input):{...previous};
  if(!fresh&&next.lastStep===input.step)return next;
  next.lastStep=input.step;
  if(input.paused)return next;
  if(invalid(next,input))return {...cancel(next,input.turn),lastImpactCount:input.impactCount};
  next.lastImpactCount=input.impactCount;
  if(next.noticeTicks>0)next.noticeTicks--;
  if(next.boostTicks>0){
    if(!input.throttle)return cancel(next,input.turn);
    next.boostTicks--;
    next.extraSpeed=next.boostTicks>0?q(q(8+q(next.quality*4))*Math.min(1,next.boostTicks/12)):0;
  }else next.extraSpeed=0;
  return next;
}
/** Observe the completed clean tick after traffic, crash and terminal race
 * decisions. Release/countersteer must restore grip; held-turn autoexpiry does
 * not earn a reward. A bend remains consumed until18 genuine clearing ticks. */
export function finishCornerExit(previous:Readonly<CornerExitValue>,input:Readonly<CornerExitInput>):CornerExitValue {
  if(!previous.initialized||previous.raceEpoch!==input.raceEpoch||previous.mapEpoch!==input.mapEpoch)return reset(previous,input);
  if(previous.completedStep===input.step||input.paused)return {...previous};
  let next={...previous,completedStep:input.step};
  if(invalid(next,input))return {...cancel(next,input.turn),lastImpactCount:input.impactCount};
  next.lastImpactCount=input.impactCount;
  const turn=sign(input.turn),clearing=Math.abs(input.turn)<.9||(turn!==0&&turn!==next.lockedTurn);
  if(next.lockedTurn!==0){
    next.clearTicks=clearing?Math.min(EXIT_REARM_TICKS,next.clearTicks+1):0;
    if(next.clearTicks<EXIT_REARM_TICKS)return next;
    next.lockedTurn=0;next.clearTicks=0;
  }
  const slip=Math.abs(input.slip);
  if(slip>=.2&&input.throttle){next.slideTicks=Math.min(36,next.slideTicks+1);if(slip>Math.abs(next.peakSlip))next.peakSlip=q(input.slip);}
  if(next.slideTicks>0&&!input.latched)next.recovering=true;
  if(slip<=.04&&next.slideTicks>0){
    if(next.slideTicks>=EXIT_MIN_SLIDE_TICKS&&next.recovering&&!input.latched&&input.throttle){
      next.quality=q(Math.min(1,q(q(next.slideTicks/36)*.6)+q(Math.min(1,Math.abs(next.peakSlip))*.4)));
      next.rewardCount++;next.lastRewardStep=input.step;next.boostTicks=36+Math.floor(next.quality*18);
      next.extraSpeed=0;next.noticeTicks=EXIT_NOTICE_TICKS;
      // On a straight exit retain the slide's original bend direction.
      next.lockedTurn=sign(-next.peakSlip);
    }
    next.slideTicks=0;next.peakSlip=0;next.recovering=false;
  }
  return next;
}
