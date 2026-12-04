import {worldTest,expect} from '@gameengine/test';
import {math} from '@gameengine/runtime';
import {PreRaceSelection,RouteDriver,TerrainDriver,CrashDriver,TrafficPool,RouteTrafficCoordinates,RaceState,
  DrivingState,DrivingInput,CollisionDriver} from '../../src/schema.gen.ts';
import {advanceDriving,type DrivingControls} from '../../src/sim/driving-math.ts';
import {getVehicleHandlingProfile,selectedVehicleHandling,BALANCED_HANDLING,AGILE_HANDLING,POWERFUL_HANDLING} from '../../src/sim/vehicle-handling.ts';
import {advanceCornerSlide,emptyCornerSlide,type CornerSlideInput} from '../../src/sim/corner-slide-math.ts';
import {reducePreRace,MenuAction} from '../../src/sim/pre-race-selection.ts';
import {prepareRoutePlayerTick} from '../../src/sim/route-driving-math.ts';
import {originalRouteSources} from '../../src/content/route-boot.ts';
import {hydrateRouteTrafficPool,packRouteTrafficPool} from '../../src/sim/route-traffic-state.ts';

const q=math.fround,dt=q(1/60);
const throttle:DrivingControls={throttle:true,brake:false,left:false,right:true,up:false,down:false};
worldTest('personality.driving offers distinct response and acceleration with equal gear caps and original balanced arithmetic',()=>{
  const start={legacySpeed:50,gear:0,steering:0,lateral:0};
  const agile=advanceDriving(start,throttle,false,dt,true,AGILE_HANDLING);
  const balanced=advanceDriving(start,throttle,false,dt);
  const powerful=advanceDriving(start,throttle,false,dt,true,POWERFUL_HANDLING);
  expect(agile.legacySpeed<balanced.legacySpeed&&balanced.legacySpeed<powerful.legacySpeed).toBe(true);
  expect(agile.steering>balanced.steering&&balanced.steering>powerful.steering).toBe(true);
  expect(balanced.legacySpeed).toBe(q(50+q(q(100/6.5)*dt)));
  expect(balanced.steering).toBe(q(.3));
  for(const profile of [AGILE_HANDLING,BALANCED_HANDLING,POWERFUL_HANDLING]){
    const high=advanceDriving({...start,legacySpeed:200,gear:1},throttle,false,dt,true,profile);
    expect(high.legacySpeed).toBe(200);
    const low=advanceDriving({...start,legacySpeed:100},throttle,true,dt,true,profile);
    expect(low.legacySpeed).toBe(100);expect(low.gear).toBe(0);
    const stopped=advanceDriving({...start,legacySpeed:0},{...throttle,brake:true},false,dt,true,profile);
    expect(stopped.legacySpeed).toBe(0);
  }
});
worldTest('personality.selection covers original slots and keeps unlaunched proof defaults balanced',()=>{
  for(let car=0;car<14;car++){
    expect(selectedVehicleHandling({launch:false,car}).id).toBe('balanced');
    expect(selectedVehicleHandling({launch:true,car}).id).toBe(getVehicleHandlingProfile(car).id);
  }
  expect(getVehicleHandlingProfile(0).id).toBe('balanced');
  expect(getVehicleHandlingProfile(1).id).toBe('agile');
  expect(getVehicleHandlingProfile(2).id).toBe('powerful');
  expect(getVehicleHandlingProfile(13).id).toBe('powerful');
  const launched={enabled:false,page:6,cursor:0,mode:0,difficulty:1,population:20,manual:false,car:2,launch:true,held:0};
  expect(reducePreRace(launched,MenuAction.Previous).car).toBe(2);
  expect(selectedVehicleHandling(reducePreRace(launched,MenuAction.Home)).id).toBe('balanced');
});
worldTest('personality.slide gives agile later onset and easier recovery while powerful needs more care',()=>{
  const input:CornerSlideInput={step:1,raceEpoch:1,mapEpoch:1,impactCount:0,admitted:true,paused:false,blocked:false,
    speed:200,steering:q(200/60),turn:3,held:1,throttle:true,brake:false};
  const states=[AGILE_HANDLING,BALANCED_HANDLING,POWERFUL_HANDLING].map(profile=>{
    let state=emptyCornerSlide(1,1);
    for(let step=1;step<=18;step++)state=advanceCornerSlide(state,{...input,step},profile);
    return state;
  });
  expect(states[0]!.slip).toBe(0);expect(states[1]!.slip<0).toBe(true);
  expect(Math.abs(states[2]!.slip)>Math.abs(states[1]!.slip)).toBe(true);
  const loaded={...emptyCornerSlide(1,1),lastStep:20,slip:q(-.8),slideTicks:10,latched:true};
  const recovery=[AGILE_HANDLING,BALANCED_HANDLING,POWERFUL_HANDLING].map(profile=>
    advanceCornerSlide(loaded,{...input,step:21,held:-1},profile));
  expect(Math.abs(recovery[0]!.slip)<Math.abs(recovery[1]!.slip)&&Math.abs(recovery[1]!.slip)<Math.abs(recovery[2]!.slip)).toBe(true);
  expect(advanceCornerSlide(loaded,{...input,step:21,paused:true},POWERFUL_HANDLING).slip).toBe(loaded.slip);
});
for(const car of [1,2])worldTest(`personality.pipeline selected car ${car} shares handling between route intent and collision sweep`,async({world,step})=>{
  await step(1);
  const owner=world.entities(RouteDriver)[0]!,route=world.get(owner,RouteDriver),data=originalRouteSources().get(1,0);
  const camera=route.camera;
  world.setResource(PreRaceSelection,{launch:true,enabled:false,car});
  world.setResource(RaceState,{phase:1,countdownTicks:0,controlMode:1,lastPublishedPlaying:true,remainingTicks:9600});
  world.setResource(DrivingState,{active:true,playing:true,distance:camera,previousDistance:camera,legacySpeed:50,gear:0,
    steering:0,lateral:0,previousLateral:0});
  world.setResource(DrivingInput,{keyboard:9});
  const identity={mapId:route.mapId,routeEpoch:route.routeEpoch,mapEpoch:route.mapEpoch};
  const raw=hydrateRouteTrafficPool(world.get(owner,TrafficPool),world.get(owner,RouteTrafficCoordinates),identity,data);
  raw.active=raw.active.map(()=>0);raw.parked=raw.parked.map(()=>1);
  const packed=packRouteTrafficPool(raw,identity,data);
  world.insert(owner,TrafficPool,packed.pool);world.insert(owner,RouteTrafficCoordinates,packed.coordinates);
  const source=world.resource(DrivingState),terrain=world.get(owner,TerrainDriver),crash=world.get(owner,CrashDriver);
  const expected=prepareRoutePlayerTick(source,terrain,crash,throttle,dt,data,0,0,0,getVehicleHandlingProfile(car));
  await step(1);
  const actual=world.resource(DrivingState),contact=world.get(owner,CollisionDriver);
  expect(q(actual.legacySpeed)).toBe(expected.driving.legacySpeed);
  expect(q(actual.steering)).toBe(expected.driving.steering);
  expect(actual.distance).toBe(expected.driving.distance);
  expect(q(contact.ls)).toBe(expected.driving.lateral);
},{scene:'scenes/original-race.scene.json'});
