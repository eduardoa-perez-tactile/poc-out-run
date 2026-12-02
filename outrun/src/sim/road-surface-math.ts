import {math} from '@gameengine/runtime';
import {WHEEL_HALF_TRACK,WHEEL_CONTACT_HALF_WIDTH} from './terrain-math.ts';

const q=math.fround,DEPTH=400,EDGE=96;
export interface RoadSurfaceSample {
  leftSurface:number;rightSurface:number;leftEdge:number;rightEdge:number;offRoadDepth:number;roughness:number;
}
const surface=(value:number)=>value>=1&&value<=4?value:0;
const grain=(value:number)=>value===1?.45:value===2?.65:value===3?.25:value===4?.85:0;
/** Signed distance to the union of the source's physical wheel-contact strips.
 * A touching fork is one strip: its hidden inner seams cannot rumble or drag. */
function signedDistance(wheel:number,gap:number):number {
  const width=WHEEL_CONTACT_HALF_WIDTH;
  if(gap<=width*2){
    if(wheel< -width)return q(-width-wheel);
    if(wheel>gap+width)return q(wheel-gap-width);
    return q(-Math.min(wheel+width,gap+width-wheel));
  }
  const a=Math.abs(wheel)-width,b=Math.abs(wheel-gap)-width;
  return q(Math.min(a,b));
}
export function sampleRoadSurface(lateral:number,gap:number,terrain:number,roadTerrain=0):RoadSurfaceSample {
  const x=q(lateral*1600),left=signedDistance(q(x-WHEEL_HALF_TRACK),gap),right=signedDistance(q(x+WHEEL_HALF_TRACK),gap);
  const leftSurface=surface(left>0?terrain:roadTerrain),rightSurface=surface(right>0?terrain:roadTerrain);
  const leftEdge=q(Math.max(0,1-Math.abs(left)/EDGE)),rightEdge=q(Math.max(0,1-Math.abs(right)/EDGE));
  const offRoadDepth=q(q(Math.min(1,Math.max(0,left)/DEPTH)+Math.min(1,Math.max(0,right)/DEPTH))/2);
  const roughness=q(Math.min(1,(grain(leftSurface)+grain(rightSurface))/2+Math.max(leftEdge,rightEdge)*.25));
  return {leftSurface,rightSurface,leftEdge,rightEdge,offRoadDepth,roughness};
}
/** Additional loss grows continuously with how far BOTH wheels leave the road.
 * A grazing wheel costs very little; no depth means exactly no added loss,
 * including a fully snow-covered road. Steering and route integration stay with
 * the ordinary driver. No observation clock or presentation state is involved. */
export function applyRoadSurfaceDrag(speed:number,sample:RoadSurfaceSample,terrain:number,dt:number):number {
  if(sample.offRoadDepth<=0||speed<=0)return speed;
  const resistance=terrain===1?22:terrain===2?18:terrain===3?14:terrain===4?30:18;
  const rate=q(q(8+resistance)*sample.offRoadDepth),speedFactor=q(Math.min(1,q(.25+q(speed/200)*.75)));
  return q(Math.max(0,q(speed-q(q(rate*speedFactor)*dt))));
}
