import type {ReadonlySourceBiomeData,TrafficPoolValue,RouteTrafficCoordinatesValue} from '../schema.gen.ts';
import {sampleRouteZ} from '../sim/route-space.ts';
import {PLAYER_COLLIDER,collisionTrafficHull} from '../sim/collision-metadata.ts';

export const WARNING_SECONDS=1.3,URGENT_WARNING_SECONDS=.6;
export interface CollisionWarningGrace {mapId:number;id:number;epoch:number;generation:number;}
export interface WarningPlayer {
  z:number;lateral:number;previousLateral:number;speed:number;grace?:CollisionWarningGrace;
}
export interface CollisionThreat {slot:number;generation:number;seconds:number;level:number;}
const clamp=(value:number,limit:number)=>Math.max(-limit,Math.min(limit,value));

/** Read-only road-space prediction. Recorded raw coordinates are sampled before
 * comparing aliases; adjacent lanes, departing cars and the touched life stay quiet. */
export function closingTrafficThreat(data:ReadonlySourceBiomeData,pool:Readonly<TrafficPoolValue>,
  coordinates:Readonly<RouteTrafficCoordinatesValue>,player:Readonly<WarningPlayer>):CollisionThreat|null {
  if(!pool.initialized||!coordinates.initialized||pool.mapId!==data.id||player.speed<=0)return null;
  const playerZ=sampleRouteZ(data,player.z).canonicalZ,playerX=player.lateral*1600;
  const playerVx=clamp((player.lateral-player.previousLateral)*1600*60,1600);
  let selected:CollisionThreat|null=null;
  for(let slot=0;slot<pool.population;slot++){
    if(pool.parked[slot]||!pool.active[slot])continue;
    const grace=player.grace;
    if(grace&&grace.mapId===data.id&&grace.id===slot&&grace.epoch===pool.epoch&&grace.generation===pool.generation[slot])continue;
    const car=sampleRouteZ(data,coordinates.rawZ[slot]!),gap=car.canonicalZ-playerZ;
    const hull=collisionTrafficHull(slot+1),contactLength=PLAYER_COLLIDER.halfLength+hull.halfLength;
    if(gap<=contactLength)continue;
    // Synchronized activation/rebase history has no movement yet; the current
    // source speed is its useful forecast. Otherwise use actual swept movement.
    const moved=coordinates.rawZ[slot]!-coordinates.previousRawZ[slot]!;
    const speed=moved>0&&moved<=200?moved:pool.speed[slot]!;
    const closing=player.speed-speed;if(closing<=0)continue;
    const seconds=(gap-contactLength)/(closing*60);
    if(seconds>WARNING_SECONDS)continue;
    const horizon=Math.min(seconds,.4);
    const x=pool.offset[slot]!*1600+(pool.side[slot]===1?data.segments[car.row]!.gap:0);
    const vx=clamp((pool.offset[slot]!-pool.previousOffset[slot]!)*1600*60,1600);
    const separation=x+vx*horizon-playerX-playerVx*horizon;
    if(Math.abs(separation)>PLAYER_COLLIDER.halfWidth+hull.halfWidth)continue;
    if(!selected||seconds<selected.seconds)selected={slot,generation:pool.generation[slot]!,seconds,
      level:seconds<=URGENT_WARNING_SECONDS?2:1};
  }
  return selected;
}
