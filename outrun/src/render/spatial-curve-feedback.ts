import type {CornerRoad} from '../ui/corner-entry-math.ts';
import type {SpatialRoadFeedback} from './spatial-road-feedback.ts';

export interface SpatialCurveAdvice {
  visible:boolean;direction:number;advice:number;bendRow:number;
}
const turnAt=(data:CornerRoad,row:number,side:number)=>{
  const segment=data.segments[row];
  return segment?segment.curve*(side===1&&segment.mirror?-1:1):0;
};
/** A read-only local road preview, independent of the entry sign's expiry.
 * It keeps the actual bend/exit visible even after slowing to the advised speed. */
export function spatialCurveFeedback(data:CornerRoad,playerRow:number,side:number,
  entry?:Readonly<SpatialCurveAdvice>):SpatialRoadFeedback|undefined {
  if(!Number.isInteger(playerRow)||playerRow<0||playerRow>=data.totalCount||(side!==0&&side!==1))return;
  const current=turnAt(data,playerRow,side),inCurve=Math.abs(current)>=.2;
  const approaching=entry?.visible===true&&entry.bendRow>=playerRow&&entry.bendRow<=playerRow+200&&
    entry.direction!==0&&Math.sign(turnAt(data,entry.bendRow,side))===entry.direction;
  if(!inCurve&&!approaching)return;
  const start=inCurve?playerRow:entry!.bendRow,direction=Math.sign(turnAt(data,start,side));
  let endRow=start;
  // Only the visible local road matters. Never scan or wrap into another map.
  const limit=Math.min(data.totalCount-1,playerRow+200);
  for(let row=start;row<=limit;row++){
    const turn=turnAt(data,row,side);
    if(Math.abs(turn)<.2||Math.sign(turn)!==direction)break;
    endRow=row;
  }
  const advised=entry?.direction===direction&&(entry.advice===1||entry.advice===2);
  return {curve:true,endRow,braking:advised,urgent:advised&&entry?.advice===2,
    bendRow:inCurve?Math.min(playerRow+70,endRow):entry!.bendRow,fork:false,side};
}
