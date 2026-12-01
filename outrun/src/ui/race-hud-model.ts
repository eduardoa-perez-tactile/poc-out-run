import type {RaceStateValue,DrivingStateValue} from '../schema.gen.ts';
import {routeTreeArt} from '../content/race-hud-art.ts';

export interface RaceHudModel {
  time:string;score:string;lap:string;speed:string;gear:string;stage:string;
  notice:string;bonus:string;showNotice:boolean;showBonus:boolean;urgent:boolean;
  routeTree:string;checkpointLap:string;showCheckpoint:boolean;
  comboLabel?:string;comboFill?:number;showCombo?:boolean;
  nearMissLabel?:string;showNearMiss?:boolean;nearLeft?:boolean;nearRight?:boolean;
  slipstreamLabel?:string;showDraft?:boolean;showBoost?:boolean;
}
export interface SlipstreamHudState {
  initialized:boolean;raceEpoch:number;chargeTicks:number;armedTicks:number;boostTicks:number;extraSpeed:number;
}
/** Read the fixed-step boost only; the display never changes speed or charges it. */
export function slipstreamHudModel(race:Pick<RaceStateValue,'initialized'|'raceEpoch'|'phase'|'resumePhase'>,slipstream?:Readonly<SlipstreamHudState>){
  const phase=race.phase===8?race.resumePhase:race.phase;
  const active=race.initialized&&phase===1&&slipstream?.initialized===true&&slipstream.raceEpoch===race.raceEpoch;
  const showBoost=active&&slipstream.boostTicks>0;
  const showDraft=active&&!showBoost&&(slipstream.chargeTicks>0||slipstream.armedTicks>0);
  const charge=active?Math.min(100,Math.ceil(slipstream.chargeTicks/30*100)):0;
  return {showDraft,showBoost,slipstreamLabel:showBoost?`BOOST! · ${(slipstream.boostTicks/60).toFixed(1)} S`:
    active&&slipstream.armedTicks>0?'DRAFT READY · PULL OUT':`DRAFT ${charge}%`,
    extraSpeed:showBoost?Math.max(0,Math.min(20,slipstream.extraSpeed)):0};
}
export interface NearMissHudState {
  initialized:boolean;raceEpoch:number;chain:number;multiplier:number;idleTicks:number;holdTicks:number;
  totalEvents:number;lastSide:number;lastPoints:number;
}
/** Fixed-step combo time freezes with the race; presentation never grants points. */
export function nearMissHudModel(race:Pick<RaceStateValue,'initialized'|'raceEpoch'|'phase'|'resumePhase'>,combo?:Readonly<NearMissHudState>){
  const phase=race.phase===8?race.resumePhase:race.phase;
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
/** Presentation memory: the source tree changes at the checkpoint, not at biome entry. */
export function createRouteHudFeedback(){
  let epoch=-1,checkpoints=0,tree=1,checkpointMap=0;
  return (race:Readonly<Pick<RaceStateValue,'raceEpoch'|'consumedCheckpoints'|'mapId'|'phase'|'stageTicks'|'lastStageTicks'>>)=>{
    if(race.raceEpoch!==epoch){
      epoch=race.raceEpoch;checkpoints=0;tree=1;checkpointMap=0;
    }
    if(race.consumedCheckpoints!==checkpoints){
      checkpoints=race.consumedCheckpoints;
      if(checkpoints>0){
        tree=Math.min(15,Math.max(1,race.mapId));checkpointMap=race.mapId;
      }
    }
    // Source Game.cpp increments its blink counter through 20 inclusive (21 ticks).
    const racing=race.phase===1;
    const showCheckpoint=racing&&checkpoints>0&&race.mapId===checkpointMap&&
      race.stageTicks<315&&Math.floor(race.stageTicks/21)%2===0;
    return {routeTree:routeTreeArt(tree),checkpointLap:formatRaceTime(race.lastStageTicks)
      .replace(':'," '").replace('.'," ''"),showCheckpoint};
  };
}
/** Source Globals.h HUD_SPEED_FACTOR1.65f; UI never feeds displayed values back. */
export function raceHudModel(race:Readonly<RaceStateValue>,driving:Readonly<DrivingStateValue>,mode=0,feedback?:ReturnType<ReturnType<typeof createRouteHudFeedback>>,combo?:Readonly<NearMissHudState>,slipstream?:Readonly<SlipstreamHudState>):RaceHudModel{
  const draft=slipstreamHudModel(race,slipstream);
  const finishing=race.phase>=2&&race.phase<=5;
  const notice=race.phase===0?(race.countdownTicks>180?'READY':String(Math.max(1,Math.ceil(race.countdownTicks/60)))):
    race.phase===1&&race.phaseTicks<45?'GO!':finishing?'GOAL!':race.phase===8?'PAUSED':'';
  return {...nearMissHudModel(race,combo),...draft,...(feedback??{routeTree:routeTreeArt(1),checkpointLap:'',showCheckpoint:false}),time:String(Math.ceil(race.remainingTicks/60)),score:formatRaceScore(race.score),lap:formatRaceTime(race.stageTicks),
    speed:String(Math.trunc(Math.fround(Math.fround(driving.legacySpeed+draft.extraSpeed)*Math.fround(1.65)))),
    gear:`${driving.manual?'MANUAL':'AUTO'} · ${driving.gear===0?'LOW':'HIGH'}`,
    stage:race.mapId===16?'GOAL':`STAGE ${Math.min(mode!==0?15:5,race.stage+1)}/${mode!==0?15:5}`,notice,
    bonus:`TIME BONUS ${Math.floor(race.bonusDeciseconds/10)}.${race.bonusDeciseconds%10} S`,
    showNotice:notice.length>0,showBonus:finishing,urgent:race.remainingTicks<=10*60&&race.phase===1};
}
export function raceResultsModel(race:Readonly<RaceStateValue>,mode=0):RaceResultsModel{
  return {title:race.outcome===1?'FINISH!':race.outcome===3?'GAME OVER':'TIME UP',score:formatRaceScore(race.score),
    summary:race.outcome===1?`TIME BONUS ${race.finishRemainingSeconds} S`:`STAGE ${Math.min(mode!==0?15:5,race.stage+1)} · TRY AGAIN`};
}
