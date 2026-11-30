import type {CrashDriverValue} from '../schema.gen.ts';
import {CRASH_REACTION_TICKS} from '../sim/crash-recovery-math.ts';

export interface CrashVehicleSample {pose:number;sample:number;hidden:boolean}
/** Original body frames follow the shortened fixed-step recovery, never a visual clock. */
export function crashVehicleSample(crash:Readonly<Pick<CrashDriverValue,'phase'|'variant'|'advances'|'reactionTick'>>):CrashVehicleSample|null{
  const {phase,variant,advances,reactionTick}=crash;
  if(!Number.isInteger(phase)||phase<0||phase>3||!Number.isInteger(variant)||variant<0||variant>1||
    !Number.isInteger(advances)||advances<0||advances>32||!Number.isInteger(reactionTick)||reactionTick<0||reactionTick>CRASH_REACTION_TICKS)
    throw new Error('Invalid crash presentation state');
  if(phase===0)return null;
  if(phase===1){
    if(advances===32||reactionTick!==0)throw new Error('Invalid live spin counters');
    return {pose:variant===0?18:20,sample:advances%8,hidden:false};
  }
  if(phase===2){
    if(reactionTick===CRASH_REACTION_TICKS)throw new Error('Reaction completion must enter recenter');
    return {pose:variant===0?19:21,sample:Math.min(4,Math.floor(reactionTick*5/CRASH_REACTION_TICKS)),hidden:false};
  }
  if(reactionTick!==CRASH_REACTION_TICKS)throw new Error('Hidden recenter requires completed reaction');
  return {pose:variant===0?19:21,sample:4,hidden:true};
}
