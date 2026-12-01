import {resource,bool,u32,f32} from '@gameengine/schema';

// Presentation-only target and projected bounds; warnings never change driving.
export const CollisionWarningState=resource('CollisionWarningState',{
  active:bool(),level:u32(),slot:u32(),generation:u32(),seconds:f32(),
  left:f32(),right:f32(),bottom:f32(),top:f32(),raceEpoch:u32(),mapEpoch:u32(),
},{sim:false});
