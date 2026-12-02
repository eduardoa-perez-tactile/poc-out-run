import {worldTest,expect} from '@gameengine/test';
import {advanceCarFeedback,emptyCarFeedback,type CarFeedbackInput} from '../../src/render/car-feedback-math.ts';
import {buildVehicleBuffers,type VehicleFeedbackTransform} from '../../src/render/vehicle-buffers.ts';

worldTest('collision.contact.visual rear impacts pitch without sideways recoil and side contacts retain their struck edge',({world})=>{
  const hash=world.hash();
  const sample:CarFeedbackInput={step:1,routeEpoch:1,acceptedCount:0,active:true,paused:false,crashing:false,
    speed:100,steering:0,braking:false,skidding:false,leftEffect:0,rightEffect:0,impactDirection:-1,impactStrength:1};
  const neutral=advanceCarFeedback(emptyCarFeedback(),sample);
  const hit=advanceCarFeedback(neutral,{...sample,step:2,acceptedCount:1,impactAxis:1});
  const rear=advanceCarFeedback(hit,{...sample,step:4,acceptedCount:1});
  expect(rear.impactAxis).toBe(1);expect(rear.kick).toBe(0);expect(rear.lift>0).toBe(true);
  const side=advanceCarFeedback(advanceCarFeedback(neutral,{...sample,step:2,acceptedCount:1}),{...sample,step:4,acceptedCount:1});
  expect(side.impactAxis).toBe(0);expect(side.kick<0).toBe(true);
  const capture=(axis:number,direction:number)=>{
    const feedback:VehicleFeedbackTransform={lean:0,lift:0,kick:0,leftAge:1,rightAge:1,leftType:0,rightType:0,
      impactTime:.20,impactDir:direction,impactAxis:axis};
    return Array.from(buildVehicleBuffers(0,0,0,3.2,false,undefined,false,feedback).positions);
  };
  const front=capture(1,-1),back=capture(1,1),flank=capture(0,1),contact=3*12;
  expect(Math.abs(front[contact]!)<.1).toBe(true);
  expect(front[contact+1]!>back[contact+1]!).toBe(true);
  expect(Math.abs(flank[contact]!)>.3).toBe(true);
  expect(front.slice(0,36)).toEqual(flank.slice(0,36));
  expect(world.hash()).toBe(hash);
});
