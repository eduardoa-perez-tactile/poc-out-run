import {resource,bool,u32,f32} from '@gameengine/schema';

// Recorded digital brake pressure and one short, non-stacking turn-in episode.
export const TrailBrakeState=resource('TrailBrakeState',{
  initialized:bool(),raceEpoch:u32(),mapEpoch:u32(),lastStep:u32(),lastImpactCount:u32(),
  held:bool(),heldTicks:u32(),turnTicks:u32(),rearmTicks:u32(),
  pressure:f32(),turnIn:f32(),deceleration:f32(),
},{sim:true});
