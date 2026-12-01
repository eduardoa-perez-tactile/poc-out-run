import {resource,bool,u32,f32} from '@gameengine/schema';

// Fixed-step grip authority; presentation only observes the completed slide.
export const CornerSlideState=resource('CornerSlideState',{
  initialized:bool(),raceEpoch:u32(),lastStep:u32(),mapEpoch:u32(),lastImpactCount:u32(),
  loadTicks:u32(),slideTicks:u32(),latched:bool(),
  slip:f32(),grip:f32({default:1}),active:bool(),lateralDelta:f32(),
},{sim:true});
