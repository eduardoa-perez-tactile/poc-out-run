import {resource,bool,u32,i32} from '@gameengine/schema';

// Current-tick old-life pass evidence. Only the traffic transaction writes it.
export const NearMissFeed=resource('NearMissFeed',{
  raceEpoch:u32(),step:u32(),count:u32(),side:i32(),
},{sim:true});
export const NearMissCombo=resource('NearMissCombo',{
  initialized:bool(),raceEpoch:u32(),lastStep:u32(),chain:u32(),multiplier:u32({default:1}),
  idleTicks:u32(),holdTicks:u32(),lastImpactCount:u32(),totalEvents:u32(),lastEventStep:u32(),
  lastSide:i32(),lastPoints:u32(),bonusStep:u32(),bonusPoints:u32(),totalBonus:u32(),
},{sim:true});
