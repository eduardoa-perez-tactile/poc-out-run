import {worldTest,expect} from '@gameengine/test';
import {advanceCarFeedback,emptyCarFeedback,impactRecoil,type CarFeedbackInput} from '../../src/render/car-feedback-math.ts';
import {buildVehicleBuffers,vehicleBufferStats,VEHICLE_QUAD_CAPACITY,type VehicleFeedbackTransform,type VehicleWarningRectangle} from '../../src/render/vehicle-buffers.ts';

const sample:CarFeedbackInput={step:1,routeEpoch:1,acceptedCount:0,active:true,paused:false,crashing:false,
  speed:140,steering:0,braking:false,skidding:false,leftEffect:0,rightEffect:0,impactDirection:1,impactStrength:1};
const neutral:VehicleFeedbackTransform={lean:0,lift:0,kick:0,leftAge:.3,rightAge:.3,leftType:1,rightType:1};
function capture(feedback:VehicleFeedbackTransform,warning?:VehicleWarningRectangle,pose=0){
  const b=buildVehicleBuffers(pose,2,1,3.2,false,[1,1],false,feedback,warning);
  return {positions:Array.from(b.positions),uvs:Array.from(b.uvs!),indices:Array.from(b.indices!),colors:Array.from(b.colors!),
    impact:vehicleBufferStats.impact,warning:vehicleBufferStats.warning};
}
worldTest('collision.impact.fx recoil attacks quickly and source-pixel contact clusters settle without moving wheel art or simulation',({world})=>{
  const hash=world.hash();
  expect(impactRecoil(.1)>impactRecoil(.4)).toBe(true);expect(impactRecoil(.8)<0).toBe(true);expect(impactRecoil(1)).toBe(0);
  const first=advanceCarFeedback(emptyCarFeedback(),sample);
  const hit=advanceCarFeedback(first,{...sample,step:2,acceptedCount:1});
  const attack=advanceCarFeedback(hit,{...sample,step:3,acceptedCount:1});
  expect(attack.kick>3&&attack.kick<=6).toBe(true);
  const paused=advanceCarFeedback(attack,{...sample,step:20,acceptedCount:1,paused:true});
  expect([paused.kick,paused.impactTime]).toEqual([attack.kick,attack.impactTime]);
  const skipped=advanceCarFeedback(attack,{...sample,step:22,acceptedCount:1});
  expect([skipped.impactTime,skipped.kick,skipped.leftType,skipped.rightType]).toEqual([0,0,0,0]);
  const expired=capture({...neutral,impactTime:skipped.impactTime,impactDir:skipped.impactDir});
  expect(expired.impact).toBe(0);expect(expired.indices.slice(3*6,(3+12)*6).every(n=>n===0)).toBe(true);
  const base=capture(neutral),burst=capture({...neutral,impactTime:.22,impactDir:1});
  expect(burst.impact>0&&burst.impact<=12).toBe(true);
  expect(burst.positions.slice(0,36)).toEqual(base.positions.slice(0,36));
  expect(burst.uvs.slice(0,24)).toEqual(base.uvs.slice(0,24));
  expect(burst.colors[3*16+3]).toBe(0);
  const left=capture({...neutral,impactTime:.20,impactDir:1}),right=capture({...neutral,impactTime:.20,impactDir:-1});
  expect(left.positions[36]!<0&&right.positions[36]!>0).toBe(true);
  expect(capture({...neutral,impactTime:0,impactDir:1}).impact).toBe(0);
  expect(capture({...neutral,impactTime:.22,impactDir:1},undefined,18).impact).toBe(0);
  expect(world.hash()).toBe(hash);
});
worldTest('collision.impact.fx warning brackets use eight crisp outside corners amber or red and clear their fixed slots',({world})=>{
  const hash=world.hash(),warning:VehicleWarningRectangle={active:true,level:1,left:-.2,right:.2,bottom:-.3,top:.1};
  const amber=capture(neutral,warning),start=(3+12)*12;
  expect(amber.warning).toBe(8);expect(amber.positions.length).toBe(VEHICLE_QUAD_CAPACITY*12);
  expect(amber.positions[start]!<warning.left).toBe(true);
  expect(amber.positions[start+1]!>warning.top).toBe(true);
  expect(amber.positions[start+6]!<warning.right).toBe(true);
  expect(amber.colors[(3+12)*16+3]).toBe(0);
  const red=capture(neutral,{...warning,level:2});
  expect(red.warning).toBe(8);expect(red.positions).toEqual(amber.positions);
  expect(red.colors[(3+12)*16+1]!<amber.colors[(3+12)*16+1]!).toBe(true);
  const cleared=capture(neutral,{...warning,active:false});
  expect(cleared.warning).toBe(0);expect(cleared.indices.slice((3+12)*6).every(n=>n===0)).toBe(true);
  expect(capture(neutral,{...warning,left:NaN}).warning).toBe(0);
  expect(world.hash()).toBe(hash);
});
