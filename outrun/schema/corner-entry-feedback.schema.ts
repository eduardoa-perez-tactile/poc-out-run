import {resource,bool,u32,i32,f32} from '@gameengine/schema';

// Advice observes the completed route only; it never controls the car.
export const CornerEntryFeedback=resource('CornerEntryFeedback',{
  initialized:bool(),visible:bool(),raceEpoch:u32(),routeEpoch:u32(),mapEpoch:u32(),mapId:u32(),
  direction:i32(),severity:u32(),advice:u32(),gripWarning:f32(),
  bendRow:u32(),lastPlayerRow:u32(),targetSpeed:f32(),
},{sim:false});
