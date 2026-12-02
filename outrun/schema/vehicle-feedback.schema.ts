import {resource,bool,u32,f32} from '@gameengine/schema';

// Read-only driving feedback. This resource is deliberately excluded from SIM hashes.
export const VehicleFeedback=resource('VehicleFeedback',{
  enabled:bool(),initialized:bool(),lastStep:u32(),routeEpoch:u32(),acceptedCount:u32(),speed:f32(),
  lean:f32(),lift:f32(),kick:f32(),impactTime:f32(),impactDir:f32(),impactAxis:u32(),
  leftAge:f32({default:1}),rightAge:f32({default:1}),leftType:u32(),rightType:u32(),
  leftClock:f32(),rightClock:f32(),
  surfaceDepth:f32(),surfaceRoughness:f32(),surfaceLift:f32(),surfaceLean:f32(),settleTime:f32(),leftSurface:u32(),rightSurface:u32(),
},{sim:false});
