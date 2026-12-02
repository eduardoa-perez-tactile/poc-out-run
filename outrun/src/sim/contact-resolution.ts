import {math} from '@gameengine/runtime';
import type {ReadonlySourceBiomeData,TrafficPoolValue} from '../schema.gen.ts';
import {PLAYER_COLLIDER,collisionTrafficHull} from './collision-metadata.ts';
import type {CollisionPlayerMotion,CollisionTrafficMotion,CollisionWitness} from './collision-motion.ts';
import {routeCollisionPose,sweptRouteContact} from './route-collision-motion.ts';
import {sampleRouteZ} from './route-space.ts';

const q=math.fround,SKIN=2,LANE=q(.9);
export interface ContactNormal {axis:0|1;direction:-1|1;}
function motion(pool:Readonly<TrafficPoolValue>,slot:number):CollisionTrafficMotion {
  return {kind:'traffic',z0:pool.previousZ[slot]!,z1:pool.z[slot]!,offset0:pool.previousOffset[slot]!,
    offset1:pool.offset[slot]!,side:pool.side[slot] as 0|1};
}
/** Use the entered slab face, rather than the car's position on the road.
 * Initial penetrations choose the shortest separating face; centered rear hits
 * use relative forward movement to retain which car was following the other. */
export function trafficContactNormal(witness:CollisionWitness,player:CollisionPlayerMotion,
  pool:Readonly<TrafficPoolValue>,slot:number,data:ReadonlySourceBiomeData):ContactNormal {
  const hull=collisionTrafficHull(slot+1),dx=q(witness.a.x-witness.b.x),dz=q(witness.a.z-witness.b.z);
  const width=q(PLAYER_COLLIDER.halfWidth+hull.halfWidth),length=PLAYER_COLLIDER.halfLength+hull.halfLength;
  const xFace=Math.abs(Math.abs(dx)-width),zFace=Math.abs(Math.abs(dz)-length);
  const axis:0|1=witness.toi===0
    ?width-Math.abs(dx)<length-Math.abs(dz)?0:1:xFace<zFace?0:1;
  if(axis===0)return {axis,direction:dx<0?-1:dx>0?1:player.ls-player.l0>=0?-1:1};
  const relative=(player.z1-player.z0)-(pool.z[slot]!-pool.previousZ[slot]!);
  return {axis,direction:dz<0?-1:dz>0?1:relative>=0?-1:1};
}
function longitudinal(pool:TrafficPoolValue,slot:number,player:CollisionPlayerMotion,
  data:ReadonlySourceBiomeData,direction:-1|1):boolean {
  const hull=collisionTrafficHull(slot+1),length=PLAYER_COLLIDER.halfLength+hull.halfLength+SKIN;
  const a=routeCollisionPose(player,true,data),b=routeCollisionPose(motion(pool,slot),true,data);
  const period=data.totalCount*data.segmentLength;
  let delta=a.z-direction*length-b.z;
  if(delta>period/2)delta-=period;else if(delta< -period/2)delta+=period;
  const value=direction<0?Math.ceil(pool.z[slot]!+delta):Math.floor(pool.z[slot]!+delta);
  if(value<0||value>0x7fffffff||Math.abs(value-pool.previousZ[slot]!)>period)return false;
  pool.z[slot]=value;return true;
}
/** Resolve only NPC endpoints. Player camera, controls, terrain trace and route
 * decisions remain authoritative. The previous NPC pose stays intact, so the
 * rendered motion includes its remaining movement from first contact instead
 * of drawing a teleport from a replaced interpolation history.
 *
 * This constraint is independent of penalty grace/ledgers: protected cars are
 * still solid, and every changed slot is excluded from a clean-pass reward.
 */
export function resolveRouteTrafficContacts(player:CollisionPlayerMotion,pool:TrafficPoolValue,
  data:ReadonlySourceBiomeData,endpoint=false):{mask:number;resolved:number} {
  if(data.id===16)return {mask:0,resolved:0};
  const a=routeCollisionPose(player,true,data),source=endpoint?{...player,z0:player.z1,l0:player.lf,ls:player.lf,
    lc:player.lf,lr:player.lf,drift:0,carryApplied:false,previousGap:data.segments[sampleRouteZ(data,player.z1).row]!.gap}:player;
  let mask=0,resolved=0;
  for(let slot=0;slot<pool.population;slot++){
    if(pool.parked[slot])continue;
    const npc=motion(pool,slot),hull=collisionTrafficHull(slot+1),witness=sweptRouteContact(source,PLAYER_COLLIDER,npc,hull,data);
    if(!witness)continue;
    const normal=trafficContactNormal(witness,source,pool,slot,data),b=routeCollisionPose(npc,true,data);
    const width=q(PLAYER_COLLIDER.halfWidth+hull.halfWidth),length=PLAYER_COLLIDER.halfLength+hull.halfLength;
    let changed=false;
    if(normal.axis===0&&Math.abs(q(a.z-b.z))<=length+SKIN&&normal.direction*q(a.x-b.x)<width+SKIN){
      const gap=pool.side[slot]===1?data.segments[sampleRouteZ(data,pool.z[slot]!).row]!.gap:0;
      const offset=q(q(a.x-normal.direction*q(width+SKIN)-gap)/1600);
      if(Math.abs(offset)<=LANE){pool.offset[slot]=offset;changed=offset!==npc.offset1;}
      else changed=longitudinal(pool,slot,source,data,witness.a.z<=witness.b.z?-1:1);
    }else if(normal.axis===1&&Math.abs(q(a.x-b.x))<=width+SKIN&&normal.direction*q(a.z-b.z)<length+SKIN){
      changed=longitudinal(pool,slot,source,data,normal.direction);
      if(!changed){
        const gap=pool.side[slot]===1?data.segments[sampleRouteZ(data,pool.z[slot]!).row]!.gap:0;
        const offset=q(q(a.x+(a.x<=b.x?1:-1)*q(width+SKIN)-gap)/1600);
        if(Math.abs(offset)<=LANE){pool.offset[slot]=offset;changed=true;}
      }
    }
    if(changed){mask=(mask|(1<<slot))>>>0;resolved++;}
  }
  return {mask,resolved};
}
