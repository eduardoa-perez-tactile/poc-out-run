import {worldTest,expect} from '@gameengine/test';
import {math} from '@gameengine/runtime';
import {TrailBrakeState,PreRaceSelection,RouteDriver,TerrainDriver,CrashDriver,TrafficPool,RouteTrafficCoordinates,RaceState,
  DrivingState,DrivingInput,CollisionDriver} from '../../src/schema.gen.ts';
import {advanceDriving,type DrivingControls} from '../../src/sim/driving-math.ts';
import {AGILE_HANDLING,BALANCED_HANDLING,POWERFUL_HANDLING,getVehicleHandlingProfile} from '../../src/sim/vehicle-handling.ts';
import {advanceTrailBrake,emptyTrailBrake,trailBrakeFeel,TRAIL_REARM_TICKS,type TrailBrakeInput} from '../../src/sim/trail-brake-math.ts';
import {prepareRoutePlayerTick} from '../../src/sim/route-driving-math.ts';
import {originalRouteSources} from '../../src/content/route-boot.ts';
import {hydrateRouteTrafficPool,packRouteTrafficPool} from '../../src/sim/route-traffic-state.ts';

const q=math.fround,dt=q(1/60);
const input:TrailBrakeInput={step:1,raceEpoch:1,mapEpoch:1,impactCount:0,admitted:true,paused:false,blocked:false,
  speed:180,brake:true,held:1,turn:3};
worldTest('braking.progressive hold starts gently reaches full force and keeps source defaults unchanged',()=>{
  const sample={legacySpeed:180,gear:1,steering:0,lateral:0};
  const controls:DrivingControls={throttle:true,brake:true,left:false,right:true,up:false,down:false};
  const old=advanceDriving(sample,controls,false,dt);
  expect(old.legacySpeed).toBe(q(180-q(50*dt)));expect(old.steering).toBe(q(.3));
  for(const profile of [AGILE_HANDLING,BALANCED_HANDLING,POWERFUL_HANDLING]){
    let state=advanceTrailBrake(emptyTrailBrake(),input,profile);
    const first=state.deceleration;expect(first>25&&first<50).toBe(true);
    for(let step=2;step<=30;step++)state=advanceTrailBrake(state,{...input,step},profile);
    expect(state.deceleration).toBe(66);expect(state.pressure).toBe(1);expect(state.turnIn).toBe(0);
    const held=advanceDriving(sample,controls,false,dt,false,profile,state);
    expect(held.legacySpeed<old.legacySpeed).toBe(true);
    expect(advanceDriving({...sample,legacySpeed:0},controls,false,dt,false,profile,state).legacySpeed).toBe(0);
  }
  expect(advanceTrailBrake(emptyTrailBrake(),input,AGILE_HANDLING).turnIn>
    advanceTrailBrake(emptyTrailBrake(),input,POWERFUL_HANDLING).turnIn).toBe(true);
});
worldTest('braking.turn in requires manual corner steering settles on release and tapping cannot renew its window',()=>{
  let state=emptyTrailBrake();for(let step=1;step<=6;step++)state=advanceTrailBrake(state,{...input,step},BALANCED_HANDLING);
  const released=advanceTrailBrake(state,{...input,step:7,brake:false},BALANCED_HANDLING);
  expect(released.turnIn>0&&released.turnIn<state.turnIn).toBe(true);
  expect(released.pressure<state.pressure).toBe(true);expect(released.deceleration).toBe(0);
  for(const change of [{speed:0},{held:0},{held:-1},{turn:0}]){
    expect(advanceTrailBrake(state,{...input,step:7,...change},BALANCED_HANDLING).turnIn).toBe(0);
  }
  for(let step=7;step<=45;step++)state=advanceTrailBrake(state,{...input,step,brake:step%2===0},BALANCED_HANDLING);
  expect(state.turnTicks).toBe(0);expect(state.turnIn).toBe(0);
  for(let step=46;step<46+TRAIL_REARM_TICKS;step++)state=advanceTrailBrake(state,{...input,step,brake:false},BALANCED_HANDLING);
  const rearmed=advanceTrailBrake(state,{...input,step:46+TRAIL_REARM_TICKS},BALANCED_HANDLING);
  expect(rearmed.turnIn>0).toBe(true);
});
worldTest('braking.lifecycle stays dormant without brake freezes pause and clears blocked race and map ownership',()=>{
  const empty=emptyTrailBrake();expect(advanceTrailBrake(empty,{...input,brake:false},BALANCED_HANDLING)).toEqual(empty);
  const state=advanceTrailBrake(empty,input,BALANCED_HANDLING);
  const paused=advanceTrailBrake(state,{...input,step:20,paused:true,admitted:false},BALANCED_HANDLING);
  expect(paused.pressure).toBe(state.pressure);expect(paused.turnTicks).toBe(state.turnTicks);
  for(const change of [{blocked:true},{admitted:false},{impactCount:1}]){
    expect(advanceTrailBrake(state,{...input,step:2,...change},BALANCED_HANDLING)).toEqual(empty);
  }
  for(const change of [{raceEpoch:2},{mapEpoch:2},{step:0}]){
    expect(advanceTrailBrake(state,{...input,step:2,brake:false,...change},BALANCED_HANDLING)).toEqual(empty);
  }
  expect(trailBrakeFeel(state,1,2,1)).toBe(undefined);expect(trailBrakeFeel(state,1,1,2)).toBe(undefined);
});
for(const car of [1,2])worldTest(`braking.pipeline car ${car} shares tap and release through route intent and collision sweep`,async({world,step})=>{
  await step(1);
  const owner=world.entities(RouteDriver)[0]!,route=world.get(owner,RouteDriver),data=originalRouteSources().get(1,0);
  const index=data.segments.findIndex(row=>Math.abs(row.curve)>=.75),direction=Math.sign(data.segments[index]!.curve);
  expect(index>0).toBe(true);const camera=index*150-702;
  world.insert(owner,RouteDriver,{camera,previousCamera:camera});
  world.insert(owner,TerrainDriver,{previousGap:data.segments[index]!.gap,roadSide:0,recentering:false,leftOutside:false,rightOutside:false});
  world.setResource(PreRaceSelection,{launch:true,enabled:false,car});
  world.setResource(RaceState,{phase:1,countdownTicks:0,controlMode:1,lastPublishedPlaying:true,remainingTicks:9600});
  world.setResource(DrivingState,{active:true,playing:true,distance:camera,previousDistance:camera,legacySpeed:180,gear:1,
    steering:0,lateral:0,previousLateral:0});
  const identity={mapId:route.mapId,routeEpoch:route.routeEpoch,mapEpoch:route.mapEpoch};
  const raw=hydrateRouteTrafficPool(world.get(owner,TrafficPool),world.get(owner,RouteTrafficCoordinates),identity,data);
  raw.active=raw.active.map(()=>0);raw.parked=raw.parked.map(()=>1);
  const packed=packRouteTrafficPool(raw,identity,data);
  world.insert(owner,TrafficPool,packed.pool);world.insert(owner,RouteTrafficCoordinates,packed.coordinates);
  for(const brake of [true,false]){
    const controls={throttle:!brake,brake,left:direction<0,right:direction>0,up:false,down:false};
    world.setResource(DrivingInput,{keyboard:(brake?2:1)|(direction<0?4:8),ui:0});
    const source=world.resource(DrivingState),terrain=world.get(owner,TerrainDriver),crash=world.get(owner,CrashDriver);
    await step(1);
    const state=world.resource(TrailBrakeState),actual=world.resource(DrivingState),contact=world.get(owner,CollisionDriver);
    expect(state.initialized).toBe(true);expect(state.turnIn>0).toBe(true);
    const expected=prepareRoutePlayerTick(source,terrain,crash,controls,dt,data,0,0,0,getVehicleHandlingProfile(car),
      {deceleration:q(state.deceleration),turnIn:q(state.turnIn)});
    expect(q(actual.legacySpeed)).toBe(expected.driving.legacySpeed);expect(q(actual.steering)).toBe(expected.driving.steering);
    expect(actual.distance).toBe(expected.driving.distance);expect(q(contact.ls)).toBe(expected.driving.lateral);
    if(!brake)expect(state.deceleration).toBe(0);
  }
},{scene:'scenes/original-race.scene.json'});
