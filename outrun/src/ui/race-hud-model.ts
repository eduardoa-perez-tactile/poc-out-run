import type {RaceStateValue,DrivingStateValue} from '../schema.gen.ts';
import {routeTreeArt} from '../content/race-hud-art.ts';
import {RIVAL_BONUS_POINTS} from '../sim/rival-encounter-math.ts';

export interface RaceHudModel {
  time:string;score:string;lap:string;speed:string;gear:string;stage:string;
  showCornerEntry?:boolean;cornerEntryLabel?:string;cornerEntryLeft?:boolean;cornerEntryRight?:boolean;
  showRival?:boolean;rivalLabel?:string;rivalGoal?:string;
  notice:string;bonus:string;showNotice:boolean;showBonus:boolean;urgent:boolean;
  routeTree:string;checkpointLap:string;showCheckpoint:boolean;
  checkpointBonus?:string;showCheckpointBonus?:boolean;timeReward?:boolean;
  comboLabel?:string;comboFill?:number;showCombo?:boolean;
  nearMissLabel?:string;showNearMiss?:boolean;nearLeft?:boolean;nearRight?:boolean;
  slipstreamLabel?:string;showDraft?:boolean;showBoost?:boolean;
  showRouteChoice?:boolean;routeChoiceTitle?:string;routeChoiceLeftArt?:string;routeChoiceRightArt?:string;
  routeChoiceLeftLabel?:string;routeChoiceRightLabel?:string;routeChoiceLeftSelected?:boolean;routeChoiceRightSelected?:boolean;
}
export interface CornerEntryHudState {
  initialized:boolean;visible:boolean;raceEpoch:number;routeEpoch:number;mapEpoch:number;mapId:number;
  direction:number;severity:number;advice:number;
}
/** An advisory sign only: the route observer owns its direction and speed cue. */
export function cornerEntryHudModel(race:Pick<RaceStateValue,'initialized'|'raceEpoch'|'routeEpoch'|'mapId'|'phase'>,entry?:Readonly<CornerEntryHudState>){
  const valid=race.initialized&&race.phase===1&&entry?.initialized===true&&entry.visible&&
    entry.raceEpoch===race.raceEpoch&&entry.routeEpoch===race.routeEpoch&&entry.mapId===race.mapId&&
    (entry.direction===-1||entry.direction===1)&&entry.severity>=1&&entry.severity<=3;
  const turn=entry?.direction===-1?'LEFT':'RIGHT';
  const severity=entry?.severity===3?'SHARP':entry?.severity===2?'MEDIUM':'EASY';
  const advice=entry?.advice===2?' · BRAKE':entry?.advice===1?' · LIFT':'';
  return {showCornerEntry:valid===true,cornerEntryLabel:`${severity} ${turn}${advice}`,
    cornerEntryLeft:valid===true&&entry!.direction===-1,cornerEntryRight:valid===true&&entry!.direction===1};
}
export interface RivalHudState {
  initialized:boolean;raceEpoch:number;routeEpoch:number;phase:number;gap:number;cruiseSpeed:number;noticeTicks:number;isFinal:boolean;
}
/** Fixed race authority supplies the outcome; display headway uses the marked
 * car's normal source units per tick, without inventing world-distance units. */
export function rivalHudModel(race:Pick<RaceStateValue,'initialized'|'raceEpoch'|'routeEpoch'|'phase'>,rival?:Readonly<RivalHudState>){
  const valid=race.initialized&&race.phase===1&&rival?.initialized===true&&rival.raceEpoch===race.raceEpoch&&rival.routeEpoch===race.routeEpoch;
  const active=valid&&rival.phase===1,won=valid&&rival.phase===2&&rival.noticeTicks>0,lost=valid&&rival.phase===3&&rival.noticeTicks>0;
  const seconds=active?Math.max(0,rival.gap)/Math.max(60,rival.cruiseSpeed*60):0;
  return {showRival:active||won||lost,
    rivalLabel:won?`RIVAL BEATEN +${formatRaceScore(RIVAL_BONUS_POINTS)}`:lost?'RIVAL GOT AWAY':
      active&&rival.gap<=0?'RIVAL · SIDE BY SIDE':`RIVAL · ${seconds.toFixed(1)} S AHEAD`,
    rivalGoal:won?'NICE OVERTAKE!':lost?(rival?.isFinal?'TRY AGAIN NEXT RACE':'TRY THE NEXT STAGE'):rival?.isFinal?'PASS BEFORE FINISH':'PASS BEFORE CHECKPOINT'};
}
export interface RouteChoiceHudState {
  initialized:boolean;visible:boolean;locked:boolean;raceEpoch:number;routeEpoch:number;mapEpoch:number;mapId:number;
  leftMapId:number;rightMapId:number;selectedSide:number;
}
/** The two original route-tree sprites describe the actual graph destinations.
 * Selection is already resolved by the route bridge; UI never predicts steering. */
export function routeChoiceHudModel(race:Pick<RaceStateValue,'initialized'|'raceEpoch'|'routeEpoch'|'mapId'|'phase'>,
  mode:number,choice?:Readonly<RouteChoiceHudState>){
  const valid=mode===0&&race.initialized&&race.phase===1&&choice?.initialized===true&&choice.visible&&
    choice.raceEpoch===race.raceEpoch&&choice.routeEpoch===race.routeEpoch&&choice.mapId===race.mapId&&
    Number.isInteger(choice.leftMapId)&&Number.isInteger(choice.rightMapId)&&choice.leftMapId>=1&&choice.leftMapId<=15&&
    choice.rightMapId>=1&&choice.rightMapId<=15&&choice.leftMapId!==choice.rightMapId&&
    (choice.selectedSide===0||choice.selectedSide===1);
  return {showRouteChoice:valid===true,routeChoiceTitle:choice?.locked?'ROUTE LOCKED':'CHOOSE ROUTE',
    routeChoiceLeftArt:routeTreeArt(valid?choice!.leftMapId:1),routeChoiceRightArt:routeTreeArt(valid?choice!.rightMapId:1),
    routeChoiceLeftLabel:`ROUTE ${valid?choice!.leftMapId:1}`,
    routeChoiceRightLabel:`ROUTE ${valid?choice!.rightMapId:1}`,
    routeChoiceLeftSelected:valid===true&&choice!.selectedSide===0,routeChoiceRightSelected:valid===true&&choice!.selectedSide===1};
}
export interface SlipstreamHudState {
  initialized:boolean;raceEpoch:number;chargeTicks:number;armedTicks:number;boostTicks:number;extraSpeed:number;
}
/** Read the fixed-step boost only; the display never changes speed or charges it. */
export function slipstreamHudModel(race:Pick<RaceStateValue,'initialized'|'raceEpoch'|'phase'|'resumePhase'>,slipstream?:Readonly<SlipstreamHudState>){
  const phase=(race.phase===8||race.phase===9)?race.resumePhase:race.phase;
  const active=race.initialized&&phase===1&&slipstream?.initialized===true&&slipstream.raceEpoch===race.raceEpoch;
  const showBoost=active&&slipstream.boostTicks>0;
  const showDraft=active&&!showBoost&&(slipstream.chargeTicks>0||slipstream.armedTicks>0);
  const charge=active?Math.min(100,Math.ceil(slipstream.chargeTicks/30*100)):0;
  return {showDraft,showBoost,slipstreamLabel:showBoost?`BOOST! · ${(slipstream.boostTicks/60).toFixed(1)} S`:
    active&&slipstream.armedTicks>0?'DRAFT READY · PULL OUT':`DRAFT ${charge}%`,
    extraSpeed:showBoost?Math.max(0,Math.min(20,slipstream.extraSpeed)):0};
}
export interface CornerExitHudState {
  initialized:boolean;raceEpoch:number;quality:number;boostTicks:number;extraSpeed:number;noticeTicks:number;
}
/** Reuse the original compact bonus strip: no moving overlay over the road. */
export function cornerExitHudModel(race:Pick<RaceStateValue,'initialized'|'raceEpoch'|'phase'|'resumePhase'>,exit?:Readonly<CornerExitHudState>){
  const phase=(race.phase===8||race.phase===9)?race.resumePhase:race.phase;
  const active=race.initialized&&phase===1&&exit?.initialized===true&&exit.raceEpoch===race.raceEpoch;
  const extraSpeed=active&&exit.boostTicks>0?Math.max(0,Math.min(12,exit.extraSpeed)):0;
  const quality=active?Math.max(0,Math.min(1,exit.quality)):0;
  return {showExit:active&&race.phase===1&&exit.noticeTicks>0,
    exitLabel:`${quality>=.75?'GREAT':'CLEAN'} EXIT · +${Math.round((8+quality*4)*1.65)} KM/H`,extraSpeed};
}
export interface NearMissHudState {
  initialized:boolean;raceEpoch:number;chain:number;multiplier:number;idleTicks:number;holdTicks:number;
  totalEvents:number;lastSide:number;lastPoints:number;
}
/** Fixed-step combo time freezes with the race; presentation never grants points. */
export function nearMissHudModel(race:Pick<RaceStateValue,'initialized'|'raceEpoch'|'phase'|'resumePhase'>,combo?:Readonly<NearMissHudState>){
  const phase=(race.phase===8||race.phase===9)?race.resumePhase:race.phase;
  const active=race.initialized&&phase===1&&combo?.initialized===true&&combo.raceEpoch===race.raceEpoch;
  const showCombo=active&&combo.chain>0;
  const showNearMiss=active&&combo.totalEvents>0&&combo.idleTicks<30;
  const comboFill=showCombo?Math.max(0,Math.min(1,1-combo.idleTicks/Math.max(1,combo.holdTicks))):0;
  return {comboLabel:`COMBO x${active?combo.multiplier:1} · ${Math.ceil(comboFill*100)}%`,comboFill,
    showCombo,nearMissLabel:`NEAR MISS +${formatRaceScore(active?combo.lastPoints:0)}`,showNearMiss,
    nearLeft:showNearMiss&&combo.lastSide<0,nearRight:showNearMiss&&combo.lastSide>0};
}
export interface RaceResultsModel {title:string;score:string;summary:string;}
export function formatRaceScore(score:number):string{return String(Math.trunc(score)).replace(/\B(?=(\d{3})+(?!\d))/g,',');}
export function formatRaceTime(ticks:number):string{
  const hundredths=Math.floor(Math.max(0,ticks)*100/60);
  return `${String(Math.floor(hundredths/6000)).padStart(2,'0')}:${String(Math.floor(hundredths/100)%60).padStart(2,'0')}.${String(hundredths%100).padStart(2,'0')}`;
}
export interface CheckpointHudSource {
  initialized:boolean;routeEpoch:number;mapId:number;checkpointCount:number;checkpointStep:number;bonusSeconds:number;
}
type RouteHudRace=Pick<RaceStateValue,'raceEpoch'|'consumedCheckpoints'|'mapId'|'phase'|'stageTicks'|'lastStageTicks'>
  &Partial<Pick<RaceStateValue,'routeEpoch'|'resumePhase'|'remainingTicks'|'processedStep'>>;
export const CHECKPOINT_TALLY_TICKS=48,CHECKPOINT_SETTLE_TICKS=18;
/** Presentation memory: checkpoint art and the timer tally observe the durable
 * producer. The actual race receives its entire bonus immediately, as before.
 * stageTicks is active race time since the checkpoint: pauses freeze it and a
 * skipped render lands at the correct point without replaying the animation. */
export function createRouteHudFeedback(){
  let epoch=-1,checkpoints=0,tree=1,checkpointMap=0,bonus=0,producerStep=0;
  return (race:Readonly<RouteHudRace>,source?:Readonly<CheckpointHudSource>)=>{
    if(race.raceEpoch!==epoch||race.consumedCheckpoints<checkpoints){
      epoch=race.raceEpoch;checkpoints=race.consumedCheckpoints;
      tree=checkpoints>0?Math.min(15,Math.max(1,race.mapId)):1;
      checkpointMap=0;bonus=0;producerStep=0;
    }
    const valid=source?.initialized===true&&source.routeEpoch===race.routeEpoch&&source.mapId===race.mapId&&
      source.checkpointCount===race.consumedCheckpoints&&source.checkpointStep>0&&source.checkpointStep<=(race.processedStep??0);
    if(race.consumedCheckpoints>checkpoints){
      checkpoints=race.consumedCheckpoints;
      tree=Math.min(15,Math.max(1,race.mapId));checkpointMap=race.mapId;bonus=0;producerStep=0;
    }
    // Recover a producer that arrives one presentation observation later, while
    // first-observation/hot-reload baselines remain silent (checkpointMap===0).
    if(checkpointMap===race.mapId&&valid&&producerStep===0){
      producerStep=source.checkpointStep;bonus=Math.max(0,Math.trunc(source.bonusSeconds));
    }
    const racing=race.phase===1,paused=(race.phase===8||race.phase===9)&&race.resumePhase===1;
    const checkpoint=(racing||paused)&&checkpoints>0&&race.mapId===checkpointMap;
    const age=Math.max(0,race.stageTicks),tally=checkpoint&&bonus>0&&age<CHECKPOINT_TALLY_TICKS;
    const timeReward=racing&&checkpoint&&bonus>0&&age<CHECKPOINT_TALLY_TICKS+CHECKPOINT_SETTLE_TICKS;
    // Source Game.cpp increments its blink counter through20 inclusive (21ticks).
    // Hold the original checkpoint artwork steady during the brief bonus payoff.
    const showCheckpoint=racing&&checkpoint&&age<315&&(timeReward||Math.floor(age/21)%2===0);
    const pending=tally?Math.ceil(bonus*60*(1-age/CHECKPOINT_TALLY_TICKS)):0;
    const displayTime=tally&&race.remainingTicks!==undefined
      ?String(Math.ceil(Math.max(0,race.remainingTicks-pending)/60)):undefined;
    return {routeTree:routeTreeArt(tree),checkpointLap:formatRaceTime(race.lastStageTicks)
      .replace(':'," '").replace('.'," ''"),showCheckpoint,
      checkpointBonus:bonus>0?`+${bonus} SEC`:'',showCheckpointBonus:showCheckpoint&&bonus>0,timeReward,displayTime};
  };
}
/** Source Globals.h HUD_SPEED_FACTOR1.65f; UI never feeds displayed values back. */
export function raceHudModel(race:Readonly<RaceStateValue>,driving:Readonly<DrivingStateValue>,mode=0,feedback?:ReturnType<ReturnType<typeof createRouteHudFeedback>>,combo?:Readonly<NearMissHudState>,slipstream?:Readonly<SlipstreamHudState>,exit?:Readonly<CornerExitHudState>,choice?:Readonly<RouteChoiceHudState>,rival?:Readonly<RivalHudState>,entry?:Readonly<CornerEntryHudState>):RaceHudModel{
  const draft=slipstreamHudModel(race,slipstream),corner=cornerExitHudModel(race,exit);
  const extraSpeed=Math.min(20,Math.max(draft.extraSpeed,corner.extraSpeed));
  const finishing=race.phase>=2&&race.phase<=5;
  const notice=race.phase===9?String(Math.max(1,Math.ceil(race.countdownTicks/60))):race.phase===0?(race.countdownTicks>180?'READY':String(Math.max(1,Math.ceil(race.countdownTicks/60)))):
    race.phase===1&&race.phaseTicks<45?'GO!':finishing?'GOAL!':race.phase===8?'PAUSED':'';
  const showExit=corner.showExit&&notice.length===0&&!feedback?.showCheckpoint&&!feedback?.timeReward;
  const routeChoice=routeChoiceHudModel(race,mode,choice);
  const opponent=rivalHudModel(race,rival);
  const approach=cornerEntryHudModel(race,entry);
  // Driving status now lives on the actual cars. Only a short rival outcome
  // remains in the HUD; direction/brake guidance and boost use car signals.
  draft.showDraft=false;draft.showBoost=false;
  opponent.showRival=opponent.showRival&&rival?.phase!==1&&notice.length===0&&!feedback?.showCheckpoint&&!feedback?.timeReward;
  routeChoice.showRouteChoice=routeChoice.showRouteChoice&&notice.length===0&&!feedback?.showCheckpoint&&!feedback?.timeReward;
  approach.showCornerEntry=false;
  return {...nearMissHudModel(race,combo),...draft,...routeChoice,...opponent,...approach,...(feedback??{routeTree:routeTreeArt(1),checkpointLap:'',showCheckpoint:false}),time:feedback?.displayTime??String(Math.ceil(race.remainingTicks/60)),score:formatRaceScore(race.score),lap:formatRaceTime(race.stageTicks),
    speed:String(Math.trunc(Math.fround(Math.fround(driving.legacySpeed+extraSpeed)*Math.fround(1.65)))),
    gear:`${driving.manual?'MANUAL':'AUTO'} · ${driving.gear===0?'LOW':'HIGH'}`,
    stage:race.mapId===16?'GOAL':`STAGE ${Math.min(mode!==0?15:5,race.stage+1)}/${mode!==0?15:5}`,notice,
    bonus:showExit?corner.exitLabel:`TIME BONUS ${Math.floor(race.bonusDeciseconds/10)}.${race.bonusDeciseconds%10} S`,
    showNotice:notice.length>0,showBonus:finishing,urgent:race.remainingTicks<=10*60&&race.phase===1};
}
export function raceResultsModel(race:Readonly<RaceStateValue>,mode=0):RaceResultsModel{
  return {title:race.outcome===1?'FINISH!':race.outcome===3?'GAME OVER':'TIME UP',score:formatRaceScore(race.score),
    summary:race.outcome===1?`TIME BONUS ${race.finishRemainingSeconds} S`:`STAGE ${Math.min(mode!==0?15:5,race.stage+1)} · TRY AGAIN`};
}
