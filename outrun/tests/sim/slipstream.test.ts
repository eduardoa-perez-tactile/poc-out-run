import {worldTest,expect} from '@gameengine/test';
import {math} from '@gameengine/runtime';
import {SlipstreamState,RouteDriver,RouteTrafficCoordinates,TrafficPool,TerrainDriver,CrashDriver,RaceState,DrivingState,DrivingInput} from '../../src/schema.gen.ts';
import {advanceSlipstream,draftTarget,emptySlipstream,type SlipstreamInput,type DraftTarget} from '../../src/sim/slipstream-math.ts';
import {createEmptyTrafficPool} from '../../src/sim/traffic-math.ts';
import {originalRouteSources} from '../../src/content/route-boot.ts';
import {prepareRoutePlayerTick,finishRoutePlayerTick} from '../../src/sim/route-driving-math.ts';
import {resetTerrainDriver} from '../../src/sim/terrain-math.ts';
import {resetRouteCrashRecovery} from '../../src/sim/crash-recovery-math.ts';
import {hydrateRouteTrafficPool,packRouteTrafficPool} from '../../src/sim/route-traffic-state.ts';

const data=()=>originalRouteSources().get(1,0),DT=math.fround(1/60);
const target:DraftTarget={slot:0,generation:1,poolEpoch:1,gap:2000,separation:0,clearWidth:590};
const input:SlipstreamInput={step:1,raceEpoch:1,mapEpoch:1,poolEpoch:1,impactCount:0,active:true,paused:false,blocked:false,
  throttle:true,brake:false,steering:0,target};
function charged(){let state=emptySlipstream(1,1,1);for(let step=1;step<=30;step++)state=advanceSlipstream(state,{...input,step});return state;}
worldTest('slipstream draft requires moving aligned traffic and does not farm used or parked lives',()=>{
  const pool={...createEmptyTrafficPool(),initialized:true,epoch:1};pool.active[0]=1;pool.parked[0]=0;pool.generation[0]=1;
  pool.speed[0]=100;pool.z[0]=47702;pool.offset[0]=0;pool.side[0]=0;
  const state=emptySlipstream(1,1,1);
  expect(draftTarget(pool,data(),45702,0,state,200)?.slot).toBe(0);
  for(const change of [{parked:1},{active:0},{speed:0},{offset:1}]){
    const next={...pool,parked:pool.parked.slice(),active:pool.active.slice(),speed:pool.speed.slice(),offset:pool.offset.slice()};
    for(const [key,value] of Object.entries(change))(next as unknown as Record<string,number[]>)[key]![0]=value;
    expect(draftTarget(next,data(),45702,0,state,200)).toBe(null);
  }
  state.usedGenerations[0]=1;expect(draftTarget(pool,data(),45702,0,state,200)).toBe(null);
});
worldTest('slipstream charged pullout fires automatically once and persists after successful pass',()=>{
  const state=charged();expect(state.chargeTicks).toBe(30);expect(state.extraSpeed).toBe(0);
  const boost=advanceSlipstream(state,{...input,step:31,steering:1,target:{...target,separation:600}});
  expect(boost.boostCount).toBe(1);expect(boost.boostTicks).toBe(90);expect(boost.extraSpeed).toBe(20);
  expect(boost.usedGenerations[0]).toBe(1);expect(advanceSlipstream(boost,{...input,step:31})).toEqual(boost);
  const passed=advanceSlipstream(boost,{...input,step:32,target:null});expect(passed.boostTicks).toBe(89);expect(passed.extraSpeed).toBe(20);
  const early=advanceSlipstream(emptySlipstream(1,1,1),{...input,step:1,steering:1,target:{...target,separation:600}});
  expect(early.boostCount).toBe(0);
  const toward=advanceSlipstream(state,{...input,step:31,steering:-1,target:{...target,separation:600}});
  expect(toward.boostCount).toBe(0);expect(toward.extraSpeed).toBe(0);
  const left=advanceSlipstream(state,{...input,step:31,steering:-1,target:{...target,separation:-600}});
  expect(left.boostCount).toBe(1);
});
worldTest('slipstream boost is capped finite paused and cancelled by brake hit road departure and reset',()=>{
  const boost=advanceSlipstream(charged(),{...input,step:31,steering:1,target:{...target,separation:600}});
  const paused=advanceSlipstream(boost,{...input,step:32,paused:true,target:null});expect(paused.boostTicks).toBe(90);expect(paused.extraSpeed).toBe(20);
  for(const change of [{brake:true},{throttle:false},{blocked:true},{impactCount:1}]){
    const stopped=advanceSlipstream(boost,{...input,step:32,target:null,...change});
    expect(stopped.extraSpeed).toBe(0);expect(stopped.boostTicks).toBe(0);expect(stopped.cooldownTicks).toBe(120);
  }
  expect(advanceSlipstream(boost,{...input,step:32,raceEpoch:2,target:null}).boostCount).toBe(0);
  let end=boost;
  for(let step=32;step<=121;step++){end=advanceSlipstream(end,{...input,step,target:null});expect(end.extraSpeed<=20).toBe(true);}
  expect(end.extraSpeed).toBe(0);expect(end.boostTicks).toBe(0);expect(end.cooldownTicks).toBe(120);
});
worldTest('slipstream top speed boost changes the one swept route movement without widening legacy speed',()=>{
  const source={legacySpeed:200,gear:1,steering:0,lateral:0,distance:45000,playing:true,manual:false};
  const controls={throttle:true,brake:false,left:false,right:false,up:false,down:false};
  const normal=prepareRoutePlayerTick(source,resetTerrainDriver(),resetRouteCrashRecovery(1),controls,DT,data());
  const boost=prepareRoutePlayerTick(source,resetTerrainDriver(),resetRouteCrashRecovery(1),controls,DT,data(),20);
  expect(boost.driving.legacySpeed).toBe(200);expect(boost.driving.distance-normal.driving.distance).toBe(20);
  const finished=finishRoutePlayerTick(boost,data(),null);
  expect(finished.motion!.z1-finished.motion!.z0).toBe(220);
});
worldTest('slipstream pipeline applies the same extra movement to route intent and collision commit then brakes cleanly',async({world,step})=>{
  await step(1);const owner=world.entities(RouteDriver)[0]!,route=world.get(owner,RouteDriver),race=world.resource(RaceState);
  world.setResource(RaceState,{phase:1,countdownTicks:0,controlMode:1,lastPublishedPlaying:true,remainingTicks:9600});
  world.setResource(DrivingState,{active:true,playing:true,legacySpeed:200,gear:1,steering:0,lateral:0,previousLateral:0});
  world.setResource(DrivingInput,{keyboard:1});
  const raw=hydrateRouteTrafficPool(world.get(owner,TrafficPool),world.get(owner,RouteTrafficCoordinates),
    {mapId:route.mapId,routeEpoch:route.routeEpoch,mapEpoch:route.mapEpoch},data());
  raw.parked=raw.parked.map(()=>1);
  const packed=packRouteTrafficPool(raw,{mapId:route.mapId,routeEpoch:route.routeEpoch,mapEpoch:route.mapEpoch},data());
  world.insert(owner,TrafficPool,packed.pool);world.insert(owner,RouteTrafficCoordinates,packed.coordinates);
  world.setResource(SlipstreamState,{...emptySlipstream(race.raceEpoch,route.mapEpoch,raw.epoch),lastStep:1,boostTicks:60,extraSpeed:20});
  const before=route.camera;await step(1);
  expect(world.resource(DrivingState).distance-before).toBe(220);
  expect(world.resource(DrivingState).legacySpeed).toBe(200);expect(world.resource(SlipstreamState).extraSpeed).toBe(20);
  world.setResource(DrivingInput,{keyboard:2});const camera=world.get(owner,RouteDriver).camera;await step(1);
  expect(world.resource(SlipstreamState).extraSpeed).toBe(0);expect(world.resource(DrivingState).distance-camera<200).toBe(true);
},{scene:'scenes/original-race.scene.json'});
