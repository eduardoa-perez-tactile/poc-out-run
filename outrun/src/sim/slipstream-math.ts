import {math} from '@gameengine/runtime';
import type {ReadonlySourceBiomeData,TrafficPoolValue} from '../schema.gen.ts';
import {sampleRouteZ} from './route-space.ts';
import {PLAYER_COLLIDER,collisionTrafficHull} from './collision-metadata.ts';

const q=math.fround;
export const DRAFT_CHARGE_TICKS=30, DRAFT_ARMED_TICKS=24, BOOST_TICKS=90, BOOST_TAPER_TICKS=15;
export const BOOST_EXTRA_SPEED=20, BOOST_COOLDOWN_TICKS=120;
export interface SlipstreamValue {
  initialized:boolean;raceEpoch:number;lastStep:number;mapEpoch:number;chargeTicks:number;armedTicks:number;
  boostTicks:number;extraSpeed:number;boostCount:number;lastBoostStep:number;cooldownTicks:number;lastImpactCount:number;
  targetSlot:number;targetGeneration:number;targetPoolEpoch:number;usedGenerations:number[];usedPoolEpoch:number;usedMapEpoch:number;
}
export interface DraftTarget {slot:number;generation:number;poolEpoch:number;gap:number;separation:number;clearWidth:number;}
export interface SlipstreamInput {
  step:number;raceEpoch:number;mapEpoch:number;poolEpoch:number;impactCount:number;
  active:boolean;paused:boolean;blocked:boolean;throttle:boolean;brake:boolean;steering:number;
  target:DraftTarget|null;
}
export function emptySlipstream(raceEpoch=0,mapEpoch=0,poolEpoch=0,impactCount=0):SlipstreamValue {
  return {initialized:true,raceEpoch,lastStep:0,mapEpoch,chargeTicks:0,armedTicks:0,boostTicks:0,extraSpeed:0,
    boostCount:0,lastBoostStep:0,cooldownTicks:0,lastImpactCount:impactCount,targetSlot:0,targetGeneration:0,targetPoolEpoch:0,
    usedGenerations:Array(32).fill(0),usedPoolEpoch:poolEpoch,usedMapEpoch:mapEpoch};
}
export function cancelSlipstream(previous:Readonly<SlipstreamValue>,cooldown=false):SlipstreamValue {
  return {...previous,chargeTicks:0,armedTicks:0,boostTicks:0,extraSpeed:0,targetSlot:0,targetGeneration:0,targetPoolEpoch:0,
    cooldownTicks:cooldown?Math.max(previous.cooldownTicks,BOOST_COOLDOWN_TICKS):previous.cooldownTicks};
}
function valid(target:DraftTarget|null):target is DraftTarget {
  return target!==null&&target.gap>150&&target.gap<=5000;
}
/** The already advanced/recycled traffic pool must never be supplied here. */
export function draftTarget(pool:Readonly<TrafficPoolValue>,data:ReadonlySourceBiomeData,playerZ:number,lateral:number,
  previous:Readonly<SlipstreamValue>,speed:number):DraftTarget|null {
  if(speed<60||!pool.initialized||pool.mapId!==data.id)return null;
  const z=sampleRouteZ(data,playerZ).canonicalZ,x=q(lateral*1600);
  const target=(slot:number):DraftTarget|null=>{
    if(slot<0||slot>=pool.population||pool.parked[slot]!==0||pool.active[slot]===0||pool.speed[slot]!<=10)return null;
    if(previous.usedPoolEpoch===pool.epoch&&previous.usedMapEpoch===previous.mapEpoch&&previous.usedGenerations[slot]===pool.generation[slot])return null;
    const car=sampleRouteZ(data,pool.z[slot]!),gap=q(car.canonicalZ-z);
    if(gap<=150||gap>5000)return null;
    const carX=q(q(pool.offset[slot]!*1600)+(pool.side[slot]===1?data.segments[car.row]!.gap:0));
    return {slot,generation:pool.generation[slot]!,poolEpoch:pool.epoch,gap,separation:q(x-carX),
      clearWidth:q(PLAYER_COLLIDER.halfWidth+collisionTrafficHull(slot+1).halfWidth+40)};
  };
  // Retain a charged lifetime while pulling out of its alignment cone.
  if(previous.targetSlot>0){
    const old=target(previous.targetSlot-1);
    if(old&&old.generation===previous.targetGeneration&&old.poolEpoch===previous.targetPoolEpoch)return old;
  }
  let nearest:DraftTarget|null=null;
  for(let slot=0;slot<pool.population;slot++){
    const next=target(slot);if(!next||next.gap<450||Math.abs(next.separation)>250)continue;
    if(!nearest||next.gap<nearest.gap)nearest=next;
  }
  return nearest;
}
export function advanceSlipstream(previous:Readonly<SlipstreamValue>,input:Readonly<SlipstreamInput>):SlipstreamValue {
  const reset=!previous.initialized||previous.raceEpoch!==input.raceEpoch||previous.mapEpoch!==input.mapEpoch||
    previous.usedPoolEpoch!==input.poolEpoch||input.impactCount<previous.lastImpactCount||input.step<previous.lastStep;
  let next=reset?emptySlipstream(input.raceEpoch,input.mapEpoch,input.poolEpoch,input.impactCount):{...previous};
  if(reset&&previous.raceEpoch===input.raceEpoch){next.boostCount=previous.boostCount;next.lastBoostStep=previous.lastBoostStep;}
  if(!reset&&next.lastStep===input.step)return next;
  next.lastStep=input.step;
  if(input.paused)return next;
  const hit=input.impactCount>next.lastImpactCount;next.lastImpactCount=input.impactCount;
  if(!input.active||input.blocked||input.brake||hit)return cancelSlipstream(next,hit||next.boostTicks>0);
  if(next.cooldownTicks>0)next.cooldownTicks--;
  if(next.boostTicks>0){
    if(!input.throttle)return cancelSlipstream(next,true);
    next.boostTicks--;next.extraSpeed=q(BOOST_EXTRA_SPEED*Math.min(1,next.boostTicks/BOOST_TAPER_TICKS));
    if(next.boostTicks===0)next=cancelSlipstream(next,true);
    return next;
  }
  next.extraSpeed=0;
  if(next.cooldownTicks>0)return cancelSlipstream(next);
  const target=input.target;
  if(!valid(target)||next.usedGenerations[target.slot]===target.generation&&next.usedPoolEpoch===target.poolEpoch)return cancelSlipstream(next);
  const same=next.targetSlot===target.slot+1&&next.targetGeneration===target.generation&&next.targetPoolEpoch===target.poolEpoch;
  if(!same){next.chargeTicks=0;next.armedTicks=0;}
  next.targetSlot=target.slot+1;next.targetGeneration=target.generation;next.targetPoolEpoch=target.poolEpoch;
  if(target.gap>=450&&Math.abs(target.separation)<=250){
    next.chargeTicks=Math.min(DRAFT_CHARGE_TICKS,next.chargeTicks+1);
    if(next.chargeTicks===DRAFT_CHARGE_TICKS)next.armedTicks=DRAFT_ARMED_TICKS;
  }else if(next.armedTicks>0){
    if(input.throttle&&input.steering*target.separation>0&&Math.abs(target.separation)>=target.clearWidth){
      next.boostTicks=BOOST_TICKS;next.extraSpeed=BOOST_EXTRA_SPEED;next.boostCount++;next.lastBoostStep=input.step;
      next.usedGenerations=next.usedGenerations.slice();next.usedGenerations[target.slot]=target.generation;
      next.chargeTicks=0;next.armedTicks=0;return next;
    }
    next.armedTicks--;if(next.armedTicks===0)next=cancelSlipstream(next);
  }else next=cancelSlipstream(next);
  return next;
}
