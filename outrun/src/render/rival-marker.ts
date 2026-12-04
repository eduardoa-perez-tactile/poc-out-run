import type {RivalEncounterValue,TrafficPoolValue} from '../schema.gen.ts';
import type {TrafficIntentBounds} from './traffic-intent-lights.ts';
import {ProjectionBuffers} from './projection-buffers.ts';

const dark=new Uint8Array([16,24,32]),yellow=new Uint8Array([247,247,0]);
/** A recycled slot must never inherit the old opponent's marker. */
export function rivalMarkerSlot(rival:Readonly<RivalEncounterValue>,pool:Readonly<TrafficPoolValue>,raceEpoch:number,routeEpoch:number):number {
  const slot=rival.slot;
  return rival.initialized&&rival.phase===1&&rival.raceEpoch===raceEpoch&&rival.routeEpoch===routeEpoch&&
    pool.initialized&&pool.epoch===rival.poolEpoch&&Number.isInteger(slot)&&slot>=0&&slot<pool.population&&
    pool.generation[slot]===rival.generation&&pool.active[slot]!==0&&pool.parked[slot]===0?slot:-1;
}
/** A hard-edged yellow diamond with a dark rim in the original yellow/navy palette. They share the
 * car's painter slot and optical transform; the original car pixels stay intact. */
export function appendRivalMarker(buffer:ProjectionBuffers,p:TrafficIntentBounds,sourceWidth:number,sourceHeight:number):number {
  const width=p.right-p.left;
  if(width<=0||p.height<=0||p.top<=p.bottom||sourceWidth<=0||sourceHeight<=0)return 0;
  const ux=width/sourceWidth,uy=p.height/sourceHeight,center=(p.left+p.right)/2;
  // A distant source sprite still needs a readable static target marker.
  const base=p.top+Math.max(uy*3,.006),halfWidth=Math.max(ux*9,.018),height=Math.max(uy*9,.024);
  for(let layer=0;layer<2;layer++){
    const insetX=layer===0?0:Math.max(ux*1.5,.003),insetY=layer===0?0:Math.max(uy*1.5,.003);
    const bottom=base+insetY,top=base+height-insetY,half=halfWidth-insetX;
    const q=buffer.count;
    const middle=(bottom+top)/2;
    buffer.quad(center,bottom,center+half,middle,center,top,center-half,middle,p.depth,layer===0?dark:yellow);
    // Existing composite material alpha-zero convention selects opaque RGB.
    for(let vertex=0;vertex<4;vertex++)buffer.colors[q*16+vertex*4+3]=0;
  }
  return 2;
}
