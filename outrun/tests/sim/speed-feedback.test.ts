import {worldTest,expect} from '@gameengine/test';
import {advanceSpeedFeedback,emptySpeedFeedback,applySpeedProjection,SPEED_ZOOM_CLOSE,SPEED_ZOOM_FAST,type SpeedFeedbackInput} from '../../src/render/speed-feedback-math.ts';
import {buildVehicleBuffers,VEHICLE_QUAD_CAPACITY,VEHICLE_SPEED_QUADS} from '../../src/render/vehicle-buffers.ts';
const base:SpeedFeedbackInput={enabled:true,epoch:1,speed:0,boosting:false,braking:false,frozen:false,racing:true,seconds:1/60,aspect:16/9};
worldTest('speed.feedback smooth bounded pullback boost kick pause and epoch reset stay presentation only',({world})=>{
  const hash=world.hash();let state=advanceSpeedFeedback(emptySpeedFeedback(),base);
  expect(state.zoom).toBe(SPEED_ZOOM_CLOSE);
  const slow=state.zoom;
  for(let i=0;i<180;i++)state=advanceSpeedFeedback(state,{...base,speed:200});
  expect(state.zoom<slow).toBe(true);expect(state.zoom).toBeCloseTo(SPEED_ZOOM_FAST,4);expect(state.streaks).toBe(0);
  const fast=state.zoom;
  for(let i=0;i<90;i++)state=advanceSpeedFeedback(state,{...base,speed:200,boosting:true});
  expect(state.zoom<fast).toBe(true);expect(state.zoom>=1).toBe(true);expect(state.streaks>.9).toBe(true);
  const paused=advanceSpeedFeedback(state,{...base,speed:0,frozen:true});
  expect(paused.zoom).toBe(state.zoom);expect(paused.clock).toBe(state.clock);expect(paused.streaks).toBe(0);
  const braking=advanceSpeedFeedback(state,{...base,boosting:true,braking:true});expect(braking.streaks).toBe(0);
  expect(braking.zoom<state.zoom+.01).toBe(true);
  const reset=advanceSpeedFeedback(state,{...base,epoch:2});expect(reset.zoom).toBe(SPEED_ZOOM_CLOSE);expect(reset.boost).toBe(0);
  expect(advanceSpeedFeedback(state,{...base,enabled:false})).toEqual(emptySpeedFeedback());
  expect(world.hash()).toBe(hash);
});
worldTest('speed.feedback projected layers stay aligned feet visible and boost dashes outside centre',()=>{
  const mesh={positions:new Float32Array([0,-1,.1,.4,-.9,.1,1,1,.1])};
  applySpeedProjection(mesh,SPEED_ZOOM_CLOSE);
  expect(mesh.positions[1]).toBe(-1);expect(mesh.positions[4]!>-.9).toBe(true);
  expect(mesh.positions[0]).toBe(0);expect(mesh.positions[3]).toBeCloseTo(.4*SPEED_ZOOM_CLOSE,6);
  let visual=advanceSpeedFeedback(emptySpeedFeedback(),base);
  for(let i=0;i<60;i++)visual=advanceSpeedFeedback(visual,{...base,speed:200,boosting:true});
  const b=buildVehicleBuffers(0,0,0,3.2,false,undefined,false,undefined,undefined,visual);
  const first=(VEHICLE_QUAD_CAPACITY-VEHICLE_SPEED_QUADS)*12;
  for(let i=first;i<b.positions.length;i+=3){expect(Math.abs(b.positions[i]!)>base.aspect*.82).toBe(true);expect(Number.isFinite(b.positions[i+1]!)).toBe(true);}
  const idle=buildVehicleBuffers(0,0,0,3.2,false,undefined,false,undefined,undefined,{...visual,streaks:0});
  expect(idle.indices!.slice((VEHICLE_QUAD_CAPACITY-VEHICLE_SPEED_QUADS)*6).every(x=>x===0)).toBe(true);
});
