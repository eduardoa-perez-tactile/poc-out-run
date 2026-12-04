import {worldTest,expect} from '@gameengine/test';
import {advanceCameraFeedback,emptyCameraFeedback,CAMERA_IMPACT_SECONDS,type CameraFeedbackInput} from '../../src/render/camera-feedback-math.ts';
import {advanceSpeedFeedback,emptySpeedFeedback,applySpeedProjection,type SpeedFeedbackInput} from '../../src/render/speed-feedback-math.ts';
const input:CameraFeedbackInput={mapEpoch:1,curve:3,slip:0,impactCount:0,impactDirection:1,impactStrength:1,impactAxis:0};
const speed:SpeedFeedbackInput={enabled:true,epoch:1,speed:200,boosting:true,braking:false,frozen:false,racing:true,seconds:1/60,aspect:16/9,camera:input};
worldTest('camera.feedback corners slides directed impacts freeze expire and reset without sim writes',({world})=>{
  const hash=world.hash();
  let state=emptyCameraFeedback();
  for(let n=0;n<120;n++)state=advanceCameraFeedback(state,input,1/60,200,true,false,false,16/9);
  expect(state.x<0).toBe(true);expect(Math.abs(state.x)<=.005*16/9).toBe(true);
  const opposite=advanceCameraFeedback(emptyCameraFeedback(),{...input,curve:-3},.2,200,true,false,false,16/9);
  expect(opposite.x>0).toBe(true);
  const slide=advanceCameraFeedback(state,{...input,slip:1},.2,200,true,false,false,16/9);
  expect(slide.x<state.x).toBe(true);expect(Math.abs(slide.x)<=.007*16/9).toBe(true);
  const reversed=advanceCameraFeedback(state,{...input,curve:-3},1/60,200,true,false,false,16/9);
  expect(Math.abs(reversed.x-state.x)<.0005*16/9).toBe(true);
  const hit=advanceCameraFeedback(state,{...input,impactCount:1},1/60,200,true,false,false,16/9);
  const light=advanceCameraFeedback(state,{...input,impactCount:1,impactStrength:.3},1/60,200,true,false,false,16/9);
  expect(hit.x>light.x).toBe(true);expect(hit.y<0).toBe(true);
  const front=advanceCameraFeedback(state,{...input,impactCount:1,impactAxis:1},1/60,200,true,false,false,16/9);
  const rear=advanceCameraFeedback(state,{...input,impactCount:1,impactAxis:1,impactDirection:-1},1/60,200,true,false,false,16/9);
  expect(front.x).toBe(rear.x);expect(front.y).toBe(-rear.y);
  expect(advanceCameraFeedback(hit,{...input,impactCount:1},1,200,true,true,false,16/9)).toEqual(hit);
  const settled=advanceCameraFeedback(hit,{...input,impactCount:1},1,200,true,false,false,16/9);
  expect(settled.impactAge).toBe(CAMERA_IMPACT_SECONDS);expect(settled.y).toBeCloseTo(0,8);
  const late=advanceCameraFeedback(state,{...input,impactCount:1,impactElapsed:.5},1/60,200,true,false,false,16/9);
  expect(late.y).toBeCloseTo(0,8);
  const map=advanceCameraFeedback(hit,{...input,mapEpoch:2,curve:0,impactCount:0},1/60,0,true,false,false,16/9);
  expect(map.x).toBe(0);expect(map.y).toBe(0);
  expect(world.hash()).toBe(hash);
});
worldTest('camera.feedback reduced motion stops offsets zoom and streaks immediately including pause',()=>{
  let state=advanceSpeedFeedback(emptySpeedFeedback(),speed);
  for(let n=0;n<120;n++)state=advanceSpeedFeedback(state,speed);
  expect(state.camera!.x<0).toBe(true);
  const reduced=advanceSpeedFeedback(state,{...speed,reducedMotion:true,frozen:true});
  expect(reduced.zoom).toBe(1);expect(reduced.streaks).toBe(0);expect(reduced.camera!.x).toBe(0);expect(reduced.camera!.y).toBe(0);
  const reset=advanceSpeedFeedback(state,{...speed,epoch:2,camera:{...input,curve:0}});
  expect(reset.camera!.x).toBe(0);expect(reset.camera!.y).toBe(0);
  expect(advanceSpeedFeedback(state,{...speed,enabled:false})).toEqual(emptySpeedFeedback());
});
worldTest('camera.feedback shared projection covers every edge during both impact directions at boost zoom one',()=>{
  for(const aspect of [4/3,16/9,22/9])for(const xSign of [-1,1])for(const ySign of [-1,1]){
    const visual={...emptySpeedFeedback(),enabled:true,zoom:1,aspect,camera:{...emptyCameraFeedback(),x:xSign*.038*aspect,y:ySign*.012}};
    const mesh={positions:new Float32Array([-aspect,-1,0,aspect,1,0,.2,-.9,0])};
    const wheel={positions:new Float32Array([.2,-.9,.1])};
    applySpeedProjection(mesh,1,visual);applySpeedProjection(wheel,1,visual);
    expect(mesh.positions[0]!<=-aspect+.000001).toBe(true);expect(mesh.positions[3]!>=aspect-.000001).toBe(true);
    expect(mesh.positions[1]!<=-1+.000001).toBe(true);expect(mesh.positions[4]!>=1-.000001).toBe(true);
    expect(mesh.positions[6]).toBe(wheel.positions[0]);expect(mesh.positions[7]).toBe(wheel.positions[1]);
  }
});
