import {worldTest,expect} from '@gameengine/test';
import {advanceCarFeedback,emptyCarFeedback,type CarFeedbackInput} from '../../src/render/car-feedback-math.ts';
import {buildVehicleBuffers,type VehicleFeedbackTransform} from '../../src/render/vehicle-buffers.ts';

const sample:CarFeedbackInput={step:1,routeEpoch:1,acceptedCount:0,active:true,paused:false,crashing:false,
  speed:100,steering:0,braking:false,skidding:false,leftEffect:0,rightEffect:0,impactDirection:1};

worldTest('collision.bump.feedback is a directional proportional pulse that settles freezes and resets',({world})=>{
  const hash=world.hash(),neutral=advanceCarFeedback(emptyCarFeedback(),sample);
  const hit=(direction:number,strength:number)=>advanceCarFeedback(neutral,{...sample,step:2,acceptedCount:1,
    impactDirection:direction,impactStrength:strength});
  const gentle=hit(1,.3),firm=hit(1,.9),left=hit(-1,.9);
  expect([gentle.leftType,gentle.rightType]).toEqual([1,0]);
  expect([firm.leftType,firm.rightType]).toEqual([1,1]);
  let right=firm,opposite=left,light=gentle;
  for(let step=3;step<=8;step++){
    // The durable accepted side wins over a later sample's fallback direction.
    right=advanceCarFeedback(right,{...sample,step,acceptedCount:1,impactDirection:-1});
    opposite=advanceCarFeedback(opposite,{...sample,step,acceptedCount:1});
    light=advanceCarFeedback(light,{...sample,step,acceptedCount:1});
    expect(right.kick>0&&opposite.kick<0).toBe(true);
    expect(Math.abs(right.kick)>Math.abs(light.kick)).toBe(true);
    expect(right.lift>light.lift&&right.lift<=3.5).toBe(true);
  }
  expect(advanceCarFeedback(right,{...sample,step:8,acceptedCount:1})).toEqual(right);
  const paused=advanceCarFeedback(right,{...sample,step:30,acceptedCount:1,paused:true});
  expect([paused.kick,paused.lift,paused.impactTime]).toEqual([right.kick,right.lift,right.impactTime]);
  for(let step=9;step<=30;step++)right=advanceCarFeedback(right,{...sample,step,acceptedCount:1});
  expect([right.kick,right.impactTime,right.leftType,right.rightType]).toEqual([0,0,0,0]);
  expect(Math.abs(right.lift)<.00001).toBe(true);
  const reset=advanceCarFeedback(firm,{...sample,step:3,routeEpoch:2});
  expect([reset.kick,reset.impactTime]).toEqual([0,0]);
  expect(advanceCarFeedback(firm,{...sample,step:3,acceptedCount:2,crashing:true}).enabled).toBe(false);
  expect(world.hash()).toBe(hash);
});

worldTest('collision.bump.feedback moves the original body rigidly while wheel smoke stays grounded',({world})=>{
  const hash=world.hash();
  const feedback:VehicleFeedbackTransform={lean:.02,lift:0,kick:0,leftAge:.3,rightAge:.3,leftType:1,rightType:1};
  const capture=(pose:number,fx:VehicleFeedbackTransform)=>{
    const b=buildVehicleBuffers(pose,2,1,3.2,false,[1,1],false,fx);
    return {positions:Array.from(b.positions),uvs:Array.from(b.uvs!),indices:Array.from(b.indices!)};
  };
  const base=capture(0,feedback),bounced=capture(0,{...feedback,lift:3.2,kick:5.5});
  expect(bounced.positions.slice(12)).toEqual(base.positions.slice(12));
  expect(bounced.uvs).toEqual(base.uvs);expect(bounced.indices).toEqual(base.indices);
  expect(bounced.positions[0]!>base.positions[0]!).toBe(true);
  expect(bounced.positions[1]!>base.positions[1]!).toBe(true);
  const edge=(p:number[])=>Math.hypot(p[3]!-p[0]!,p[4]!-p[1]!);
  expect(Math.abs(edge(bounced.positions)-edge(base.positions))<.000001).toBe(true);
  expect(capture(18,{...feedback,lift:3.2,kick:5.5})).toEqual(capture(18,feedback));
  expect(world.hash()).toBe(hash);
});
