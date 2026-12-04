import {math} from '@gameengine/runtime';

import {BALANCED_HANDLING,type VehicleHandlingProfile} from './vehicle-handling.ts';

const q=math.fround;
export const SLIDE_MIN_SPEED=135,SLIDE_LOAD_TICKS=18,SLIDE_MAX_TICKS=45;
export const SLIDE_MAX_DELTA=q(.0045);
export interface CornerSlideValue {
  initialized:boolean;raceEpoch:number;lastStep:number;mapEpoch:number;lastImpactCount:number;
  loadTicks:number;slideTicks:number;latched:boolean;slip:number;grip:number;active:boolean;lateralDelta:number;
}
export interface CornerSlideInput {
  step:number;raceEpoch:number;mapEpoch:number;impactCount:number;
  admitted:boolean;paused:boolean;blocked:boolean;speed:number;steering:number;turn:number;
  held:number;throttle:boolean;brake:boolean;
}
export function emptyCornerSlide(raceEpoch=0,mapEpoch=0,impactCount=0):CornerSlideValue {
  return {initialized:true,raceEpoch,lastStep:0,mapEpoch,lastImpactCount:impactCount,
    loadTicks:0,slideTicks:0,latched:false,slip:0,grip:1,active:false,lateralDelta:0};
}
export function cancelCornerSlide(previous:Readonly<CornerSlideValue>):CornerSlideValue {
  return {...previous,loadTicks:0,slideTicks:0,latched:false,slip:0,grip:1,active:false,lateralDelta:0};
}
const approach=(value:number,target:number,amount:number)=>q(value+Math.max(-amount,Math.min(amount,q(target-value))));
/** turn is the signed curve on the occupied carriageway, held is -1/0/+1.
 * One short slide per sustained hard-turn episode; no periodic unattended drift.
 * Output is folded into the ordinary steering sweep, never applied afterwards. */
export function advanceCornerSlide(previous:Readonly<CornerSlideValue>,input:Readonly<CornerSlideInput>,profile:Readonly<VehicleHandlingProfile>=BALANCED_HANDLING):CornerSlideValue {
  const reset=!previous.initialized||previous.raceEpoch!==input.raceEpoch||previous.mapEpoch!==input.mapEpoch||
    input.step<previous.lastStep||input.impactCount<previous.lastImpactCount;
  let next=reset?emptyCornerSlide(input.raceEpoch,input.mapEpoch,input.impactCount):{...previous};
  if(!reset&&next.lastStep===input.step)return next;
  next.lastStep=input.step;
  if(input.paused)return next;
  const hit=input.impactCount>next.lastImpactCount;next.lastImpactCount=input.impactCount;
  if(!input.admitted||input.blocked||hit)return cancelCornerSlide(next);
  const turnSign=input.turn<0?-1:input.turn>0?1:0;
  const hard=input.speed>=SLIDE_MIN_SPEED&&Math.abs(input.turn)>=2.25&&input.held===turnSign&&
    input.steering*turnSign>=q(q(input.speed/60)*.85)&&input.throttle&&!input.brake;
  if(!hard){next.loadTicks=0;next.latched=false;}
  if(next.slip===0){
    next.slideTicks=0;
    if(hard&&!next.latched){
      next.loadTicks=Math.min(profile.slideLoadTicks,next.loadTicks+1);
      if(next.loadTicks===profile.slideLoadTicks){next.slip=q(-turnSign/24);next.slideTicks=1;next.latched=true;}
    }
  }else{
    const counter=input.held!==0&&input.held===(next.slip<0?-1:1);
    // Countersteer points outward relative to the original turn and straightens
    // the car rapidly. Lifting, braking or releasing steering also restores grip.
    if(!hard||counter||next.slideTicks>=SLIDE_MAX_TICKS){
      const recovery=input.brake ? .16 : counter ? .15 : !input.throttle ? .1 : .075;
      next.slip=approach(next.slip,0,profile.slideRecovery===1?recovery:q(recovery*profile.slideRecovery));
    }else{
      next.slideTicks++;
      next.slip=approach(next.slip,-turnSign,1/24);
    }
  }
  next.active=Math.abs(next.slip)>=q(.08);
  next.grip=q(1-q(Math.abs(next.slip)*.3));
  next.lateralDelta=q(next.slip*SLIDE_MAX_DELTA);
  if(next.slip===0){next.active=false;next.grip=1;next.lateralDelta=0;}
  return next;
}
