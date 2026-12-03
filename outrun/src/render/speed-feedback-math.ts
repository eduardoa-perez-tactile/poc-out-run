import type {MeshArrays} from '@gameengine/runtime';
import {advanceCameraFeedback,emptyCameraFeedback,type CameraFeedbackVisual,type CameraFeedbackInput} from './camera-feedback-math.ts';

export interface SpeedFeedbackVisual {enabled:boolean;epoch:number;zoom:number;speed:number;boost:number;clock:number;streaks:number;aspect:number;camera?:CameraFeedbackVisual;}
export interface SpeedFeedbackInput {enabled:boolean;epoch:number;speed:number;boosting:boolean;braking:boolean;frozen:boolean;racing:boolean;seconds:number;aspect:number;reducedMotion?:boolean;camera?:CameraFeedbackInput;}
export const SPEED_ZOOM_CLOSE=1.055,SPEED_ZOOM_FAST=1.02;
const clamp=(n:number,min:number,max:number)=>Math.max(min,Math.min(max,n));
export function emptySpeedFeedback():SpeedFeedbackVisual{return {enabled:false,epoch:0,zoom:1,speed:0,boost:0,clock:0,streaks:0,aspect:16/9,camera:emptyCameraFeedback()};}
/** Optical response only: no camera/WorldView or authoritative race writes. */
export function advanceSpeedFeedback(previous:Readonly<SpeedFeedbackVisual>,input:Readonly<SpeedFeedbackInput>):SpeedFeedbackVisual {
  if(!input.enabled)return emptySpeedFeedback();
  const state=previous.enabled&&previous.epoch===input.epoch?{...previous}:{...emptySpeedFeedback(),enabled:true,epoch:input.epoch,zoom:SPEED_ZOOM_CLOSE};
  state.aspect=Math.max(.5,input.aspect);
  state.camera=advanceCameraFeedback(state.camera??emptyCameraFeedback(),input.camera??{
    mapEpoch:0,curve:0,slip:0,impactCount:0,impactDirection:0,impactStrength:0,impactAxis:0},
    input.seconds,input.speed,input.racing,input.frozen,input.reducedMotion===true,state.aspect);
  if(input.reducedMotion){state.zoom=1;state.streaks=0;state.boost=0;return state;}
  if(input.frozen){state.streaks=0;return state;}
  const dt=clamp(input.seconds,0,.25),speed=clamp((input.speed-35)/165,0,1);
  const intensity=speed*speed*(3-2*speed);
  const ease=(rate:number)=>1-Math.exp(-rate*dt);
  state.speed+=(input.racing?intensity-state.speed:-state.speed)*ease(input.braking?9:5);
  state.boost+=((input.racing&&input.boosting&&!input.braking?1:0)-state.boost)*ease(input.boosting&&!input.braking?16:9);
  const target=input.racing?SPEED_ZOOM_CLOSE-(SPEED_ZOOM_CLOSE-SPEED_ZOOM_FAST)*state.speed-.02*state.boost:1;
  state.zoom=clamp(state.zoom+(target-state.zoom)*ease(input.braking?10:7),1,SPEED_ZOOM_CLOSE);
  state.clock+=dt*(1.1+state.speed*.6);
  state.streaks=input.racing&&input.boosting&&!input.braking?state.boost:0;
  return state;
}
/** All projected world layers share one bottom-centred optical transform. This
 * keeps the car/tyre feet in view and full-bleed geometry covered at every zoom. */
export function applySpeedProjection(mesh:MeshArrays,zoom:number,visual?:Readonly<SpeedFeedbackVisual>):MeshArrays {
  const x=visual?.camera?.x??0,y=visual?.camera?.y??0;
  // Add only the coverage needed by this offset. The extra scale is centred
  // vertically while the existing speed zoom stays bottom-anchored. At boost
  // zoom1, viewport edges remain covered in either kick direction.
  const margin=Math.max(Math.abs(x)/Math.max(.5,visual?.aspect??16/9),Math.abs(y));
  const scale=zoom+margin;
  if(scale===1&&x===0&&y===0)return mesh;
  for(let i=0;i<mesh.positions.length;i+=3){mesh.positions[i]=mesh.positions[i]!*scale+x;mesh.positions[i+1]=-1+(mesh.positions[i+1]!+1)*scale+y-margin;}
  return mesh;
}
