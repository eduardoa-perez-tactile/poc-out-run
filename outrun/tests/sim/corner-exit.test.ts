import {worldTest,expect,type TestWorld} from '@gameengine/test';
import {math} from '@gameengine/runtime';
import {CornerExitState,CornerSlideState,RouteDriver,RouteTrafficCoordinates,TrafficPool,TerrainDriver,CrashDriver,
  CollisionDriver,RaceState,DrivingState,DrivingInput,SlipstreamState} from '../../src/schema.gen.ts';
import {beginCornerExit,finishCornerExit,emptyCornerExit,combinedCornerExitSpeed,type CornerExitInput} from '../../src/sim/corner-exit-math.ts';
import {emptyCornerSlide} from '../../src/sim/corner-slide-math.ts';
import {emptySlipstream} from '../../src/sim/slipstream-math.ts';
import {originalRouteSources} from '../../src/content/route-boot.ts';
import {hydrateRouteTrafficPool,packRouteTrafficPool} from '../../src/sim/route-traffic-state.ts';
const q=math.fround;
const input:CornerExitInput={step:1,raceEpoch:1,mapEpoch:1,impactCount:0,admitted:true,paused:false,blocked:false,
  speed:180,turn:3,throttle:true,brake:false,slip:-.6,latched:true};
function tick(state:ReturnType<typeof emptyCornerExit>,change:Partial<CornerExitInput>={}){
  const next={...input,step:state.lastStep+1,...change};return finishCornerExit(beginCornerExit(state,next),next);
}
function qualify(ticks=18){let state=emptyCornerExit(1,1);for(let n=0;n<ticks;n++)state=tick(state);return state;}
worldTest('corner.exit clean controlled recovery grades one next-tick reward and cannot farm the same bend',()=>{
  let state=tick(qualify(),{slip:0,latched:false});
  expect(state.rewardCount).toBe(1);expect(state.extraSpeed).toBe(0);expect(state.noticeTicks).toBe(60);
  expect(state.quality>=.4&&state.quality<=1).toBe(true);
  state=tick(state,{slip:0,latched:false});expect(state.extraSpeed>=8&&state.extraSpeed<=12).toBe(true);
  for(let n=0;n<180;n++)state=tick(state,{slip:n%20<15?-.6:0,latched:n%20<15});
  expect(state.rewardCount).toBe(1);expect(state.extraSpeed).toBe(0);
  for(let n=0;n<18;n++)state=tick(state,{turn:0,slip:0,latched:false});
  for(let n=0;n<18;n++)state=tick(state,{turn:-3,slip:.7});
  state=tick(state,{turn:-3,slip:0,latched:false});expect(state.rewardCount).toBe(2);
  const small=tick(qualify(5),{slip:0,latched:false});expect(small.rewardCount).toBe(0);
  const automatic=tick(qualify(),{slip:0,latched:true});expect(automatic.rewardCount).toBe(0);
});
worldTest('corner.exit collisions departures terminal state pause and epochs cancel safely with bounded combined speed',()=>{
  const qualified=qualify();
  for(const change of [{impactCount:1},{blocked:true},{admitted:false},{brake:true},{speed:80}]){
    const state=tick(qualified,{slip:0,latched:false,...change});expect(state.rewardCount).toBe(0);expect(state.boostTicks).toBe(0);
  }
  const reward=tick(qualified,{slip:0,latched:false}),moving=tick(reward,{slip:0,latched:false});
  const paused=tick(moving,{paused:true});expect(paused.boostTicks).toBe(moving.boostTicks);expect(paused.noticeTicks).toBe(moving.noticeTicks);
  const nextMap=tick(moving,{mapEpoch:2});expect(nextMap.rewardCount).toBe(1);expect(nextMap.boostTicks).toBe(0);expect(nextMap.noticeTicks).toBe(0);
  const restart=tick(moving,{raceEpoch:2});expect(restart.rewardCount).toBe(0);expect(restart.extraSpeed).toBe(0);
  expect(combinedCornerExitSpeed(20,12)).toBe(20);expect(combinedCornerExitSpeed(0,12)).toBe(12);expect(combinedCornerExitSpeed(80,40)).toBe(20);
});

// Coherent current-map fixture: native actors still own traffic, collision and
// movement. Only already-qualified slide history is seeded to avoid a long race.
async function fixture(world:TestWorld,step:(n:number)=>Promise<void>,kind:'clean'|'hit'|'offroad'|'timeout'='clean'){
  await step(1);
  const owner=world.entities(RouteDriver)[0]!,route=world.get(owner,RouteDriver),race=world.resource(RaceState),data=originalRouteSources().get(1,0);
  const index=data.segments.findIndex((r,i)=>i>350&&i<data.lastLine-500&&Math.abs(r.curve)>=2.25&&r.gap<3200),camera=index*150-702;
  const row=data.segments[index]!;
  expect(index>350).toBe(true);
  world.insert(owner,RouteDriver,{camera,previousCamera:camera});
  world.insert(owner,TerrainDriver,{initialized:true,previousGap:row.gap,segment:index,roadSide:0,leftOutside:false,rightOutside:false,recentering:false});
  world.setResource(RaceState,{phase:1,countdownTicks:0,controlMode:1,lastPublishedPlaying:true,remainingTicks:kind==='timeout'?1:9600});
  world.setResource(DrivingState,{active:true,playing:true,distance:camera,previousDistance:camera,legacySpeed:180,gear:1,
    steering:0,lateral:kind==='offroad'?-2:0,previousLateral:kind==='offroad'?-2:0});
  world.setResource(DrivingInput,{keyboard:1});
  const identity={mapId:route.mapId,routeEpoch:route.routeEpoch,mapEpoch:route.mapEpoch};
  const raw=hydrateRouteTrafficPool(world.get(owner,TrafficPool),world.get(owner,RouteTrafficCoordinates),identity,data);
  raw.active=raw.active.map(()=>0);raw.parked=raw.parked.map(()=>1);
  if(kind==='hit'){
    raw.active[0]=1;raw.parked[0]=0;raw.z[0]=camera+data.playerOffsetZ+10;raw.previousZ[0]=raw.z[0];raw.offset[0]=0;raw.previousOffset[0]=0;raw.side[0]=0;raw.speed[0]=0;
  }
  const packed=packRouteTrafficPool(raw,identity,data);world.insert(owner,TrafficPool,packed.pool);world.insert(owner,RouteTrafficCoordinates,packed.coordinates);
  world.setResource(CornerSlideState,{...emptyCornerSlide(race.raceEpoch,route.mapEpoch),lastStep:race.processedStep,slip:q(-.05),slideTicks:30,latched:false,active:false,grip:.985});
  world.setResource(CornerExitState,{...emptyCornerExit(race.raceEpoch,route.mapEpoch),lastStep:race.processedStep,completedStep:race.processedStep,
    slideTicks:20,peakSlip:q(-.7),recovering:true});
  return {owner,route,race,data,camera,raw};
}
worldTest('corner.exit.pipeline completed race awards after collision resolution and shares next-tick speed in intent and commit',async({world,step})=>{
  const f=await fixture(world,step);await step(1);
  const reward=world.resource(CornerExitState);expect(reward.rewardCount).toBe(1);expect(reward.extraSpeed).toBe(0);
  const first=world.get(f.owner,RouteDriver).camera;
  await step(1);const active=world.resource(CornerExitState),after=world.get(f.owner,RouteDriver),collision=world.get(f.owner,CollisionDriver);
  expect(active.extraSpeed>8).toBe(true);expect(after.camera-first>180).toBe(true);
  expect(after.camera).toBe(world.resource(DrivingState).distance);expect(collision.z1-collision.z0).toBe(after.camera-first);
  world.setResource(SlipstreamState,{...emptySlipstream(f.race.raceEpoch,f.route.mapEpoch,f.raw.epoch),lastStep:world.resource(RaceState).processedStep,boostTicks:60,extraSpeed:20});
  const previous=world.get(f.owner,RouteDriver).camera;await step(1);
  const combined=world.get(f.owner,RouteDriver),state=world.resource(DrivingState);
  expect(combined.camera-previous).toBe(Math.trunc(state.legacySpeed+20));expect(combined.camera).toBe(state.distance);
  const sweep=world.get(f.owner,CollisionDriver);expect(sweep.z1-sweep.z0).toBe(combined.camera-previous);
},{scene:'scenes/original-race.scene.json'});
for(const kind of ['hit','offroad','timeout'] as const)worldTest(`corner.exit.pipeline same-tick ${kind} rejects a ready clean-exit reward`,async({world,step})=>{
  const f=await fixture(world,step,kind),before=world.get(f.owner,CrashDriver).consumedAcceptedCount;
  await step(1);const reward=world.resource(CornerExitState);
  expect(reward.rewardCount).toBe(0);expect(reward.boostTicks).toBe(0);expect(reward.noticeTicks).toBe(0);
  if(kind==='hit')expect(world.get(f.owner,CrashDriver).consumedAcceptedCount>before).toBe(true);
  if(kind==='offroad'){const terrain=world.get(f.owner,TerrainDriver);expect(terrain.leftOutside||terrain.rightOutside).toBe(true);}
  if(kind==='timeout')expect(world.resource(RaceState).phase).toBe(7);
},{scene:'scenes/original-race.scene.json'});
