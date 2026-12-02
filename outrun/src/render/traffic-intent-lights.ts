import {ProjectionBuffers} from './projection-buffers.ts';

export interface TrafficIntentBounds {left:number;right:number;bottom:number;top:number;height:number;depth:number;}
const amber=new Uint8Array([255,184,32]),dark=new Uint8Array([48,30,16]);
/** The authored source sprite stays intact. Two hard-edged lamp clusters share
 * its projection, clip plane and painter slot; elapsed fixed steps freeze on
 * pause and cannot be extended by a skipped render. */
export function appendTrafficIntentLight(buffer:ProjectionBuffers,p:TrafficIntentBounds,
  sourceWidth:number,sourceHeight:number,direction:number,ticks:number):number {
  if((direction!==-1&&direction!==1)||ticks<1||Math.floor((ticks-1)/8)%2!==0)return 0;
  const width=p.right-p.left,ux=width/sourceWidth,uy=p.height/sourceHeight;
  const center=(p.left+p.right)/2+direction*width*.38;
  const y=p.top-p.height+p.height*.21;
  let count=0;
  for(let layer=0;layer<2;layer++){
    const halfWidth=ux*(layer===0?3:2),halfHeight=uy*(layer===0?2.5:1.5);
    const bottom=Math.max(p.bottom,y-halfHeight),top=Math.min(p.top,y+halfHeight);
    if(top<=bottom)continue;
    const q=buffer.count;
    buffer.strip(center-halfWidth,center+halfWidth,bottom,center-halfWidth,center+halfWidth,top,p.depth,layer===0?dark:amber);
    // Existing composite material's alpha-zero vertex convention selects a
    // solid RGB cluster, with opaque output, rather than sampling the atlas.
    for(let vertex=0;vertex<4;vertex++)buffer.colors[q*16+vertex*4+3]=0;
    count++;
  }
  return count;
}
