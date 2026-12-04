import {math} from '@gameengine/runtime';
import type {VehicleHandlingProfile} from './vehicle-handling.ts';
import type {DrivingBrakeFeel} from './driving-math.ts';

const q=math.fround;
export const TRAIL_TURN_TICKS=18,TRAIL_REARM_TICKS=18;
export interface TrailBrakeValue {
  initialized:boolean;raceEpoch:number;mapEpoch:number;lastStep:number;lastImpactCount:number;
  held:boolean;heldTicks:number;turnTicks:number;rearmTicks:number;pressure:number;turnIn:number;deceleration:number;
}
export interface TrailBrakeInput {
  step:number;raceEpoch:number;mapEpoch:number;impactCount:number;admitted:boolean;paused:boolean;blocked:boolean;
  speed:number;brake:boolean;held:number;turn:number;
}
export function emptyTrailBrake():TrailBrakeValue {
  return {initialized:false,raceEpoch:0,mapEpoch:0,lastStep:0,lastImpactCount:0,held:false,heldTicks:0,
    turnTicks:0,rearmTicks:0,pressure:0,turnIn:0,deceleration:0};
}
export function trailBrakeTuning(profile:Readonly<VehicleHandlingProfile>){
  return profile.id==='agile'?{bite:34,ramp:14,turn:.18,release:10}:
    profile.id==='powerful'?{bite:26,ramp:22,turn:.08,release:14}:{bite:30,ramp:18,turn:.12,release:12};
}
/** Digital brake hold has a progressive bite. One short turn-in episode cannot
 * be renewed by rapidly tapping; the off-brake rearm clock must complete first. */
export function advanceTrailBrake(previous:Readonly<TrailBrakeValue>,input:Readonly<TrailBrakeInput>,
  profile:Readonly<VehicleHandlingProfile>):TrailBrakeValue {
  const same=previous.initialized&&previous.raceEpoch===input.raceEpoch&&previous.mapEpoch===input.mapEpoch&&
    input.step>=previous.lastStep&&input.impactCount>=previous.lastImpactCount;
  if(input.paused)return same?{...previous,lastStep:input.step}:emptyTrailBrake();
  if(!input.admitted||input.blocked||(same&&input.impactCount>previous.lastImpactCount))return emptyTrailBrake();
  if(!same&&!input.brake)return emptyTrailBrake();
  if(same&&input.step===previous.lastStep)return {...previous};
  const tuning=trailBrakeTuning(profile);
  const state=same?{...previous}:{...emptyTrailBrake(),initialized:true,raceEpoch:input.raceEpoch,mapEpoch:input.mapEpoch,
    lastImpactCount:input.impactCount,rearmTicks:TRAIL_REARM_TICKS};
  state.lastStep=input.step;state.lastImpactCount=input.impactCount;
  state.turnTicks=Math.max(0,state.turnTicks-1);
  const rising=input.brake&&!state.held;
  if(rising){
    if(state.rearmTicks>=TRAIL_REARM_TICKS)state.turnTicks=TRAIL_TURN_TICKS;
    state.rearmTicks=0;state.heldTicks=0;
  }
  state.held=input.brake;
  if(input.brake){
    state.heldTicks=Math.min(tuning.ramp,state.heldTicks+1);
    state.pressure=q(Math.max(state.pressure,Math.min(1,.5+.5*state.heldTicks/tuning.ramp)));
    state.rearmTicks=0;
  }else{
    state.heldTicks=0;state.rearmTicks=Math.min(TRAIL_REARM_TICKS,state.rearmTicks+1);
    state.pressure=q(Math.max(0,state.pressure-1/tuning.release));
  }
  state.deceleration=input.brake?q(tuning.bite+(66-tuning.bite)*Math.max(0,Math.min(1,(state.pressure-.5)*2))):0;
  const into=input.speed>=80&&Math.abs(input.turn)>=.75&&input.held===Math.sign(input.turn);
  const target=into?q(tuning.turn*state.turnTicks/TRAIL_TURN_TICKS):0;
  // Releasing settles the load instead of maintaining a full steering bonus;
  // changing steering/curve direction removes it immediately, never autosteers.
  state.turnIn=into?(input.brake?target:q(Math.min(target,Math.max(0,state.turnIn-tuning.turn/tuning.release)))):0;
  return state;
}
/** Both route intent and its committed sweep read the same outgoing tick. */
export function trailBrakeFeel(state:Readonly<TrailBrakeValue>,raceEpoch:number,mapEpoch:number,step:number):DrivingBrakeFeel|undefined {
  return state.initialized&&state.raceEpoch===raceEpoch&&state.mapEpoch===mapEpoch&&state.lastStep===step?
    {deceleration:state.deceleration,turnIn:state.turnIn}:undefined;
}
