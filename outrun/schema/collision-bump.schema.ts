import {resource,bool,u32,f32} from '@gameengine/schema';

// A controllable, swept lateral impulse and short grace for this exact old life.
export const CollisionBumpState=resource('CollisionBumpState',{
  initialized:bool(),raceEpoch:u32(),mapEpoch:u32(),lastStep:u32(),impactCount:u32(),
  ticks:u32(),delta:f32(),direction:f32(),strength:f32(),graceTicks:u32(),heavy:bool(),contactAxis:u32(),
  contactKind:u32(),contactMapId:u32(),contactId:u32(),contactEpoch:u32(),contactGeneration:u32(),
},{sim:true});
