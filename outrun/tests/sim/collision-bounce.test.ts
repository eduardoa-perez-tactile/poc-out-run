import {worldTest,expect} from '@gameengine/test';
import {math} from '@gameengine/runtime';
import {CollisionBumpState,RouteDriver,RouteTrafficCoordinates,TrafficPool,TerrainDriver,CrashDriver,
  CollisionDriver,RaceState,DrivingState,DrivingInput} from '../../src/schema.gen.ts';
import {isMinorCollision,collisionBumpStrength,minorBumpSpeed} from '../../src/sim/collision-response.ts';
import {emptyCollisionBump,startCollisionBump,advanceCollisionBump,bumpGraceContact} from '../../src/sim/collision-bump-math.ts';
import {originalRouteSources} from '../../src/content/route-boot.ts';
import {prepareRoutePlayerTick,finishRoutePlayerTick} from '../../src/sim/route-driving-math.ts';
import {resetTerrainDriver} from '../../src/sim/terrain-math.ts';
import {resetRouteCrashRecovery} from '../../src/sim/crash-recovery-math.ts';
import {hydrateRouteTrafficPool,packRouteTrafficPool} from '../../src/sim/route-traffic-state.ts';
import {createEmptyTrafficPool} from '../../src/sim/traffic-math.ts';
import {queryRouteCollisionContacts} from '../../src/sim/route-collision-contacts.ts';
import {validatePlayerMotion} from '../../src/sim/collision-motion.ts';
import type {CollisionContact} from '../../src/sim/collision-contacts.ts';
import type {ContactAcceptedValue} from '../../src/schema.gen.ts';

const q=math.fround,DT=q(1/60),data=()=>originalRouteSources().get(1,0);
const contact:CollisionContact={kind:'traffic',mapId:1,id:0,epoch:1,generation:1,slot:0,
  witness:{toi:.5,stage:'continuous',a:{x:0,z:45750},b:{x:-384,z:45900}}};
const hit:ContactAcceptedValue={kind:2,mapId:1,id:0,epoch:1,generation:1,slot:0,toi:.5,stage:0,
  playerX:0,playerZ:45750,otherX:-384,otherZ:45900,impactSpeed:200,handlingCap:200,collisionDir:-.24,curve:0};
const tick={step:2,raceEpoch:1,mapEpoch:1,admitted:true,paused:false,blocked:false};
const controls={throttle:true,brake:false,left:false,right:true,up:false,down:false};
worldTest('collision.bump glancing clips and faster rear traffic stay controllable while central fast hits remain distinguishable',()=>{
  expect(isMinorCollision(contact,200,100)).toBe(true);
  const central={...contact,witness:{...contact.witness,b:{x:0,z:45900}}};
  expect(isMinorCollision(central,200,100)).toBe(false);
  expect(isMinorCollision(central,200,180)).toBe(true);
  expect(isMinorCollision(central,100,160)).toBe(true);
  expect(isMinorCollision({...central,kind:'roadside'},200)).toBe(false);
  expect(collisionBumpStrength(200,190)<collisionBumpStrength(200,100)).toBe(true);
  expect(collisionBumpStrength(100,160)).toBe(q(.35));
  expect(minorBumpSpeed(200,collisionBumpStrength(200,190))>193).toBe(true);
  expect(minorBumpSpeed(200)).toBe(185);
});
worldTest('collision.bump impulse separates away briefly with pause freeze lifetime grace and lifecycle cancellation',()=>{
  const bump=startCollisionBump(emptyCollisionBump(1,1),hit,7,1,-1,.9);
  expect(bump.direction).toBe(1);expect(bump.impactCount).toBe(7);
  const left=startCollisionBump(emptyCollisionBump(1,1),{...hit,otherX:384},8,1,1,.9);
  expect(left.direction).toBe(-1);
  const paused=advanceCollisionBump(bump,{...tick,paused:true});
  expect([paused.delta,paused.ticks,paused.graceTicks]).toEqual([bump.delta,bump.ticks,bump.graceTicks]);
  let next=bump,total=0;
  for(let step=2;step<=25;step++){next=advanceCollisionBump(next,{...tick,step});total+=next.delta;}
  expect(total>.06&&total<.08).toBe(true);expect(next.delta).toBe(0);expect(next.ticks).toBe(0);
  expect(bumpGraceContact(next)).toBe(undefined);
  for(const change of [{raceEpoch:2},{mapEpoch:2},{blocked:true},{admitted:false}]){
    const stopped=advanceCollisionBump(bump,{...tick,...change});
    expect([stopped.delta,stopped.ticks,stopped.graceTicks]).toEqual([0,0,0]);
  }
});
worldTest('collision.impact heavy same-car grace freezes paused and expires after eighteen active ticks',()=>{
  const heavy=startCollisionBump(emptyCollisionBump(1,1),hit,7,1,-1,1,true);
  expect(heavy.graceTicks).toBe(18);
  expect(advanceCollisionBump(heavy,{...tick,paused:true}).graceTicks).toBe(18);
  let protectedState=heavy;
  for(let step=2;step<=18;step++)protectedState=advanceCollisionBump(protectedState,{...tick,step});
  expect(protectedState.graceTicks).toBe(1);
  const source={legacySpeed:200,gear:1,steering:0,lateral:0,distance:45000,playing:true,manual:false};
  const result=finishRoutePlayerTick(prepareRoutePlayerTick(source,resetTerrainDriver(),resetRouteCrashRecovery(1),controls,DT,data()),data(),null);
  const trace={kind:'player' as const,...result.motion!};
  const pool={...createEmptyTrafficPool(),initialized:true,epoch:1};
  pool.generation=pool.generation.map((_,slot)=>slot<20?1:0);pool.parked=pool.parked.map(()=>1);
  pool.parked[0]=0;pool.active[0]=1;pool.z[0]=46022;pool.previousZ[0]=45922;
  pool.offset[0]=pool.previousOffset[0]=-.24;
  // An empty ledger represents the strict separation that permits recontact.
  expect(queryRouteCollisionContacts(trace,pool,data(),[],{mode:'sweep',graceContact:bumpGraceContact(protectedState)}).contact).toBe(null);
  const expired=advanceCollisionBump(protectedState,{...tick,step:19});
  expect(bumpGraceContact(expired)).toBe(undefined);
  expect(queryRouteCollisionContacts(trace,pool,data(),[],{mode:'sweep',graceContact:bumpGraceContact(expired)}).contact?.slot).toBe(0);
});
worldTest('collision.bump grace protects only the accepted old car life and swept boost slide bounce movement closes',()=>{
  const terrain=resetTerrainDriver(),source={legacySpeed:200,gear:1,steering:0,lateral:0,distance:45000,playing:true,manual:false};
  const prepared=prepareRoutePlayerTick(source,terrain,resetRouteCrashRecovery(1),controls,DT,data(),20,.004,.012);
  const result=finishRoutePlayerTick(prepared,data(),null),trace={kind:'player' as const,...result.motion!};
  validatePlayerMotion(trace,data());expect(trace.z1-trace.z0).toBe(220);
  expect(trace.ls).toBe(q(q(q(.3*DT)+q(.004))+q(.012)));
  const pool={...createEmptyTrafficPool(),initialized:true,epoch:1};
  pool.generation=pool.generation.map((_,slot)=>slot<20?1:0);pool.parked=pool.parked.map(()=>1);
  for(const slot of [0,1]){pool.parked[slot]=0;pool.active[slot]=1;pool.z[slot]=46022;pool.previousZ[slot]=45922;
    pool.offset[slot]=pool.previousOffset[slot]=slot===0?-.24:.24;}
  const grace={kind:'traffic' as const,mapId:1,id:0,epoch:1,generation:1};
  expect(queryRouteCollisionContacts(trace,pool,data(),[],{mode:'sweep'}).contact?.slot).toBe(0);
  expect(queryRouteCollisionContacts(trace,pool,data(),[],{mode:'sweep',graceContact:grace}).contact?.slot).toBe(1);
  pool.parked[1]=1;
  const protectedHit=queryRouteCollisionContacts(trace,pool,data(),[],{mode:'sweep',graceContact:grace});
  expect(protectedHit.contact).toBe(null);expect(protectedHit.eligibilityMask&1).toBe(0);
  pool.z[0]=pool.previousZ[0]=50000;
  const separated=queryRouteCollisionContacts(trace,pool,data(),[],{mode:'sweep',graceContact:grace});
  expect(separated.contact).toBe(null);expect(separated.eligibilityMask&1).toBe(0);
  pool.z[0]=46022;pool.previousZ[0]=45922;pool.generation[0]=2;
  expect(queryRouteCollisionContacts(trace,pool,data(),[],{mode:'sweep',graceContact:grace}).contact?.slot).toBe(0);
});
worldTest('collision.bump actual race grazing rear contact preserves its longitudinal normal and steering',async({world,step})=>{
  await step(1);
  const owner=world.entities(RouteDriver)[0]!,route=world.get(owner,RouteDriver),race=world.resource(RaceState),map=data();
  world.setResource(RaceState,{phase:1,countdownTicks:0,controlMode:1,lastPublishedPlaying:true,remainingTicks:9600});
  world.setResource(DrivingState,{active:true,playing:true,legacySpeed:200,gear:1,steering:0,lateral:0,previousLateral:0});
  world.setResource(DrivingInput,{keyboard:1});
  const identity={mapId:route.mapId,routeEpoch:route.routeEpoch,mapEpoch:route.mapEpoch};
  const raw=hydrateRouteTrafficPool(world.get(owner,TrafficPool),world.get(owner,RouteTrafficCoordinates),identity,map);
  raw.active=raw.active.map(()=>0);raw.parked=raw.parked.map(()=>1);
  raw.parked[0]=0;raw.active[0]=1;raw.z[0]=raw.previousZ[0]=route.camera+702+220;
  raw.offset[0]=raw.previousOffset[0]=q(-.24);raw.speed[0]=100;raw.side[0]=0;raw.ai[0]=1;
  const packed=packRouteTrafficPool(raw,identity,map);
  world.insert(owner,TrafficPool,packed.pool);world.insert(owner,RouteTrafficCoordinates,packed.coordinates);
  await step(1);
  const bump=world.resource(CollisionBumpState);
  expect(bump.ticks>0&&bump.direction===-1).toBe(true);
  expect(bump.contactAxis).toBe(1);expect(bump.delta).toBe(0);
  expect(bump.mapEpoch).toBe(world.get(owner,RouteDriver).mapEpoch);
  expect(world.get(owner,CrashDriver).phase).toBe(0);
  const driving=world.resource(DrivingState),terrain=world.get(owner,TerrainDriver),crash=world.get(owner,CrashDriver);
  world.setResource(DrivingInput,{keyboard:9});await step(1);
  const current=world.resource(CollisionBumpState),collision=world.get(owner,CollisionDriver);
  const ordinary=prepareRoutePlayerTick(driving,terrain,crash,controls,DT,map);
  expect(Math.abs(collision.ls-q(ordinary.driving.lateral+current.delta))<1e-7).toBe(true);
  expect(collision.acceptedCount).toBe(bump.impactCount);expect(world.get(owner,CrashDriver).phase).toBe(0);
  expect(world.resource(DrivingState).steering>0).toBe(true);
},{scene:'scenes/original-race.scene.json'});
