export interface RouteChoiceVisual {
  initialized:boolean;approaching:boolean;visible:boolean;locked:boolean;
  raceEpoch:number;routeEpoch:number;mapEpoch:number;mapId:number;
  leftMapId:number;rightMapId:number;selectedSide:number;
}
export interface RouteChoiceInput {
  valid:boolean;mode:number;phase:number;resumePhase:number;
  raceEpoch:number;routeEpoch:number;mapEpoch:number;mapId:number;
  playerRow:number;swapLine:number;lastLine:number;speed:number;
  leftMapId:number;rightMapId:number;roadSide:number;
  choiceLatched:boolean;chosenSide:number;nextMapId:number;
}
export function emptyRouteChoice():RouteChoiceVisual {
  return {initialized:false,approaching:false,visible:false,locked:false,
    raceEpoch:0,routeEpoch:0,mapEpoch:0,mapId:0,leftMapId:0,rightMapId:0,selectedSide:0};
}
/** Preview only genuine ORIGINAL forks. Sequential modes and the shared goal
 * destination must never promise the player a choice that SIM does not offer. */
export function hasRouteChoice(mode:number,left:number,right:number):boolean {
  return mode===0&&left>=1&&left<=16&&right>=1&&right<=16&&left!==right;
}
/** Four seconds at nominal source speed, bounded for stopped/boosted driving. */
export function routeChoiceLeadRows(speed:number):number {
  return Math.max(90,Math.min(360,Math.ceil(Math.max(0,speed)*60*4/150)));
}
export function advanceRouteChoice(previous:Readonly<RouteChoiceVisual>,input:Readonly<RouteChoiceInput>):RouteChoiceVisual {
  const racing=input.phase===1||((input.phase===8||input.phase===9)&&input.resumePhase===1);
  if(!input.valid||!racing||!hasRouteChoice(input.mode,input.leftMapId,input.rightMapId))return emptyRouteChoice();
  const same=previous.initialized&&previous.raceEpoch===input.raceEpoch&&previous.routeEpoch===input.routeEpoch&&
    previous.mapEpoch===input.mapEpoch&&previous.mapId===input.mapId;
  const selectedSide=input.choiceLatched?input.chosenSide:input.roadSide;
  if(selectedSide!==0&&selectedSide!==1)return emptyRouteChoice();
  const target=selectedSide===0?input.leftMapId:input.rightMapId;
  if(input.choiceLatched&&input.nextMapId!==target)return emptyRouteChoice();
  const near=input.playerRow>=input.swapLine-routeChoiceLeadRows(input.speed)&&input.playerRow<=input.lastLine;
  // Braking must not make an already-readable fork disappear. Pause conceals
  // the strip without discarding this map's approach bookmark.
  const approaching=input.choiceLatched||(same&&previous.approaching)||(input.phase===1&&near);
  return {initialized:true,approaching,visible:input.phase===1&&approaching&&input.playerRow<=input.lastLine,
    locked:input.choiceLatched,raceEpoch:input.raceEpoch,routeEpoch:input.routeEpoch,mapEpoch:input.mapEpoch,
    mapId:input.mapId,leftMapId:input.leftMapId,rightMapId:input.rightMapId,selectedSide};
}
