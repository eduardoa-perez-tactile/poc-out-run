import {resource,bool,u32,f32} from '@gameengine/schema';

// Observes normal traffic lifetimes; it never owns an NPC's motion or RNG.
export const RivalEncounter=resource('RivalEncounter',{
  initialized:bool(),raceEpoch:u32(),routeEpoch:u32(),lastStep:u32(),
  originMapEpoch:u32(),lastStartedMapEpoch:u32(),phase:u32(),slot:u32(),poolEpoch:u32(),generation:u32(),
  winCount:u32(),lastWinStep:u32(),bonusStep:u32(),bonusPoints:u32(),noticeTicks:u32(),
  deadlineCheckpoint:u32(),isFinal:bool(),gap:f32(),cruiseSpeed:f32(),
},{sim:true});
