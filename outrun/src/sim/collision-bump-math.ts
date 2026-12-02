import {math} from '@gameengine/runtime';
import type {ContactAcceptedValue} from '../schema.gen.ts';
import type {CollisionKey} from './collision-contacts.ts';

const q=math.fround;
export const BUMP_MAX_DELTA=q(.02),BUMP_TICKS=12,BUMP_GRACE_TICKS=24,HEAVY_BUMP_GRACE_TICKS=18;
export interface CollisionBumpValue {
  initialized:boolean;raceEpoch:number;mapEpoch:number;lastStep:number;impactCount:number;
  ticks:number;delta:number;direction:number;strength:number;graceTicks:number;heavy:boolean;contactAxis:number;
  contactKind:number;contactMapId:number;contactId:number;contactEpoch:number;contactGeneration:number;
}
export function emptyCollisionBump(raceEpoch=0,mapEpoch=0):CollisionBumpValue {
  return {initialized:true,raceEpoch,mapEpoch,lastStep:0,impactCount:0,ticks:0,delta:0,direction:0,strength:0,heavy:false,contactAxis:0,
    graceTicks:0,contactKind:0,contactMapId:0,contactId:0,contactEpoch:0,contactGeneration:0};
}
export function cancelCollisionBump(previous:Readonly<CollisionBumpValue>):CollisionBumpValue {
  return {...previous,ticks:0,delta:0,graceTicks:0};
}
/** The counter is the collision authority's acceptedCount, so presentation can
 * observe the direction even if it missed the single event delivery frame. */
export function startCollisionBump(previous:Readonly<CollisionBumpValue>,hit:Readonly<ContactAcceptedValue>,
  impactCount:number,step:number,fallbackDirection:number,severity=.65,heavy=false,contactAxis=0,normalDirection?:number):CollisionBumpValue {
  const separation=contactAxis===1?q(hit.playerZ-hit.otherZ):q(hit.playerX-hit.otherX),side=normalDirection??separation;
  const direction=side<0?-1:side>0?1:fallbackDirection<0?-1:1;
  const strength=q(Math.max(.3,Math.min(1,severity)));
  return {...previous,lastStep:step,impactCount,ticks:BUMP_TICKS,delta:contactAxis===1?0:q(direction*q(BUMP_MAX_DELTA*strength)),
    direction,strength,heavy,contactAxis,graceTicks:heavy?HEAVY_BUMP_GRACE_TICKS:BUMP_GRACE_TICKS,contactKind:hit.kind,contactMapId:hit.mapId,
    contactId:hit.id,contactEpoch:hit.epoch,contactGeneration:hit.generation};
}
export function advanceCollisionBump(previous:Readonly<CollisionBumpValue>,input:{step:number;raceEpoch:number;mapEpoch:number;
  admitted:boolean;paused:boolean;blocked:boolean}):CollisionBumpValue {
  let next=!previous.initialized||previous.raceEpoch!==input.raceEpoch||previous.mapEpoch!==input.mapEpoch||input.step<previous.lastStep
    ?emptyCollisionBump(input.raceEpoch,input.mapEpoch):{...previous};
  if(next.lastStep===input.step)return next;
  next.lastStep=input.step;
  if(input.paused)return next;
  if(!input.admitted||input.blocked)return cancelCollisionBump(next);
  next.graceTicks=Math.max(0,next.graceTicks-1);
  next.ticks=Math.max(0,next.ticks-1);
  next.delta=next.ticks>0?q(next.delta*q(.8)):0;
  return next;
}
export function bumpGraceContact(state:Readonly<CollisionBumpValue>):CollisionKey|undefined {
  return state.graceTicks>0?{kind:state.contactKind===1?'roadside':'traffic',mapId:state.contactMapId,
    id:state.contactId,epoch:state.contactEpoch,generation:state.contactGeneration}:undefined;
}
