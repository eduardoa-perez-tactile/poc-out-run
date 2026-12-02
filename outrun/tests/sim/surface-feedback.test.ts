import {worldTest,expect} from '@gameengine/test';
import {advanceCarFeedback,emptyCarFeedback,type CarFeedbackInput} from '../../src/render/car-feedback-math.ts';
import {buildVehicleBuffers} from '../../src/render/vehicle-buffers.ts';
import {FERRARI1} from '../../src/content/vehicles/ferrari1.manifest.ts';
import {effectFrame} from '../../src/content/vehicles/vehicle-poses.ts';

const sample:CarFeedbackInput={step:1,routeEpoch:1,acceptedCount:0,active:true,paused:false,crashing:false,
  speed:100,steering:0,braking:false,skidding:false,leftEffect:0,rightEffect:0,impactDirection:-1};
worldTest('surface.feedback original per-wheel puffs stay camera-facing while roughness and re-entry move only the body',({world})=>{
  const hash=world.hash(),clean=advanceCarFeedback(emptyCarFeedback(),sample);
  expect(clean.lift).toBe(0);expect(clean.lean).toBe(0);expect(clean.leftType).toBe(0);
  const rough=advanceCarFeedback(clean,{...sample,step:2,surfaceDepth:.3,surfaceRoughness:.65,leftEdge:.6,
    leftSurface:1,rightSurface:0,leftEffect:2,surfaceEdgeEffect:2});
  expect(rough.leftType).toBe(2);expect(rough.rightType).toBe(0);
  expect(Math.abs(rough.surfaceLift)<1).toBe(true);expect(Math.abs(rough.surfaceLean)<.004).toBe(true);
  const paused=advanceCarFeedback(rough,{...sample,step:30,paused:true});
  expect(paused.lift).toBe(rough.lift);expect(paused.leftAge).toBe(rough.leftAge);expect(paused.settleTime).toBe(rough.settleTime);
  const back=advanceCarFeedback(rough,{...sample,step:3});expect(back.settleTime).toBe(.24);
  const settled=advanceCarFeedback(back,{...sample,step:40});expect(settled.settleTime).toBe(0);expect(settled.surfaceLift).toBe(0);
  const initial=buildVehicleBuffers(0,0,0,3.2,false,undefined,false,rough);
  const positions=Array.from(initial.positions),uvs=Array.from(initial.uvs!);
  const lifted=buildVehicleBuffers(0,0,0,3.2,false,undefined,false,{...rough,lean:.035,lift:2});
  expect(Array.from(lifted.positions).slice(12,36)).toEqual(positions.slice(12,36));
  const wheel=FERRARI1.effects[effectFrame(2,0)!-1]!,p=12;
  const width=positions[p+3]!-positions[p]!,height=positions[p+7]!-positions[p+1]!;
  expect(Math.abs(width/height-wheel.sourceSizePx[0]/wheel.sourceSizePx[1])<.00001).toBe(true);
  expect([positions[p+2],positions[p+5],positions[p+8],positions[p+11]]).toEqual(Array(4).fill(positions[p+2]));
  expect(uvs[8]).toBe(Math.fround(wheel.atlasRectPx[0]/1024));
  const grown=buildVehicleBuffers(0,0,0,3.2,false,undefined,false,{...rough,leftAge:.4});
  const grownPositions=Array.from(grown.positions),grownHeight=grownPositions[p+7]!-grownPositions[p+1]!;
  // The upper plume grows, but its base stays attached to the tire instead of
  // lifting the entire sprite. It still vanishes at expiry.
  expect(Math.abs(grownPositions[p+1]!-positions[p+1]!)<.000001).toBe(true);
  expect(grownHeight>height).toBe(true);
  expect(grownPositions[p]!<positions[p]!).toBe(true);
  for(const type of [1,2]){
    const born=Array.from(buildVehicleBuffers(0,0,0,3.2,false,undefined,false,
      {...rough,leftType:type,rightType:type,leftAge:0,rightAge:0}).positions);
    for(const age of [.4,.9]){
      const aged=buildVehicleBuffers(0,0,0,3.2,false,undefined,false,
        {...rough,leftType:type,rightType:type,leftAge:age,rightAge:age});
      for(const slot of [1,2])expect(Math.abs(aged.positions[slot*12+1]!-born[slot*12+1]!)<.000001).toBe(true);
    }
  }
  const expired=buildVehicleBuffers(0,0,0,3.2,false,undefined,false,{...rough,leftAge:1});
  expect(Array.from(expired.indices!).slice(6,12).every(value=>value===0)).toBe(true);
  expect(world.hash()).toBe(hash);
});
