import {resource,bool,u32,f32,array} from '@gameengine/schema';

// Fixed-step drafting and one-use-per-traffic-lifetime boost authority.
export const SlipstreamState=resource('SlipstreamState',{
  initialized:bool(),raceEpoch:u32(),lastStep:u32(),mapEpoch:u32(),
  chargeTicks:u32(),armedTicks:u32(),boostTicks:u32(),extraSpeed:f32(),
  boostCount:u32(),lastBoostStep:u32(),cooldownTicks:u32(),lastImpactCount:u32(),
  targetSlot:u32(),targetGeneration:u32(),targetPoolEpoch:u32(),
  usedGenerations:array(u32(),32),usedPoolEpoch:u32(),usedMapEpoch:u32(),
},{sim:true});
