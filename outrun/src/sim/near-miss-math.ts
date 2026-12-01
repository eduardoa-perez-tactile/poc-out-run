import {math} from '@gameengine/runtime';
import type {ReadonlySourceBiomeData,TrafficPoolValue} from '../schema.gen.ts';
import type {TrafficPassCandidate} from './traffic-math.ts';
import type {CollisionPlayerMotion} from './collision-motion.ts';
import {PLAYER_COLLIDER,collisionTrafficHull} from './collision-metadata.ts';
import {sampleRouteZ} from './route-space.ts';
import {routeCollisionPose} from './route-collision-motion.ts';

const q=math.fround;
export interface NearMissCandidate {epoch:number;slot:number;generation:number;side:number;}
/** Called before finalize mutates passed flags/recycles slots. Final eligibility
 * is applied separately, so a contact cannot grant a bonus on its hit tick. */
export function nearMissCandidates(player:CollisionPlayerMotion,pool:Readonly<TrafficPoolValue>,
  passes:readonly TrafficPassCandidate[],data:ReadonlySourceBiomeData,speed:number,blocked=false):NearMissCandidate[]{
  if(blocked||speed<60||player.barrier||player.lc!==player.ls||player.lf!==player.lr)return [];
  const p0=sampleRouteZ(data,player.z0).canonicalZ,p1=sampleRouteZ(data,player.z1).canonicalZ;
  if(p1<=p0||p1-p0>250)return [];
  const a=routeCollisionPose(player,false,data),b=routeCollisionPose(player,true,data),result:NearMissCandidate[]=[];
  for(const pass of passes){
    const slot=pass.slot;
    if(slot<0||slot>=pool.population||pool.parked[slot]!==0||pool.passed[slot]!==0||
      pass.epoch!==pool.epoch||pass.generation!==pool.generation[slot]||result.some(old=>old.slot===slot))continue;
    const c0=sampleRouteZ(data,pool.previousZ[slot]!),c1=sampleRouteZ(data,pool.z[slot]!);
    if(Math.abs(c1.canonicalZ-c0.canonicalZ)>200)continue;
    const g0=q(c0.canonicalZ-p0),g1=q(c1.canonicalZ-p1),closing=q(g0-g1);
    if(g0<0||g1>=0||closing<5)continue;
    const row0=data.segments[c0.row]!,row1=data.segments[c1.row]!;
    // Road-arm jumps and canonical wrap are not a physical close overtake.
    if(pool.side[slot]===1&&row0.gap!==row1.gap)continue;
    const t=q(g0/closing),playerX=q(a.x+q(q(b.x-a.x)*t));
    const offset=q(pool.previousOffset[slot]!+q(q(pool.offset[slot]!-pool.previousOffset[slot]!)*t));
    const carX=q(q(offset*1600)+(pool.side[slot]===1?row0.gap:0));
    const separation=q(playerX-carX),clearance=q(Math.abs(separation)-q(PLAYER_COLLIDER.halfWidth+collisionTrafficHull(slot+1).halfWidth));
    if(clearance>0&&clearance<=160)result.push({epoch:pass.epoch,slot,generation:pass.generation,side:separation>0?-1:1});
  }
  return result;
}
export function eligibleNearMisses(candidates:readonly NearMissCandidate[],awards:readonly TrafficPassCandidate[]):NearMissCandidate[]{
  return candidates.filter(candidate=>awards.some(award=>award.epoch===candidate.epoch&&award.slot===candidate.slot&&award.generation===candidate.generation));
}

export interface NearMissComboState {
  initialized:boolean;raceEpoch:number;lastStep:number;chain:number;multiplier:number;idleTicks:number;holdTicks:number;
  lastImpactCount:number;totalEvents:number;lastEventStep:number;lastSide:number;lastPoints:number;
  bonusStep:number;bonusPoints:number;totalBonus:number;
}
export interface NearMissComboInput {
  step:number;raceEpoch:number;active:boolean;paused:boolean;crashPhase:number;impactCount:number;
  clean:boolean;count:number;side:number;
}
export function emptyNearMissCombo(raceEpoch=0,impactCount=0):NearMissComboState {
  return {initialized:true,raceEpoch,lastStep:0,chain:0,multiplier:1,idleTicks:0,holdTicks:360,
    lastImpactCount:impactCount,totalEvents:0,lastEventStep:0,lastSide:0,lastPoints:0,bonusStep:0,bonusPoints:0,totalBonus:0};
}
function multiplier(chain:number){return Math.min(5,1+Math.floor(chain/2));}
/** A fixed-step score policy. The multiplier applies to near-miss bonuses only. */
export function advanceNearMissCombo(previous:Readonly<NearMissComboState>,input:Readonly<NearMissComboInput>):NearMissComboState {
  const reset=!previous.initialized||previous.raceEpoch!==input.raceEpoch||input.impactCount<previous.lastImpactCount;
  const next=reset?emptyNearMissCombo(input.raceEpoch,input.impactCount):{...previous};
  if(!reset&&next.lastStep===input.step)return next;
  next.lastStep=input.step;next.bonusPoints=0;next.bonusStep=0;
  if(input.paused||!input.active)return next;
  const hit=input.impactCount>next.lastImpactCount;next.lastImpactCount=input.impactCount;
  if(input.crashPhase!==0){next.chain=0;next.multiplier=1;next.idleTicks=Math.max(next.idleTicks,360);return next;}
  if(hit){next.chain=Math.floor(next.chain/2);next.multiplier=multiplier(next.chain);next.idleTicks=Math.max(next.idleTicks,180);return next;}
  if(input.count>0){
    const count=Math.max(0,Math.min(32,Math.trunc(input.count)));let points=0;
    for(let i=0;i<count;i++){next.chain=Math.min(8,next.chain+1);next.multiplier=multiplier(next.chain);points+=10000*next.multiplier;}
    next.totalEvents+=count;next.lastEventStep=input.step;next.lastSide=input.side<0?-1:1;next.lastPoints=points;
    next.bonusStep=input.step;next.bonusPoints=points;next.totalBonus+=points;next.idleTicks=0;next.holdTicks=input.clean?360:180;
    return next;
  }
  if(next.chain>0){
    next.idleTicks++;next.holdTicks=input.clean?360:180;
    if(next.idleTicks>=next.holdTicks&&(next.idleTicks-next.holdTicks)%60===0){next.chain--;next.multiplier=multiplier(next.chain);}
  }
  return next;
}
