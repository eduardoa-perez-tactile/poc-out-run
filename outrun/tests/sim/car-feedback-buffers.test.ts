import {worldTest,expect} from '@gameengine/test';
import {buildVehicleBuffers,vehicleBufferStats,VEHICLE_QUAD_CAPACITY,type VehicleFeedbackTransform} from '../../src/render/vehicle-buffers.ts';
import {FERRARI1} from '../../src/content/vehicles/ferrari1.manifest.ts';
import {effectFrame,VISUAL_POOL_CAPACITY} from '../../src/content/vehicles/vehicle-poses.ts';

const neutral:VehicleFeedbackTransform={lean:0,lift:0,kick:0,leftAge:.3,rightAge:.6,leftType:1,rightType:4};
function capture(pose=0,placeholder=false,hidden=false,feedback?:VehicleFeedbackTransform){
  const b=buildVehicleBuffers(pose,2,1,3.2,placeholder,[1,4],hidden,feedback);
  return {positions:Array.from(b.positions),uvs:Array.from(b.uvs!),indices:Array.from(b.indices!),colors:Array.from(b.colors!)};
}
worldTest('car.feedback.buffers body roll stays rigid and leaves wheel puffs grounded',({world})=>{
  const hash=world.hash(),base=capture(0,false,false,neutral);
  const leaned=capture(0,false,false,{...neutral,lean:.035,lift:-1,kick:2});
  expect(JSON.stringify(leaned.positions.slice(0,12))===JSON.stringify(base.positions.slice(0,12))).toBe(false);
  expect(leaned.positions.slice(12)).toEqual(base.positions.slice(12));
  expect(leaned.uvs).toEqual(base.uvs);expect(leaned.indices).toEqual(base.indices);expect(leaned.colors).toEqual(base.colors);
  const edge=(p:number[])=>Math.hypot(p[3]!-p[0]!,p[4]!-p[1]!);
  expect(Math.abs(edge(base.positions)-edge(leaned.positions))<.000001).toBe(true);
  expect(world.hash()).toBe(hash);
});
worldTest('car.feedback.buffers puffs use original wheel frames and the fixed three slots',()=>{
  const before=JSON.stringify(FERRARI1.effects),b=capture(0,false,false,neutral);
  expect(VISUAL_POOL_CAPACITY).toBe(3);expect(vehicleBufferStats.visible).toBe(3);
  expect(b.positions.length).toBe(VEHICLE_QUAD_CAPACITY*12);expect(b.indices.length).toBe(VEHICLE_QUAD_CAPACITY*6);
  const smoke=FERRARI1.effects[effectFrame(1,1)!-1]!,snow=FERRARI1.effects[effectFrame(4,3)!-1]!;
  expect(b.uvs[8]).toBe(Math.fround(smoke.atlasRectPx[0]/1024));
  expect(b.uvs[16]).toBe(Math.fround(snow.atlasRectPx[0]/1024));
  const expired=capture(0,false,false,{...neutral,leftAge:1,rightAge:1});
  expect(expired.indices.slice(6).every(x=>x===0)).toBe(true);expect(vehicleBufferStats.visible).toBe(1);
  expect(JSON.stringify(FERRARI1.effects)).toBe(before);
});
worldTest('car.feedback.buffers source crash placeholder and hidden previews ignore feedback',()=>{
  const loud={...neutral,lean:.035,lift:1.5,kick:2.5};
  for(const [pose,placeholder,hidden] of [[18,false,false],[0,true,false],[0,false,true]] as const){
    expect(capture(pose,placeholder,hidden,loud)).toEqual(capture(pose,placeholder,hidden));
  }
});
