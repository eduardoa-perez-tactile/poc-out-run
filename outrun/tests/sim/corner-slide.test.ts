import {worldTest,expect} from '@gameengine/test';
import {math} from '@gameengine/runtime';
import {CornerSlideState,SlipstreamState,RouteDriver,RouteTrafficCoordinates,TrafficPool,TerrainDriver,CrashDriver,
  CollisionDriver,RaceState,DrivingState,DrivingInput} from '../../src/schema.gen.ts';
import {advanceCornerSlide,emptyCornerSlide,SLIDE_MAX_DELTA,type CornerSlideInput} from '../../src/sim/corner-slide-math.ts';
import {emptySlipstream} from '../../src/sim/slipstream-math.ts';
import {originalRouteSources} from '../../src/content/route-boot.ts';
import {prepareRoutePlayerTick,finishRoutePlayerTick} from '../../src/sim/route-driving-math.ts';
import {resetTerrainDriver,terrainCentrifugalDelta} from '../../src/sim/terrain-math.ts';
import {resetRouteCrashRecovery} from '../../src/sim/crash-recovery-math.ts';
import {hydrateRouteTrafficPool,packRouteTrafficPool} from '../../src/sim/route-traffic-state.ts';
import {validatePlayerMotion} from '../../src/sim/collision-motion.ts';

const q=math.fround,DT=q(1/60);
const input:CornerSlideInput={step:1,raceEpoch:1,mapEpoch:1,impactCount:0,admitted:true,paused:false,blocked:false,
  speed:200,steering:q(200/60),turn:3,held:1,throttle:true,brake:false};
function sliding(){let state=emptyCornerSlide(1,1);for(let step=1;step<=35;step++)state=advanceCornerSlide(state,{...input,step});return state;}
worldTest('corner.slide requires sustained hard high-speed actual cornering and has a finite held-turn episode',()=>{
  for(const change of [{speed:100},{turn:0},{held:0},{steering:1},{held:-1},{throttle:false}]){
    let state=emptyCornerSlide(1,1);for(let step=1;step<=40;step++)state=advanceCornerSlide(state,{...input,step,...change});
    expect(state.slip).toBe(0);expect(state.grip).toBe(1);
  }
  let state=emptyCornerSlide(1,1);
  for(let step=1;step<18;step++)state=advanceCornerSlide(state,{...input,step});
  expect(state.slip).toBe(0);
  for(let step=18;step<=40;step++)state=advanceCornerSlide(state,{...input,step});
  expect(state.active).toBe(true);expect(state.slip<0).toBe(true);expect(state.grip<1).toBe(true);
  expect(Math.abs(state.lateralDelta)<=SLIDE_MAX_DELTA).toBe(true);
  for(let step=41;step<=150;step++)state=advanceCornerSlide(state,{...input,step});
  expect(state.slip).toBe(0);expect(state.latched).toBe(true);expect(state.grip).toBe(1);
});
worldTest('corner.slide countersteer lift and brake restore grip smoothly while pause freezes and resets cancel',()=>{
  const state=sliding();
  expect(advanceCornerSlide(state,{...input,step:36,paused:true}).slip).toBe(state.slip);
  const counter=advanceCornerSlide(state,{...input,step:36,held:-1});
  const lift=advanceCornerSlide(state,{...input,step:36,throttle:false});
  expect(Math.abs(counter.slip)<Math.abs(lift.slip)).toBe(true);expect(Math.abs(lift.slip)>0).toBe(true);
  for(const change of [{held:0},{held:-1},{throttle:false},{brake:true},{speed:100}]){
    let next=state;for(let step=36;step<=60;step++)next=advanceCornerSlide(next,{...input,step,...change});
    expect(next.slip).toBe(0);expect(next.lateralDelta).toBe(0);expect(next.grip).toBe(1);
  }
  for(const change of [{impactCount:1},{blocked:true},{admitted:false},{raceEpoch:2},{mapEpoch:2}]){
    const next=advanceCornerSlide(state,{...input,step:36,...change});
    expect(next.slip).toBe(0);expect(next.active).toBe(false);expect(next.grip).toBe(1);
  }
  const left=advanceCornerSlide({...emptyCornerSlide(1,1),loadTicks:17},{...input,turn:-3,held:-1,steering:-200/60});
  expect(left.slip>0).toBe(true);
});
worldTest('corner.slide adds its lateral impulse inside the authoritative boosted sweep on either carriageway',()=>{
  const data=originalRouteSources().get(1,0),controls={throttle:true,brake:false,left:false,right:true,up:false,down:false};
  const index=data.segments.findIndex(row=>row.mirror&&Math.abs(row.curve)>=1.5&&row.gap>0);
  expect(index>0).toBe(true);const row=data.segments[index]!;
  for(const side of [0,1]){
    const lateral=side===1?q(row.gap/1600):0;
    const terrain={...resetTerrainDriver(),initialized:true,previousGap:row.gap,roadSide:side};
    const source={legacySpeed:200,gear:1,steering:0,lateral,distance:index*150-702,playing:true,manual:false};
    const outward=terrainCentrifugalDelta(200,200,row.curve,row.mirror,side,DT)<0?-SLIDE_MAX_DELTA:SLIDE_MAX_DELTA;
    const normal=prepareRoutePlayerTick(source,terrain,resetRouteCrashRecovery(1),controls,DT,data,20);
    const prepared=prepareRoutePlayerTick(source,terrain,resetRouteCrashRecovery(1),controls,DT,data,20,outward);
    expect(prepared.driving.lateral).toBe(q(normal.driving.lateral+outward));
    const result=finishRoutePlayerTick(prepared,data,null);
    expect(result.motion!.z1-result.motion!.z0).toBe(220);
    expect(result.motion!.ls).toBe(prepared.driving.lateral);
    expect(result.motion!.l0).toBe(lateral);
    validatePlayerMotion({kind:'player',...result.motion!},data);
  }
});
worldTest('corner.slide real race pipeline shares its impulse between route intent and collision commit with boost',async({world,step})=>{
  await step(1);
  const owner=world.entities(RouteDriver)[0]!,route=world.get(owner,RouteDriver),race=world.resource(RaceState),data=originalRouteSources().get(1,0);
  const index=data.segments.findIndex((row,index)=>index>350&&index<data.lastLine-500&&Math.abs(row.curve)>=2.25&&row.gap<3200);
  expect(index>350).toBe(true);const row=data.segments[index]!,camera=index*150-702,sign=row.curve<0?-1:1;
  world.insert(owner,RouteDriver,{camera,previousCamera:camera});
  const terrain={...world.get(owner,TerrainDriver),initialized:true,previousGap:row.gap,segment:index,roadSide:0,
    leftOutside:false,rightOutside:false,recentering:false};
  world.insert(owner,TerrainDriver,terrain);
  world.setResource(RaceState,{phase:1,countdownTicks:0,controlMode:1,lastPublishedPlaying:true,remainingTicks:9600});
  world.setResource(DrivingState,{active:true,playing:true,distance:camera,previousDistance:camera,legacySpeed:200,gear:1,
    steering:q(sign*200/60),lateral:0,previousLateral:0});
  world.setResource(DrivingInput,{keyboard:1|(sign<0?4:8)});
  const identity={mapId:route.mapId,routeEpoch:route.routeEpoch,mapEpoch:route.mapEpoch};
  const raw=hydrateRouteTrafficPool(world.get(owner,TrafficPool),world.get(owner,RouteTrafficCoordinates),identity,data);
  raw.active=raw.active.map(()=>0);raw.parked=raw.parked.map(()=>1);
  const packed=packRouteTrafficPool(raw,identity,data);
  world.insert(owner,TrafficPool,packed.pool);world.insert(owner,RouteTrafficCoordinates,packed.coordinates);
  world.setResource(SlipstreamState,{...emptySlipstream(race.raceEpoch,route.mapEpoch,raw.epoch),lastStep:1,boostTicks:60,extraSpeed:20});
  world.setResource(CornerSlideState,{...emptyCornerSlide(race.raceEpoch,route.mapEpoch),lastStep:1,loadTicks:18,
    slip:q(-sign*.5),slideTicks:20,latched:true,active:true,grip:.85,lateralDelta:q(-sign*.5*SLIDE_MAX_DELTA)});
  const source=world.resource(DrivingState),crash=world.get(owner,CrashDriver);
  await step(1);
  const slide=world.resource(CornerSlideState),collision=world.get(owner,CollisionDriver);
  const normal=prepareRoutePlayerTick(source,terrain,crash,{throttle:true,brake:false,left:sign<0,right:sign>0,up:false,down:false},DT,data,20);
  expect(slide.active).toBe(true);expect(world.resource(DrivingState).distance-camera).toBe(220);
  expect(collision.l0).toBe(0);expect(Math.abs(collision.ls-q(normal.driving.lateral+slide.lateralDelta))<1e-7).toBe(true);
  expect(collision.lf).toBe(world.resource(DrivingState).lateral);
  // Releasing steering restores grip through the same pipeline, with no lock.
  world.setResource(DrivingInput,{keyboard:1});await step(1);
  expect(Math.abs(world.resource(CornerSlideState).slip)<Math.abs(slide.slip)).toBe(true);
},{scene:'scenes/original-race.scene.json'});
