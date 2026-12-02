import {resource,bool,u32} from '@gameengine/schema';

// Read-only route checkpoint producer bridge for the HUD; no gameplay authority.
export const CheckpointFeedback=resource('CheckpointFeedback',{
  initialized:bool(),routeEpoch:u32(),mapId:u32(),checkpointCount:u32(),checkpointStep:u32(),bonusSeconds:u32(),
},{sim:false});
