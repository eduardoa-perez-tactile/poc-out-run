import {math} from '@gameengine/runtime';
import type {ReadonlySourceBiomeData,TrafficPoolValue} from '../schema.gen.ts';
import type {TrafficPlayerSample} from './traffic-math.ts';
import {PLAYER_COLLIDER,collisionTrafficHull} from './collision-metadata.ts';
import {sampleRouteZ} from './route-space.ts';

const q=math.fround,LIMIT=q(.9),RATE=q(.3),MARGIN=64,NEAR=18000;
export const TRAFFIC_INTENT_LEAD_TICKS=36;
export function clearTrafficIntent(pool:TrafficPoolValue,slot:number):void {
  pool.intentTicks[slot]=0;pool.intentDirection[slot]=0;pool.moving[slot]=0;
}
function clamp(v:number):number{return q(Math.max(-LIMIT,Math.min(LIMIT,v)));}
function zDistance(a:number,b:number,data:ReadonlySourceBiomeData):number {
  const period=data.totalCount*data.segmentLength;
  let d=sampleRouteZ(data,a).canonicalZ-sampleRouteZ(data,b).canonicalZ;
  if(d>period/2)d-=period;else if(d< -period/2)d+=period;return d;
}
function x(z:number,offset:number,side:number,data:ReadonlySourceBiomeData):number {
  return q(q(offset*1600)+(side===1?data.segments[sampleRouteZ(data,z).row]!.gap:0));
}
function future(z:number,speed:number,ticks:number):number {return Math.max(0,Math.min(0x7fffffff,z+Math.floor(speed*ticks)));}
function intersects(a:number,b:number,c:number,d:number,radius:number):boolean {
  return Math.min(a,b)<=Math.max(c,d)+radius&&Math.max(a,b)>=Math.min(c,d)-radius;
}
/** An announced target reserves its swept body corridor. Actual route gaps,
 * rather than logical side flags, decide whether fork arms can interfere. */
export function trafficIntentSafe(pool:TrafficPoolValue,slot:number,target:number,player:TrafficPlayerSample,data:ReadonlySourceBiomeData):boolean {
  const z=pool.z[slot]!,offset=pool.offset[slot]!,speed=pool.speed[slot]!;
  const lead=Math.max(0,TRAFFIC_INTENT_LEAD_TICKS-pool.intentTicks[slot]!);
  const ticks=Math.min(160,lead+Math.ceil(Math.abs(target-offset)/q(RATE*q(1/60)))+1);
  const a=x(z,offset,pool.side[slot]!,data),b=x(future(z,speed,ticks),target,pool.side[slot]!,data);
  const hull=collisionTrafficHull(slot+1),pz=player.z,pSpeed=Math.max(0,player.z-player.previousZ);
  const dz=zDistance(z,pz,data),end=dz+(speed-pSpeed)*ticks;
  if(intersects(dz,end,0,0,hull.halfLength+PLAYER_COLLIDER.halfLength+MARGIN)){
    const px=q(player.lateral*1600),previous=q(player.previousLateral*1600);
    // Reserve the player's current control sweep, with a small continuation.
    const previousGap=player.side===1?data.segments[sampleRouteZ(data,player.previousZ).row]!.gap:0;
    const futureGap=player.side===1?data.segments[sampleRouteZ(data,future(pz,pSpeed,ticks)).row]!.gap:0;
    const projected=q(px+futureGap-previousGap+Math.max(-240,Math.min(240,(px-previous)*12)));
    if(intersects(a,b,previous,projected,hull.halfWidth+PLAYER_COLLIDER.halfWidth+MARGIN))return false;
  }
  for(let other=0;other<pool.population;other++){
    if(other===slot||pool.parked[other]!==0)continue;
    const otherZ=pool.z[other]!,otherSpeed=pool.speed[other]!,distance=zDistance(z,otherZ,data);
    if(!intersects(distance,distance+(speed-otherSpeed)*ticks,0,0,hull.halfLength+collisionTrafficHull(other+1).halfLength+MARGIN))continue;
    const ox=x(otherZ,pool.offset[other]!,pool.side[other]!,data);
    const ot=pool.intentDirection[other]!==0?pool.target[other]!:pool.offset[other]!;
    const endX=x(future(otherZ,otherSpeed,ticks),ot,pool.side[other]!,data);
    if(intersects(a,b,ox,endX,hull.halfWidth+collisionTrafficHull(other+1).halfWidth+MARGIN))return false;
  }
  const ahead=zDistance(z,player.z,data);
  if(ahead>=500&&ahead<=NEAR&&pool.side[slot]===player.side&&!rowBlocked(pool,slot,data)
    &&rowBlocked(pool,slot,data,target))return false;
  return true;
}
/** Is there a player-body-wide passage through this local traffic row? Expanded
 * intervals encode actual vehicle widths plus steering clearance; separate fork
 * arms are tested only where their physical road strips overlap. */
function rowBlocked(pool:TrafficPoolValue,slot:number,data:ReadonlySourceBiomeData,target?:number):boolean {
  const z=pool.z[slot]!,side=pool.side[slot]!,gap=side===1?data.segments[sampleRouteZ(data,z).row]!.gap:0;
  const boundary=1600-PLAYER_COLLIDER.halfWidth-MARGIN,left=gap-boundary,right=gap+boundary;
  const intervals:{lo:number;hi:number}[]=[];
  for(let other=0;other<pool.population;other++){
    if(pool.parked[other]!==0||Math.abs(zDistance(pool.z[other]!,z,data))>600)continue;
    const offset=target===undefined?pool.offset[other]!:other===slot?target:pool.intentDirection[other]!==0?pool.target[other]!:pool.offset[other]!;
    const at=x(pool.z[other]!,offset,pool.side[other]!,data);
    const radius=collisionTrafficHull(other+1).halfWidth+PLAYER_COLLIDER.halfWidth+MARGIN;
    if(at+radius<left||at-radius>right)continue;
    intervals.push({lo:at-radius,hi:at+radius});
  }
  intervals.sort((a,b)=>a.lo-b.lo);
  let cursor=left;
  for(const interval of intervals){if(interval.lo>cursor)return false;cursor=Math.max(cursor,interval.hi);if(cursor>=right)return true;}
  return false;
}
function yieldTarget(pool:TrafficPoolValue,slot:number,player:TrafficPlayerSample,data:ReadonlySourceBiomeData):number|null {
  const distance=zDistance(pool.z[slot]!,player.z,data);
  if(distance<500||distance>NEAR||pool.side[slot]!==player.side||!rowBlocked(pool,slot,data))return null;
  const offset=pool.offset[slot]!;
  // Only an outer car of a blocked row yields outward; the center does not
  // chase the player's lane, and reservations prevent converging maneuvers.
  const direction=offset<=0?-1:1,target=direction*LIMIT;
  for(let other=0;other<pool.population;other++){
    if(other===slot||pool.parked[other]!==0||Math.abs(zDistance(pool.z[other]!,pool.z[slot]!,data))>600)continue;
    const relative=q(x(pool.z[other]!,pool.offset[other]!,pool.side[other]!,data)-x(pool.z[slot]!,offset,pool.side[slot]!,data));
    if(direction*relative>0)return null;
  }
  return Math.abs(target-offset)>.02?target:null;
}
/** Real-route traffic only; legacy source proofs retain their original AI.
 * All forward trajectories are already advanced once before this phase. */
export function advanceTrafficIntents(pool:TrafficPoolValue,player:TrafficPlayerSample,data:ReadonlySourceBiomeData,dt:number):void {
  if(data.id===16){for(let slot=0;slot<pool.population;slot++)clearTrafficIntent(pool,slot);return;}
  for(let slot=0;slot<pool.population;slot++){
    if(pool.parked[slot]!==0||pool.active[slot]===0||pool.impactTicks[slot]!>0){clearTrafficIntent(pool,slot);continue;}
    if(pool.cooldown[slot]!>0){pool.cooldown[slot]=pool.cooldown[slot]!-1;continue;}
    const distance=zDistance(pool.z[slot]!,player.z,data);
    if(distance< -500||distance>NEAR){clearTrafficIntent(pool,slot);continue;}
    if(pool.intentDirection[slot]===0){
      const offset=pool.offset[slot]!,yielding=yieldTarget(pool,slot,player,data);
      let target=yielding;
      if(target===null&&pool.ai[slot]!==1&&Math.abs(distance)<=9000){
        if(pool.ai[slot]===2)target=clamp(offset+(offset>0?-.5:.5));
        else if(pool.ai[slot]===3&&pool.side[slot]===player.side){
          const gap=player.side===1?data.segments[sampleRouteZ(data,player.z).row]!.gap:0;
          target=clamp(player.lateral-q(gap/1600));
        }
      }
      if(target===null||Math.abs(target-offset)<.02)continue;
      // Do not announce a maneuver that is already unsafe. A later obstruction
      // holds the committed target rather than silently flipping direction.
      if(!trafficIntentSafe(pool,slot,target,player,data))continue;
      pool.target[slot]=target;pool.intentDirection[slot]=target<offset?-1:1;pool.intentTicks[slot]=1;pool.moving[slot]=1;continue;
    }
    const elapsed=pool.intentTicks[slot]!;pool.intentTicks[slot]=elapsed+1;
    if(elapsed<TRAFFIC_INTENT_LEAD_TICKS)continue;
    if(!trafficIntentSafe(pool,slot,pool.target[slot]!,player,data)){
      if(elapsed>=240){clearTrafficIntent(pool,slot);pool.cooldown[slot]=60;}
      continue;
    }
    const delta=q(pool.target[slot]!-pool.offset[slot]!),step=q(RATE*dt);
    pool.offset[slot]=q(pool.offset[slot]!+Math.max(-step,Math.min(step,delta)));
    if(pool.offset[slot]===pool.target[slot]){clearTrafficIntent(pool,slot);pool.cooldown[slot]=200;}
  }
}
