import {resource,bool,u32,f32} from '@gameengine/schema';

// Default-inert: proof scenes without a RaceOwner never write this authority.
export const CornerExitState=resource('CornerExitState',{
  initialized:bool(),raceEpoch:u32(),mapEpoch:u32(),lastStep:u32(),completedStep:u32(),lastImpactCount:u32(),
  slideTicks:u32(),peakSlip:f32(),recovering:bool(),lockedTurn:f32(),clearTicks:u32(),
  rewardCount:u32(),lastRewardStep:u32(),quality:f32(),boostTicks:u32(),extraSpeed:f32(),noticeTicks:u32(),
},{sim:true});
