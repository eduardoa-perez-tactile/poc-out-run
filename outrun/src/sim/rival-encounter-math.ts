import {math} from '@gameengine/runtime';

export const RIVAL_BONUS_POINTS=50000,RIVAL_NOTICE_TICKS=90;
export const RivalPhase={Waiting:0,Active:1,Won:2,Lost:3}as const;
export interface RivalValue {
  initialized:boolean;raceEpoch:number;routeEpoch:number;lastStep:number;
  originMapEpoch:number;lastStartedMapEpoch:number;phase:number;slot:number;poolEpoch:number;generation:number;
  winCount:number;lastWinStep:number;bonusStep:number;bonusPoints:number;noticeTicks:number;
  deadlineCheckpoint:number;isFinal:boolean;gap:number;cruiseSpeed:number;
}
export interface RivalLife {
  slot:number;poolEpoch:number;generation:number;gap:number;speed:number;side:number;
  active:boolean;parked:boolean;impactTicks:number;
}
export interface RivalPass {slot:number;epoch:number;generation:number;}
export interface RivalInput {
  step:number;raceEpoch:number;routeEpoch:number;mapEpoch:number;active:boolean;paused:boolean;
  eligible:boolean;checkpointCount:number;goal:boolean;isFinal:boolean;room:boolean;
  speed:number;side:number;blocked:boolean;hit:boolean;poolEpoch:number;
  lives:readonly RivalLife[];passes:readonly RivalPass[];
}
export function emptyRival():RivalValue {
  return {initialized:false,raceEpoch:0,routeEpoch:0,lastStep:0,originMapEpoch:0,lastStartedMapEpoch:0,
    phase:0,slot:0,poolEpoch:0,generation:0,winCount:0,lastWinStep:0,bonusStep:0,bonusPoints:0,
    noticeTicks:0,deadlineCheckpoint:0,isFinal:false,gap:0,cruiseSpeed:0};
}
function matches(state:Readonly<RivalValue>,life:{slot:number;generation:number;poolEpoch:number}):boolean {
  return state.slot===life.slot&&state.poolEpoch===life.poolEpoch&&state.generation===life.generation;
}
/** An opponent is a normal existing NPC. Selection never writes traffic or
 * changes its cruise speed, lane plan, collision reaction or RNG stream. */
export function selectRival(lives:readonly RivalLife[],side:number):RivalLife|null {
  let best:RivalLife|null=null;
  for(const life of lives){
    if(!life.active||life.parked||life.impactTicks>0||life.side!==side||life.speed<100||life.speed>160||life.gap<5000||life.gap>18000)continue;
    if(!best||life.speed>best.speed||(life.speed===best.speed&&life.gap<best.gap)||
      (life.speed===best.speed&&life.gap===best.gap&&life.slot<best.slot))best=life;
  }
  return best;
}
export function advanceRival(previous:Readonly<RivalValue>,input:Readonly<RivalInput>):RivalValue {
  const reset=!previous.initialized||previous.raceEpoch!==input.raceEpoch||previous.routeEpoch!==input.routeEpoch||input.step<previous.lastStep;
  let next=reset?{...emptyRival(),initialized:true,raceEpoch:input.raceEpoch,routeEpoch:input.routeEpoch}:{...previous};
  if(!reset&&next.lastStep===input.step)return next;
  next.lastStep=input.step;next.bonusStep=0;next.bonusPoints=0;
  if(input.paused)return next;
  if(!input.active)return {...next,phase:0,noticeTicks:0,gap:0};
  if(next.noticeTicks>0)next.noticeTicks--;
  if(next.phase===RivalPhase.Active){
    const life=input.lives.find(l=>matches(next,l));
    if(life)next.gap=math.fround(life.gap);
    // Native finalization can recycle a passed lifetime in this same tick.
    // Its actual accepted award therefore precedes every current-life/deadline check.
    const accepted=input.passes.some(pass=>matches(next,{...pass,poolEpoch:pass.epoch}));
    // A recoverable hit retains the original lifetime. Once the car is safely
    // behind on a later clean tick, a suppressed collision-frame pass can still win.
    const recoveredLead=life&&life.active&&!life.parked&&life.impactTicks>0&&life.gap<=-300;
    if(!input.blocked&&(accepted||(!input.hit&&recoveredLead))){
      return {...next,phase:RivalPhase.Won,winCount:next.winCount+1,lastWinStep:input.step,
        bonusStep:input.step,bonusPoints:RIVAL_BONUS_POINTS,noticeTicks:RIVAL_NOTICE_TICKS,gap:0};
    }
    if(input.goal||(!next.isFinal&&input.checkpointCount>=next.deadlineCheckpoint)||input.poolEpoch!==next.poolEpoch||!life||!life.active||life.parked){
      return {...next,phase:RivalPhase.Lost,noticeTicks:RIVAL_NOTICE_TICKS,gap:0};
    }
    return next;
  }
  if(next.noticeTicks>0)return next;
  next.phase=RivalPhase.Waiting;
  if(input.goal||!input.eligible||!input.room||input.blocked||input.speed<100||input.mapEpoch<=next.lastStartedMapEpoch)return next;
  const candidate=selectRival(input.lives,input.side);
  if(!candidate)return next;
  return {...next,phase:RivalPhase.Active,originMapEpoch:input.mapEpoch,lastStartedMapEpoch:input.mapEpoch,
    slot:candidate.slot,poolEpoch:candidate.poolEpoch,generation:candidate.generation,
    deadlineCheckpoint:input.checkpointCount+1,isFinal:input.isFinal,gap:math.fround(candidate.gap),cruiseSpeed:math.fround(candidate.speed)};
}
