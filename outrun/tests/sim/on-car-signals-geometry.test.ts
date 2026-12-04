import {worldTest,expect} from '@gameengine/test';
import {buildVehicleBuffers,VEHICLE_QUAD_CAPACITY,VEHICLE_IMPACT_QUADS,VEHICLE_WARNING_QUADS,VEHICLE_SPEED_QUADS,vehicleBufferStats,type VehicleFeedbackTransform} from '../../src/render/vehicle-buffers.ts';
import {VISUAL_POOL_CAPACITY} from '../../src/content/vehicles/vehicle-poses.ts';
import {emitOnCarSignals,ON_CAR_SIGNAL_QUADS,type OnCarSignalVisual} from '../../src/render/on-car-signal-geometry.ts';
const signal:OnCarSignalVisual={enabled:true,indicator:1,indicatorLit:true,brake:0,advisory:0,advisoryLit:false,boost:0,flameFrame:0};
const feedback:VehicleFeedbackTransform={lean:0,lift:0,kick:0,leftAge:.3,rightAge:.6,leftType:1,rightType:4};
const start=VISUAL_POOL_CAPACITY+VEHICLE_IMPACT_QUADS+VEHICLE_WARNING_QUADS;
function capture(visual:OnCarSignalVisual,pose=0,body=feedback,placeholder=false,hidden=false){
  const b=buildVehicleBuffers(pose,0,0,3.2,placeholder,undefined,hidden,body,undefined,undefined,visual);
  return {positions:Array.from(b.positions),uvs:Array.from(b.uvs!),indices:Array.from(b.indices!),colors:Array.from(b.colors!),signals:vehicleBufferStats.signals};
}
worldTest('on.car geometry source lamp attachments follow body motion without moving original wheel effects',({world})=>{
  const hash=world.hash(),off=capture({...signal,enabled:false}),right=capture(signal);
  expect(right.signals).toBe(2);expect(right.positions.slice(0,VISUAL_POOL_CAPACITY*12)).toEqual(off.positions.slice(0,VISUAL_POOL_CAPACITY*12));
  expect(right.uvs.slice(0,VISUAL_POOL_CAPACITY*8)).toEqual(off.uvs.slice(0,VISUAL_POOL_CAPACITY*8));
  const unit=2*3.2/720,p=start*12;
  // Original c001 amber lamp is x75..82,y22..24 around anchor47/44.
  expect(right.positions[p]).toBeCloseTo((75-47)*unit,7);
  expect(right.positions[p+1]).toBeCloseTo(-.9+(44-24)*unit,7);
  const leaned=capture(signal,0,{...feedback,lean:.035,lift:-1,kick:2});
  const x=(75-47)*unit,y=(44-24)*unit;
  expect(leaned.positions[p]).toBeCloseTo(x*Math.cos(.035)-y*Math.sin(.035)+2*unit,7);
  expect(leaned.positions[p+1]).toBeCloseTo(-.9+x*Math.sin(.035)+y*Math.cos(.035)-unit,7);
  expect(leaned.positions.slice(24,36)).toEqual(right.positions.slice(24,36));
  const left=capture({...signal,indicator:-1});expect(left.positions[p]!<0).toBe(true);expect(right.positions[p]!>0).toBe(true);
  expect(world.hash()).toBe(hash);
});
worldTest('on.car geometry advice stays separate from brake lamps exhaust stays bounded and inactive slots clear',()=>{
  const quads:{x:number;y:number;r:number;b:number;rgb:readonly number[]}[]=[];
  const emit=(x:number,y:number,r:number,b:number,_z:number,rgb:readonly number[])=>quads.push({x,y,r,b,rgb});
  emitOnCarSignals(1,{...signal,indicatorLit:false,advisory:2,advisoryLit:true},emit);
  // Advice fits only the original painted gap y28 above the plate; it does not
  // illuminate the actual red brake cores at y24..25 or the horse emblem y27.
  expect(quads.length).toBe(3);expect(quads.every(q=>q.y===28&&q.b===29)).toBe(true);
  quads.length=0;emitOnCarSignals(1,{...signal,indicatorLit:false,ready:true},emit);
  expect(quads.length).toBe(3);expect(quads.every(q=>q.y===28&&q.b===29)).toBe(true);
  expect(quads.some(q=>q.rgb[0]===190&&q.rgb[1]===245&&q.rgb[2]===255)).toBe(true);
  quads.length=0;emitOnCarSignals(61,{...signal,indicatorLit:false,brake:1},emit);
  expect(quads.length).toBe(4);expect(quads.every(q=>q.y>=24&&q.b<=26)).toBe(true);
  for(const frame of [1,5,9,13,17,21,25,29,33,37,41,45,49,53,57,61,120]){
    quads.length=0;const count=emitOnCarSignals(frame,{...signal,advisory:2,advisoryLit:true,boost:1,flameFrame:2},emit);
    expect(count<=ON_CAR_SIGNAL_QUADS).toBe(true);expect(quads.every(q=>q.x>=0&&q.r<=96&&q.b<=44&&q.y>=0)).toBe(true);
  }
  const hot=capture({...signal,boost:1,advisory:2,advisoryLit:true});expect(hot.signals>0).toBe(true);
  const off=capture({...signal,enabled:false});
  expect(off.indices.slice(start*6,(start+ON_CAR_SIGNAL_QUADS)*6).every(x=>x===0)).toBe(true);
  expect(off.positions.length).toBe(VEHICLE_QUAD_CAPACITY*12);
  expect(VEHICLE_QUAD_CAPACITY-VEHICLE_SPEED_QUADS).toBe(start+ON_CAR_SIGNAL_QUADS);
  for(const [pose,placeholder,hidden]of [[18,false,false],[0,true,false],[0,false,true]]as const){
    expect(capture({...signal,brake:1,boost:1},pose,feedback,placeholder,hidden).signals).toBe(0);
  }
});
