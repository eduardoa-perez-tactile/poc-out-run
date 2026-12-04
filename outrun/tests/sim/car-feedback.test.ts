import {worldTest,expect} from '@gameengine/test';
import {VehicleFeedback} from '../../src/schema.gen.ts';
import {advanceCarFeedback,emptyCarFeedback,wheelPuffPeriod,type CarFeedbackInput} from '../../src/render/car-feedback-math.ts';

const sample:CarFeedbackInput={step:1,routeEpoch:1,acceptedCount:0,active:true,paused:false,crashing:false,
  speed:100,steering:0,braking:false,skidding:false,leftEffect:0,rightEffect:0,impactDirection:-1};
worldTest('car.feedback lean and acceleration braking weight shifts preserve caller state',()=>{
  const initial=advanceCarFeedback(emptyCarFeedback(),sample),before=JSON.stringify(initial);
  const acceleration=advanceCarFeedback(initial,{...sample,step:2,speed:100.25,steering:-1});
  expect(acceleration.lean<0).toBe(true);expect(Math.abs(acceleration.lean)<.035).toBe(true);expect(acceleration.lift<0).toBe(true);
  const braking=advanceCarFeedback(initial,{...sample,step:2,speed:99.17,braking:true});
  expect(braking.lift>0).toBe(true);expect(braking.lift<=1.5).toBe(true);
  expect(JSON.stringify(initial)).toBe(before);
});
worldTest('car.feedback source wheel puffs respond to speed terrain and braking without cruising smoke',()=>{
  const neutral=advanceCarFeedback(emptyCarFeedback(),sample);
  expect(neutral.leftType).toBe(0);expect(neutral.rightType).toBe(0);
  expect(wheelPuffPeriod(200)<wheelPuffPeriod(40)).toBe(true);
  const snow=advanceCarFeedback(neutral,{...sample,step:2,leftEffect:4,rightEffect:4});
  expect([snow.leftType,snow.rightType,snow.leftAge,snow.rightAge]).toEqual([4,4,0,0]);
  const moved=advanceCarFeedback(snow,{...sample,step:3,leftEffect:4,rightEffect:4});
  expect(moved.leftAge>snow.leftAge).toBe(true);
  const brake=advanceCarFeedback(neutral,{...sample,step:2,braking:true});
  expect([brake.leftType,brake.rightType]).toEqual([1,1]);
  const stopped=advanceCarFeedback(neutral,{...sample,step:2,speed:0,braking:true});
  expect(stopped.leftType).toBe(0);
});
worldTest('car.feedback bump impulse deduplicates freezes paused and defers full crash art',()=>{
  const neutral=advanceCarFeedback(emptyCarFeedback(),sample);
  const bump=advanceCarFeedback(neutral,{...sample,step:2,acceptedCount:1});
  expect(bump.impactTime).toBe(.22);expect([bump.leftType,bump.rightType]).toEqual([1,1]);
  const next=advanceCarFeedback(bump,{...sample,step:3,acceptedCount:1});
  expect(next.impactTime<bump.impactTime).toBe(true);expect(next.kick<0).toBe(true);
  expect(advanceCarFeedback(next,{...sample,step:3,acceptedCount:1})).toEqual(next);
  const paused=advanceCarFeedback(next,{...sample,step:30,acceptedCount:1,paused:true});
  expect(paused.lean).toBe(next.lean);expect(paused.leftAge).toBe(next.leftAge);expect(paused.impactTime).toBe(next.impactTime);
  const crash=advanceCarFeedback(next,{...sample,step:4,acceptedCount:2,crashing:true});
  expect([crash.enabled,crash.lean,crash.kick,crash.leftType]).toEqual([false,0,0,0]);
  const reset=advanceCarFeedback(next,{...sample,step:4,routeEpoch:2});
  expect(reset.impactTime).toBe(0);expect(reset.kick).toBe(0);
});
worldTest('car.feedback presentation resource is excluded from the simulation hash',({world})=>{
  const before=world.hash();
  world.setResource(VehicleFeedback,{lean:.03,lift:1,kick:2,leftType:4,leftAge:.3});
  expect(world.hash()).toBe(before);
});

worldTest('corner.entry body load precedes sliding with grounded wheels and freezes during pause',()=>{
  const start={...sample,speed:180,steering:3};
  const neutral=advanceCarFeedback(emptyCarFeedback(),start);
  const normal=advanceCarFeedback(neutral,{...start,step:2});
  const warning=advanceCarFeedback(neutral,{...start,step:2,gripWarning:1});
  expect(warning.lean>normal.lean).toBe(true);expect(warning.lean-normal.lean<.004).toBe(true);
  expect(warning.lift).toBe(normal.lift);expect(warning.kick).toBe(0);
  expect([warning.leftType,warning.rightType]).toEqual([0,0]);
  expect(advanceCarFeedback(warning,{...start,step:3,paused:true,gripWarning:0}).lean).toBe(warning.lean);
  const slide=advanceCarFeedback(neutral,{...start,step:2,slideSlip:.5});
  expect(advanceCarFeedback(neutral,{...start,step:2,slideSlip:.5,gripWarning:1}).lean).toBe(slide.lean);
});

worldTest('braking.feedback body pressure builds settles and freezes without changing wheel effects',()=>{
  const start={...sample,speed:180,steering:2.5,braking:true,brakePressure:.2,trailTurnIn:0};
  const neutral=advanceCarFeedback(emptyCarFeedback(),{...start,braking:false,brakePressure:0});
  const bite=advanceCarFeedback(neutral,{...start,step:2});
  let held=bite;
  for(let step=3;step<=20;step++)held=advanceCarFeedback(held,{...start,step,brakePressure:1,trailTurnIn:.18});
  expect(held.lift>bite.lift).toBe(true);expect(held.lift<=1.6).toBe(true);
  const released=advanceCarFeedback(held,{...start,step:21,braking:false,brakePressure:.3,trailTurnIn:.04});
  expect(released.lift<held.lift&&released.lift>0).toBe(true);
  expect(advanceCarFeedback(held,{...start,step:21,paused:true,brakePressure:0}).lift).toBe(held.lift);
  const normal=advanceCarFeedback(neutral,{...start,step:2,brakePressure:.7});
  const turn=advanceCarFeedback(neutral,{...start,step:2,brakePressure:.7,trailTurnIn:.18});
  expect(turn.lean>normal.lean&&turn.lean-normal.lean<.004).toBe(true);
  expect([turn.leftType,turn.rightType,turn.leftAge,turn.rightAge]).toEqual([normal.leftType,normal.rightType,normal.leftAge,normal.rightAge]);
  expect(turn.kick).toBe(0);
  const slide=advanceCarFeedback(neutral,{...start,step:2,slideSlip:.5});
  expect(advanceCarFeedback(neutral,{...start,step:2,slideSlip:.5,trailTurnIn:.18}).lean).toBe(slide.lean);
});
