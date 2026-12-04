import {resource,bool,u32} from '@gameengine/schema';

// Presentation-only view of the existing route authority. Never chooses a route.
export const RouteChoiceFeedback=resource('RouteChoiceFeedback',{
  initialized:bool(),approaching:bool(),visible:bool(),locked:bool(),
  raceEpoch:u32(),routeEpoch:u32(),mapEpoch:u32(),mapId:u32(),
  leftMapId:u32(),rightMapId:u32(),selectedSide:u32(),
},{sim:false});
