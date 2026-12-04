import {ProjectionBuffers} from './projection-buffers.ts';

/** Observed driving advice only. No geometry here changes the road or the car. */
export interface SpatialRoadFeedback {
  braking:boolean;urgent:boolean;bendRow:number;fork:boolean;side:number;
}
export const SPATIAL_ROAD_CAPACITY=3000;
export const spatialRoadStats={quads:0,rails:0,bands:0};
export function resetSpatialRoadStats():void {spatialRoadStats.quads=spatialRoadStats.rails=spatialRoadStats.bands=0;}
const linear=(v:number)=>Math.round(255*(v/255<=.04045?v/255/12.92:((v/255+.055)/1.055)**2.4));
const cyan=[linear(48),linear(216),linear(230)],amber=[linear(255),linear(191),linear(48)],
  orange=[linear(255),linear(132),linear(40)],red=[linear(245),linear(72),linear(56)];
const tint=new Uint8Array(3);
function color(surface:ArrayLike<number>,accent:readonly number[],opacity:number):Uint8Array {
  for(let i=0;i<3;i++)tint[i]=Math.round(surface[i]!*(1-opacity)+accent[i]!*opacity);
  return tint;
}
/** Called only for a visible, already crest-clipped asphalt strip. The ends use
 * that row's own near/far projection, so these are ground ribbons, not billboards.
 * Color is blended with the actual asphalt because the shared road is opaque. */
export function appendSpatialRoadSegment(buffer:ProjectionBuffers,input:Readonly<SpatialRoadFeedback>,
  segment:number,playerRow:number,left0:number,right0:number,y0:number,left1:number,right1:number,y1:number,
  width0:number,width1:number,lateral:number,gap:number,surface:ArrayLike<number>):void {
  const ahead=segment-playerRow;
  if(ahead<6||ahead>135||y1<=y0)return;
  const fork=input.fork,braking=input.braking&&!fork;
  if(!fork&&!braking)return;
  // Once the bend's onset passes beneath the car, there is no moving target
  // stuck in front of it. Existing handling feedback covers the actual turn.
  if(braking&&(!Number.isFinite(input.bendRow)||input.bendRow<playerRow||segment>input.bendRow+3))return;
  const fade=Math.min(1,(136-ahead)/24),railColor=color(surface,cyan,.58*fade);
  const side=input.side===1?1:0;
  for(let arm=0;arm<2;arm++){
    if(!fork&&arm!==side)continue;
    // Both source carriageways coincide before their fork. Emit them once.
    if(fork&&arm===1&&Math.abs(right0-left0)<width0*.02&&Math.abs(right1-left1)<width1*.02)continue;
    const c0=arm===0?left0:right0,c1=arm===0?left1:right1;
    const local=lateral-(arm===1?gap/1600:0);
    // One lane-wide corridor on the current carriageway; fork previews use
    // each branch center and never connect across the non-driveable median.
    const lane=fork?0:Math.max(-2/3,Math.min(2/3,Math.round(local*1.5)*2/3));
    for(const edge of [-.29,.29]){
      const offset=lane+edge,stroke=.009;
      buffer.strip(c0+width0*(offset-stroke),c0+width0*(offset+stroke),y0,
        c1+width1*(offset-stroke),c1+width1*(offset+stroke),y1,.004,railColor);
      spatialRoadStats.quads++;spatialRoadStats.rails++;
    }
    if(!braking)continue;
    // Three spaced, world-anchored rectangular zones, amber then orange/red.
    // Broad spans survive foreshortening without filling the whole road.
    const until=input.bendRow-segment;
    let band=-1;
    if(until>=50&&until<=56)band=0;
    else if(until>=24&&until<=30)band=1;
    else if(until>=0&&until<=6)band=2;
    if(band<0)continue;
    const accent=band===0?amber:band===1?orange:input.urgent?red:orange;
    // Stronger one-row near/far edges keep each flat rectangle readable under
    // perspective, while its interior remains a quiet tint of the asphalt.
    const edge=until===50||until===56||until===24||until===30||until===0||until===6;
    const bandColor=color(surface,accent,(edge?.7:.32)*fade);
    buffer.strip(c0+width0*(lane-.27),c0+width0*(lane+.27),y0,
      c1+width1*(lane-.27),c1+width1*(lane+.27),y1,.0045,bandColor);
    spatialRoadStats.quads++;spatialRoadStats.bands++;
    // The tint scratch was used by the band; restore it for the next arm.
    color(surface,cyan,.58*fade);
  }
}
