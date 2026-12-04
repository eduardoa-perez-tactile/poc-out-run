import {worldTest,expect} from '@gameengine/test';
import type {ReadonlySourceBiomeData} from '../../src/schema.gen.ts';
import {loadMap01} from '../../src/content/biome.ts';
import {buildSourceRoad,sourceProjectionBuffers as projection} from '../../src/render/source-projection.ts';
import {SPATIAL_ROAD_CAPACITY,spatialRoadStats,appendSpatialRoadSegment,type SpatialRoadFeedback} from '../../src/render/spatial-road-feedback.ts';
import {ProjectionBuffers} from '../../src/render/projection-buffers.ts';

function flat(gap=0):ReadonlySourceBiomeData {
  return {...loadMap01(),totalCount:1000,lastLine:900,
    segments:Array.from({length:1000},()=>({y0:0,y1:0,curve:0,gap,mirror:false,light:0}))};
}
const braking:SpatialRoadFeedback={braking:true,urgent:true,bendRow:380,fork:false,side:0};

worldTest('spatial.road braking zones lie flat ahead with perspective and reusable storage',()=>{
  const data=flat(),before=JSON.stringify(data.segments),ordinary=buildSourceRoad(data,45000,0,16/9);
  expect(ordinary.positions.length).toBe(1800*12);
  const mesh=buildSourceRoad(data,45000,0,16/9,undefined,braking);
  expect(mesh.positions.length).toBe(SPATIAL_ROAD_CAPACITY*12);
  expect(spatialRoadStats.bands).toBe(21);
  let zones=0;
  for(let q=0;q<SPATIAL_ROAD_CAPACITY;q++){
    const p=q*12;if(Math.abs(mesh.positions[p+2]!-.0045)>.000001)continue;
    zones++;
    expect(mesh.positions[p+1]).toBe(mesh.positions[p+4]);
    expect(mesh.positions[p+7]).toBe(mesh.positions[p+10]);
    const near=mesh.positions[p+3]!-mesh.positions[p]!,far=mesh.positions[p+6]!-mesh.positions[p+9]!;
    expect(near).toBeGreaterThan(far);
    expect(mesh.positions[p+7]!-mesh.positions[p+1]!).toBeGreaterThan(0);
    expect(mesh.positions[p+7]!-mesh.positions[p+1]!).toBeLessThan(near);
  }
  expect(zones).toBe(21);expect(JSON.stringify(data.segments)).toBe(before);
  expect(buildSourceRoad(data,45001,0,16/9,undefined,braking).positions===mesh.positions).toBe(true);
  expect(buildSourceRoad(data,45000,0,16/9).positions===ordinary.positions).toBe(true);
  expect(spatialRoadStats.quads).toBe(0);
});

worldTest('spatial.road fork rails stay in both real carriageways and never bridge the median',()=>{
  const data=flat(5000),feedback={...braking,fork:true},mesh=buildSourceRoad(data,45000,1.5625,16/9,undefined,feedback);
  expect(spatialRoadStats.bands).toBe(0);
  const n=30,y=projection.ground[n]!,left=projection.left[n]!,right=projection.right[n]!,half=1600*(16/9)*projection.scale[n]!;
  let leftRails=0,rightRails=0;
  for(let q=0;q<SPATIAL_ROAD_CAPACITY;q++){
    const p=q*12;if(Math.abs(mesh.positions[p+2]!-.004)>.000001||Math.abs(mesh.positions[p+1]!-y)>.000001)continue;
    const low=mesh.positions[p]!,high=mesh.positions[p+3]!;
    if(high<left+half*.31){leftRails++;expect(low).toBeGreaterThan(left-half*.31);}
    else {rightRails++;expect(low).toBeGreaterThan(right-half*.31);expect(high).toBeLessThan(right+half*.31);}
  }
  expect(leftRails).toBe(2);expect(rightRails).toBe(2);
  buildSourceRoad(flat(),45000,0,16/9,undefined,feedback);
  // Coincident approach carriageways draw one pair, avoiding doubled brightness.
  expect(spatialRoadStats.rails).toBe(130*2);
});

worldTest('spatial.road guidance obeys the actual hill crest and clears after the bend',()=>{
  const original=flat(),segments=original.segments.map((row,index)=>{
    const height=(at:number)=>at<310?0:at<=320?(at-310)*1000:Math.max(0,10000-(at-320)*1000);
    return {...row,y0:height(index),y1:height(index+1)};
  });
  const data={...original,segments},mesh=buildSourceRoad(data,45000,0,16/9,undefined,braking);
  let hidden=0;
  for(let n=10;n<100;n++)if(projection.farGround[n]!<=projection.clip[n]!)hidden++;
  expect(hidden).toBeGreaterThan(0);
  for(let q=0;q<SPATIAL_ROAD_CAPACITY;q++){
    const p=q*12,z=mesh.positions[p+2]!;
    if(z<.0039||z>.0046)continue;
    let matched=false;
    for(let n=1;n<200;n++){
      if(Math.abs(mesh.positions[p+7]!-projection.farGround[n]!)>.000001)continue;
      if(projection.farGround[n]!<=projection.clip[n]!)continue;
      if(Math.abs(mesh.positions[p+1]!-Math.max(projection.ground[n]!,projection.clip[n]!))<.000001)matched=true;
    }
    expect(matched).toBe(true);
  }
  buildSourceRoad(original,60000,0,16/9,undefined,braking);
  expect(spatialRoadStats.quads).toBe(0);
});

worldTest('spatial.road sustained curve corridor survives onset without braking and emits transparent snow colors',()=>{
  const data=flat(),feedback={...braking,braking:false,curve:true,bendRow:250,endRow:450};
  buildSourceRoad(data,45000,0,16/9,undefined,feedback);
  expect(spatialRoadStats.rails).toBeGreaterThan(0);expect(spatialRoadStats.bands).toBe(0);
  const buffer=new ProjectionBuffers(3);
  appendSpatialRoadSegment(buffer,{...feedback,braking:true,bendRow:380},324,304,-1,1,-.8,-.5,.5,-.7,1,.5,0,0,[40,40,40],true);
  expect(buffer.count).toBe(3);
  const railAlpha=buffer.colors[3]!,bandAlpha=buffer.colors[2*16+3]!;
  expect(railAlpha).toBe(Math.round(.58*255));expect(bandAlpha).toBe(Math.round(.7*255));
  expect(buffer.colors[2*16]).toBe(255);
  expect(buffer.colors[1]!).toBeGreaterThan(buffer.colors[0]!);
});
