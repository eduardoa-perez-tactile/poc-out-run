/** Optical world movement only. Values are in the projected mesh's Y-up space;
 * neither the real Camera/WorldView nor authoritative route state is changed. */
export interface CameraFeedbackVisual {
  initialized:boolean;mapEpoch:number;impactCount:number;corner:number;sway:number;
  impactAge:number;impactX:number;impactY:number;x:number;y:number;
}
export interface CameraFeedbackInput {
  mapEpoch:number;curve:number;slip:number;impactCount:number;impactDirection:number;impactStrength:number;impactAxis:number;impactElapsed?:number;
}
export const CAMERA_IMPACT_SECONDS=.24;
const clamp=(n:number,min:number,max:number)=>Math.max(min,Math.min(max,n));
export function emptyCameraFeedback():CameraFeedbackVisual {
  return {initialized:false,mapEpoch:0,impactCount:0,corner:0,sway:0,impactAge:CAMERA_IMPACT_SECONDS,impactX:0,impactY:0,x:0,y:0};
}
export function advanceCameraFeedback(previous:Readonly<CameraFeedbackVisual>,input:Readonly<CameraFeedbackInput>,
  seconds:number,speed:number,racing:boolean,frozen:boolean,reducedMotion:boolean,aspect:number):CameraFeedbackVisual {
  const reset=!previous.initialized||previous.mapEpoch!==input.mapEpoch||input.impactCount<previous.impactCount;
  const state=reset?{...emptyCameraFeedback(),initialized:true,mapEpoch:input.mapEpoch,impactCount:input.impactCount}:{...previous};
  // Preference changes take effect even while paused. Bookmark contacts so
  // re-enabling motion never plays an old hit which happened while disabled.
  if(reducedMotion)return {...emptyCameraFeedback(),initialized:true,mapEpoch:input.mapEpoch,impactCount:input.impactCount};
  if(frozen)return state;
  const elapsed=Math.max(0,seconds),dt=Math.min(elapsed,.25),moving=clamp(speed/160,0,1);
  const ease=(rate:number)=>1-Math.exp(-rate*dt);
  // A positive source curve projects the road to the right: move the world left
  // to look into that bend. Keep anticipation subtle beside the source road projection.
  const cornerTarget=racing?-clamp(input.curve/3,-1,1)*moving*.005:0;
  const swayTarget=racing?-clamp(input.slip,-1,1)*moving*.002:0;
  state.corner+=(cornerTarget-state.corner)*ease(2.5);
  state.sway+=(swayTarget-state.sway)*ease(3.5);
  const hit=!reset&&racing&&input.impactCount>state.impactCount;
  state.impactCount=input.impactCount;
  if(hit){
    const strength=clamp(input.impactStrength,0,1),direction=input.impactDirection<0?-1:1;
    state.impactAge=clamp(input.impactElapsed??0,0,CAMERA_IMPACT_SECONDS);
    // One directed recoil with a small springback, no random ongoing shake.
    state.impactX=input.impactAxis===1?0:direction*.014*strength;
    state.impactY=input.impactAxis===1?-direction*.012*strength:-.004*strength;
  }else state.impactAge=Math.min(CAMERA_IMPACT_SECONDS,state.impactAge+elapsed);
  if(!racing){state.impactAge=CAMERA_IMPACT_SECONDS;state.impactX=state.impactY=0;}
  const t=state.impactAge/CAMERA_IMPACT_SECONDS;
  const recoil=t>=1?0:Math.cos(t*Math.PI*1.35)*(1-t)*(1-t);
  state.x=clamp((state.corner+state.sway+state.impactX*recoil)*aspect,-.038*aspect,.038*aspect);
  state.y=clamp(state.impactY*recoil,-.012,.012);
  return state;
}
