import type {VehicleHandlingProfile} from '../sim/vehicle-handling.ts';

export interface CornerEntryVisual {
  initialized:boolean;visible:boolean;raceEpoch:number;routeEpoch:number;mapEpoch:number;mapId:number;
  direction:number;severity:number;advice:number;gripWarning:number;bendRow:number;lastPlayerRow:number;targetSpeed:number;
}
export interface CornerEntryInput {
  valid:boolean;phase:number;resumePhase:number;raceEpoch:number;routeEpoch:number;mapEpoch:number;mapId:number;
  playerRow:number;boundaryRow:number;speed:number;roadSide:number;steering:number;held:number;throttle:boolean;brake:boolean;
  blocked:boolean;slideLoadTicks:number;slideSlip:number;
}
export interface CornerRoad {
  readonly segmentLength:number;readonly totalCount:number;
  readonly segments:ReadonlyArray<{readonly curve:number;readonly mirror:boolean}>;
}
export function emptyCornerEntry():CornerEntryVisual {
  return {initialized:false,visible:false,raceEpoch:0,routeEpoch:0,mapEpoch:0,mapId:0,direction:0,severity:0,advice:0,
    gripWarning:0,bendRow:0,lastPlayerRow:0,targetSpeed:0};
}
const clamp=(v:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,v));
export function cornerEntryLeadRows(speed:number,segmentLength=150):number {
  return clamp(Math.ceil(Math.max(0,speed)*60*2.5/segmentLength),45,200);
}
function turnAt(data:CornerRoad,row:number,side:number):number {
  const segment=data.segments[row];return segment?segment.curve*(side===1&&segment.mirror?-1:1):0;
}
/** An arcade suggestion, not a physical limit or a steering/braking assist. */
export function cornerEntryTargetSpeed(severity:number,profile:Readonly<VehicleHandlingProfile>):number {
  const nominal=severity===3?140:severity===2?165:195;
  return clamp(nominal+(profile.id==='agile'?8:profile.id==='powerful'?-8:0),100,200);
}
/** Sample only this map's occupied carriageway, never modulo into a future map.
 * Hold a bend's onset while slowing down so the advisory does not blink away. */
export function advanceCornerEntry(previous:Readonly<CornerEntryVisual>,input:Readonly<CornerEntryInput>,data:CornerRoad,
  profile:Readonly<VehicleHandlingProfile>):CornerEntryVisual {
  const racing=input.phase===1,paused=(input.phase===8||input.phase===9)&&input.resumePhase===1;
  if(!input.valid||(!racing&&!paused)||input.blocked||(input.roadSide!==0&&input.roadSide!==1))return emptyCornerEntry();
  const same=previous.initialized&&previous.raceEpoch===input.raceEpoch&&previous.routeEpoch===input.routeEpoch&&
    previous.mapEpoch===input.mapEpoch&&previous.mapId===input.mapId&&input.playerRow>=previous.lastPlayerRow;
  if(paused)return same?{...previous,visible:false,gripWarning:0}:emptyCornerEntry();
  const start=Math.max(0,Math.floor(input.playerRow)),boundary=Math.min(data.totalCount-1,Math.floor(input.boundaryRow));
  const base={...emptyCornerEntry(),initialized:true,raceEpoch:input.raceEpoch,routeEpoch:input.routeEpoch,
    mapEpoch:input.mapEpoch,mapId:input.mapId,lastPlayerRow:start};
  if(start>boundary)return base;
  const currentTurn=turnAt(data,start,input.roadSide),currentDirection=Math.sign(currentTurn);
  const hard=input.speed>=135&&Math.abs(currentTurn)>=2.25&&input.held===currentDirection&&
    input.steering*currentDirection>=input.speed/60*.85&&input.throttle&&!input.brake&&input.slideSlip===0;
  const load=input.slideLoadTicks;
  // The actual fixed-step slide load gives feedback before the slide starts.
  const gripWarning=hard&&load>=3&&load<profile.slideLoadTicks?clamp(load/profile.slideLoadTicks*.75,0,.75):0;
  const limit=Math.min(boundary,start+cornerEntryLeadRows(input.speed,data.segmentLength));
  let bend=-1,direction=0;
  for(let row=start;row<=limit;row++){
    const curve=turnAt(data,row,input.roadSide);
    if(Math.abs(curve)>=.75){bend=row;direction=Math.sign(curve);break;}
  }
  // Preserve an already-shown approach even if braking shortens the search.
  if(bend<0&&same&&previous.direction!==0&&previous.bendRow>=start&&previous.bendRow<=boundary){
    const curve=turnAt(data,previous.bendRow,input.roadSide);
    if(Math.abs(curve)>=.75){bend=previous.bendRow;direction=Math.sign(curve);}
  }
  if(bend<0)return {...base,gripWarning};
  let peak=0;
  for(let row=bend;row<=Math.min(boundary,bend+90);row++){
    const curve=turnAt(data,row,input.roadSide);
    if(Math.sign(curve)!==direction||Math.abs(curve)<.2)break;
    peak=Math.max(peak,Math.abs(curve));
  }
  const continuous=same&&previous.direction===direction&&(
    (previous.bendRow>=start&&Math.abs(previous.bendRow-bend)<=90)||
    (previous.bendRow<start&&currentDirection===direction&&Math.abs(currentTurn)>=.35));
  const bendRow=continuous?previous.bendRow:bend;
  const severity=Math.max(peak>=2.25?3:peak>=1.5?2:1,continuous?previous.severity:0);
  const targetSpeed=cornerEntryTargetSpeed(severity,profile);
  const oldAdvice=continuous?previous.advice:0;
  const advice=input.speed>targetSpeed+(oldAdvice===2?15:20)?2:
    input.speed>targetSpeed+(oldAdvice>0?2:5)?1:0;
  // A corner-entry sign expires shortly after its onset; do not nag through a
  // whole sustained bend. Its onset bookmark prevents reappearing every frame.
  const visible=input.speed>=35&&start<=bendRow+24;
  return {...base,visible,direction,severity,advice,gripWarning,bendRow,targetSpeed};
}
