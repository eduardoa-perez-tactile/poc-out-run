import {worldTest,expect} from '@gameengine/test';
import {math} from '@gameengine/runtime';
import {CollisionBumpState,RouteDriver,RouteTrafficCoordinates,TrafficPool,TerrainDriver,CrashDriver,
  CollisionDriver,RaceState,DrivingState,DrivingInput} from '../../src/schema.gen.ts';
import {isMinorCollision,heavyImpactStrength,heavyImpactSpeed,minorBumpSpeed} from '../../src/sim/collision-response.ts';
import {createEmptyTrafficPool,startTrafficImpact,advanceTrafficPool,rebaseTrafficPool,resetTrafficPool,finalizeTrafficPool} from '../../src/sim/traffic-math.ts';
import {originalRouteSources} from '../../src/content/route-boot.ts';
import {hydrateRouteTrafficPool,packRouteTrafficPool} from '../../src/sim/route-traffic-state.ts';
import {prepareRoutePlayerTick} from '../../src/sim/route-driving-math.ts';
import type {CollisionContact} from '../../src/sim/collision-contacts.ts';

const q=math.fround,DT=q(1/60),data=()=>originalRouteSources().get(1,0),rng={range:(lo:number)=>lo};
const player={previousZ:45702,z:45902,previousLateral:0,lateral:0,previousSide:0,side:0,playing:true};
const domain={kind:'source-route' as const,routeEpoch:1,mapEpoch:1};
worldTest('collision.impact heavy traffic loses bounded momentum while light clips and roadside severity stay distinct',()=>{
  const central:CollisionContact={kind:'traffic',mapId:1,id:0,epoch:1,generation:1,slot:0,
    witness:{toi:.5,stage:'continuous',a:{x:0,z:45750},b:{x:0,z:45900}}};
  expect(isMinorCollision(central,200,100)).toBe(false);
  expect(isMinorCollision({...central,kind:'roadside'},200)).toBe(false);
  expect(isMinorCollision({...central,witness:{...central.witness,b:{x:-384,z:45900}}},200,100)).toBe(true);
  const severity=heavyImpactStrength(200,100),speed=heavyImpactSpeed(200,severity);
  expect(speed>=110&&speed<=130).toBe(true);expect(speed<minorBumpSpeed(200,.65)).toBe(true);
  for(const strength of [.85,.9,1]){
    const boosted=heavyImpactSpeed(200,strength,220);
    expect(boosted+1e-5>=220*.55&&boosted<=220*.65+1e-5).toBe(true);
  }
  expect(heavyImpactSpeed(100,.85,220)).toBe(100);
});
worldTest('collision.impact NPC deflection is swept bounded paused and isolated from replacement lifetimes',()=>{
  const pool={...createEmptyTrafficPool(),initialized:true,epoch:1};
  pool.parked=pool.parked.map(()=>1);pool.generation=pool.generation.map((_,slot)=>slot<20?1:0);
  pool.parked[0]=0;pool.active[0]=1;pool.z[0]=pool.previousZ[0]=50000;pool.speed[0]=100;pool.ai[0]=1;
  expect(startTrafficImpact(pool,0,1,1,-1,1,true)).toBe(true);
  expect(pool.speed[0]).toBe(80);expect(pool.offset[0]).toBe(0);expect(pool.previousOffset[0]).toBe(0);
  const pause=advanceTrafficPool(pool,{...player,playing:false},data(),DT,rng,{suppressPass:false,route:domain}).pool;
  expect([pause.impactTicks[0],pause.speed[0],pause.offset[0]]).toEqual([18,80,0]);
  const advanced=advanceTrafficPool(pool,player,data(),DT,rng,{suppressPass:false,route:domain}).pool;
  expect(advanced.z[0]!-advanced.previousZ[0]!).toBe(80);
  expect(advanced.previousOffset[0]).toBe(0);expect(advanced.offset[0]!<0).toBe(true);
  expect(advanced.speed[0]!>80).toBe(true);expect(advanced.impactTicks[0]).toBe(17);
  const identity={mapId:1,routeEpoch:1,mapEpoch:1},packed=packRouteTrafficPool(advanced,identity,data());
  expect(hydrateRouteTrafficPool(packed.pool,packed.coordinates,identity,data()).impactDelta).toEqual(advanced.impactDelta);
  const edge={...pool,offset:pool.offset.slice()};edge.offset[0]=q(-.89);
  const bounded=advanceTrafficPool(edge,player,data(),DT,rng,{suppressPass:false,route:domain}).pool;
  expect(Math.abs(bounded.offset[0]!)<=.9).toBe(true);
  let settled=pool;for(let i=0;i<18;i++)settled=advanceTrafficPool(settled,player,data(),DT,rng,{suppressPass:false,route:domain}).pool;
  expect([settled.impactTicks[0],settled.impactDelta[0],settled.impactRestoreSpeed[0],settled.speed[0]]).toEqual([0,0,0,100]);
  expect(rebaseTrafficPool(pool,1,100,data(),domain).impactTicks[0]).toBe(18);
  expect(rebaseTrafficPool(pool,1,60000,data()).impactTicks[0]).toBe(0);
  const recycled=finalizeTrafficPool({pool,passCandidates:[],recycleSlots:[0],limitZ:data().lastLine*150},0,rng).pool;
  expect(recycled.generation[0]).toBe(2);expect([recycled.impactTicks[0],recycled.impactDelta[0],recycled.impactRestoreSpeed[0]]).toEqual([0,0,0]);
  expect(startTrafficImpact(recycled,0,1,1,-1,1,true)).toBe(false);
  const reset=resetTrafficPool(pool,{mapId:1,population:20,seedLo:1,seedHi:2,originZ:0},player,data(),rng,domain);
  expect(reset.impactTicks.every(value=>value===0)).toBe(true);
});
worldTest('collision.impact actual race heavy contact retains steering and both cars react without crash lock',async({world,step})=>{
  await step(1);
  const owner=world.entities(RouteDriver)[0]!,route=world.get(owner,RouteDriver),map=data();
  world.setResource(RaceState,{phase:1,countdownTicks:0,controlMode:1,lastPublishedPlaying:true,remainingTicks:9600});
  world.setResource(DrivingState,{active:true,playing:true,legacySpeed:200,gear:1,steering:0,lateral:0,previousLateral:0});
  world.setResource(DrivingInput,{keyboard:1});
  const identity={mapId:route.mapId,routeEpoch:route.routeEpoch,mapEpoch:route.mapEpoch};
  const raw=hydrateRouteTrafficPool(world.get(owner,TrafficPool),world.get(owner,RouteTrafficCoordinates),identity,map);
  raw.active=raw.active.map(()=>0);raw.parked=raw.parked.map(()=>1);
  raw.parked[0]=0;raw.active[0]=1;raw.z[0]=raw.previousZ[0]=route.camera+702+220;
  raw.offset[0]=raw.previousOffset[0]=0;raw.speed[0]=100;raw.side[0]=0;raw.ai[0]=1;
  const packed=packRouteTrafficPool(raw,identity,map);
  world.insert(owner,TrafficPool,packed.pool);world.insert(owner,RouteTrafficCoordinates,packed.coordinates);
  await step(1);
  const bump=world.resource(CollisionBumpState),hitPool=world.get(owner,TrafficPool),driving=world.resource(DrivingState);
  expect(bump.heavy).toBe(true);expect(bump.graceTicks).toBe(18);
  expect(bump.contactAxis).toBe(1);expect(bump.delta).toBe(0);
  expect(driving.legacySpeed>=110&&driving.legacySpeed<=130).toBe(true);
  expect([world.get(owner,CrashDriver).phase,world.get(owner,CrashDriver).pendingStep]).toEqual([0,0]);
  expect(hitPool.impactTicks[0]).toBe(18);expect(hitPool.speed[0]!<100).toBe(true);
  expect(hitPool.offset[0]).toBe(0);expect(hitPool.previousOffset[0]).toBe(0);
  const terrain=world.get(owner,TerrainDriver),crash=world.get(owner,CrashDriver);
  world.setResource(DrivingInput,{keyboard:9});await step(1);
  const current=world.resource(CollisionBumpState),collision=world.get(owner,CollisionDriver),npc=world.get(owner,TrafficPool);
  const ordinary=prepareRoutePlayerTick(driving,terrain,crash,{throttle:true,brake:false,left:false,right:true,up:false,down:false},DT,map);
  expect(Math.abs(collision.ls-q(ordinary.driving.lateral+current.delta))<1e-7).toBe(true);
  expect(npc.previousOffset[0]).toBe(0);expect(npc.offset[0]).toBe(0);
  expect(world.resource(DrivingState).steering>0).toBe(true);expect(world.get(owner,CrashDriver).phase).toBe(0);
  expect(collision.acceptedCount).toBe(bump.impactCount);expect(npc.generation[0]).toBe(hitPool.generation[0]);
  world.setResource(RaceState,{phase:8,resumePhase:1});await step(1);
  expect(world.resource(CollisionBumpState).ticks).toBe(current.ticks);
  expect(world.get(owner,TrafficPool).impactTicks[0]).toBe(npc.impactTicks[0]);
},{scene:'scenes/original-race.scene.json'});
