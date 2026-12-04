import type {ReadonlySourceBiomeData} from '../schema.gen.ts';
import {ProjectionBuffers} from './projection-buffers.ts';
import {sourceProjectionBuffers,sourceProjectionStats} from './source-projection.ts';
import {ROAD_HALF_WIDTH,VISIBLE_SEGMENTS} from './road-projection.ts';
import {CHEVRON_RECTANGLES,CHEVRON_RECTANGLE_COUNT,CHEVRON_WIDTH,CHEVRON_HEIGHT} from './roadside-chevron-pixels.ts';

export const ROADSIDE_CHEVRON_QUADS=3*CHEVRON_RECTANGLE_COUNT;
export interface RoadsideChevronCue {active:boolean;bendRow:number;direction:number;roadSide:number;boundaryRow:number;}
const RIGHT='a0b337537659ef3a8ab3c4e42236049c946f8e029f48e185463df12075392a84';
const LEFT='5c8b9226b925d9b16c6e909a037febe86c9a39f9553ed5d8f2ef46b02d893631';
// Original opaque RGB converted from sRGB into the existing solid-colour channel.
const colors=[new Uint8Array([0,0,0]),new Uint8Array([190,4,4]),new Uint8Array([190,190,190])];
/** The original opposite chevron is an exact image mirror. Source-map markings
 * already near this world row win over our additional guidance signs. */
export function hasAuthoredChevron(data:ReadonlySourceBiomeData,row:number,cue:Readonly<RoadsideChevronCue>):boolean {
  const hash=cue.direction>0?RIGHT:LEFT;
  let id=-1;for(const object of data.objects)if(object.sha256===hash){id=object.id;break;}
  if(id<0)return false;
  for(let at=Math.max(0,row-24);at<=Math.min(data.totalCount-1,row+24);at++){
    for(let i=data.objectOffsets[at]!;i<data.objectOffsets[at+1]!;i++){
      const p=data.placements[i]!,d=data.definitions[p.definition]!;
      if(d.objectId===id&&Number(d.side)===cue.roadSide)return true;
    }
  }
  return false;
}
/** Called within the ordinary far-to-near painter row. Signs are visual only:
 * they cannot add roadside collision shapes or choose the player's road. */
export function appendRoadsideChevrons(buffer:ProjectionBuffers,data:ReadonlySourceBiomeData,segment:number,aspect:number,
  cue?:Readonly<RoadsideChevronCue>):number {
  if(!cue?.active||(cue.direction!==-1&&cue.direction!==1)||(cue.roadSide!==0&&cue.roadSide!==1)||
    !Number.isInteger(cue.bendRow)||cue.bendRow<0||segment>cue.boundaryRow||segment>=data.totalCount)return 0;
  const delta=segment-cue.bendRow;
  if(delta!==0&&delta!==30&&delta!==60)return 0;
  const row=data.segments[segment]!;
  const turn=row.curve*(cue.roadSide===1&&row.mirror?-1:1);
  if(Math.sign(turn)!==cue.direction||Math.abs(turn)<.2||hasAuthoredChevron(data,segment,cue))return 0;
  const base=Math.floor(sourceProjectionStats.cameraOriginZ/data.segmentLength),n=segment-base;
  const player=Math.floor(sourceProjectionStats.playerSampleZ/data.segmentLength);
  if(n<1||n>=VISIBLE_SEGMENTS||segment<player)return 0;
  const b=sourceProjectionBuffers,s=b.scale[n]!;if(!(s>0))return 0;
  const offset=cue.direction>0?-1.24:1.24;
  const center=(cue.roadSide===1?b.right[n]!:b.left[n]!)+offset*ROAD_HALF_WIDTH*aspect*s;
  // Match source sign scale1.2, pivot and the original source prop projection.
  const unit=s*aspect*(.3/170*ROAD_HALF_WIDTH)*1.2000000476837158;
  const ux=unit*3.2,uy=unit*3.43,width=CHEVRON_WIDTH*ux,height=CHEVRON_HEIGHT*uy;
  const left=center-(offset<0?width:0),bottom=b.ground[n]!,top=bottom+height,crest=b.clip[n]!;
  if(left+width<=-aspect||left>=aspect||top<=Math.max(-1,crest)||bottom>=1)return 0;
  const depth=.02+(VISIBLE_SEGMENTS-n)*.0001,first=buffer.count;
  for(let i=0;i<CHEVRON_RECTANGLES.length;i+=5){
    const sourceX=CHEVRON_RECTANGLES[i]!,y=CHEVRON_RECTANGLES[i+1]!,w=CHEVRON_RECTANGLES[i+2]!,h=CHEVRON_RECTANGLES[i+3]!;
    const x=cue.direction>0?sourceX:CHEVRON_WIDTH-sourceX-w;
    const l=left+x*ux,r=l+w*ux,t=top-y*uy,bb=Math.max(crest,t-h*uy);
    if(t<=bb)continue;
    const q=buffer.count;buffer.strip(l,r,bb,l,r,t,depth,colors[CHEVRON_RECTANGLES[i+4]!]!);
    for(let v=0;v<4;v++)buffer.colors[q*16+v*4+3]=0;
  }
  return buffer.count-first;
}
