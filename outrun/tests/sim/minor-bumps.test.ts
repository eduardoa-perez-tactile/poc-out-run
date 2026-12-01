import {worldTest,expect,type WorldTestContext} from '@gameengine/test';
import {math} from '@gameengine/runtime';
import {RouteDriver,RouteTrafficCoordinates,DrivingState,TerrainDriver,CrashDriver,CollisionDriver,TrafficPool} from '../../src/schema.gen.ts';
import {isMinorCollision,minorBumpSpeed,heavyImpactSpeed} from '../../src/sim/collision-response.ts';
import {PLAYER_COLLIDER,collisionTrafficHull} from '../../src/sim/collision-metadata.ts';
import type {CollisionContact} from '../../src/sim/collision-contacts.ts';
import {originalRouteSources} from '../../src/content/route-boot.ts';
import {commitRouteActors,type RouteActorSnapshot} from '../../src/sim/route-transaction.ts';
import {prepareRoutePlayerTick,finishRoutePlayerTick} from '../../src/sim/route-driving-math.ts';
import {hydrateRouteTrafficPool,packRouteTrafficPool} from '../../src/sim/route-traffic-state.ts';
import {hasNewCrashImpact} from '../../src/sim/crash-lifecycle.ts';
import {evaluateRouteCollisionDriver} from '../../src/sim/route-collision-contacts.ts';

const q=math.fround,DT=q(1/60),GAS={throttle:true,brake:false,left:false,right:false,up:false,down:false};
function contact(kind:'traffic'|'roadside'='traffic',x=0):CollisionContact {
  return {kind,mapId:1,id:0,epoch:1,generation:1,slot:0,witness:{toi:0,stage:'continuous',a:{x,z:45702},b:{x:0,z:45702}}};
}
worldTest('collision.bump low speed taps and small relative traffic speeds keep momentum',()=>{
  expect(isMinorCollision(contact('roadside'),30)).toBe(true);
  expect(isMinorCollision(contact('roadside'),31)).toBe(false);
  expect(isMinorCollision(contact(),150,120)).toBe(true);
  expect(isMinorCollision(contact(),200,100)).toBe(false);
  expect(minorBumpSpeed(20)).toBe(17);expect(minorBumpSpeed(200)).toBe(185);
  expect(minorBumpSpeed(0)).toBe(0);
});
worldTest('collision.bump grazing traffic contact avoids a spin while central fast hits stay hard',()=>{
  const width=q(PLAYER_COLLIDER.halfWidth+collisionTrafficHull(1).halfWidth);
  expect(isMinorCollision(contact('traffic',q(width*q(.85))),200,100)).toBe(true);
  expect(isMinorCollision(contact('traffic',q(width*q(.5))),200,100)).toBe(false);
  expect(isMinorCollision(contact('roadside',q(width*q(.9))),200)).toBe(false);
});
async function fixture(ctx:WorldTestContext,speed:number,trafficSpeed:number,lateralSeparation=0){
  await ctx.step(1);const owner=ctx.world.entities(RouteDriver)[0]!;
  const before:RouteActorSnapshot={route:ctx.world.get(owner,RouteDriver),coordinates:ctx.world.get(owner,RouteTrafficCoordinates),
    driving:ctx.world.resource(DrivingState),terrain:ctx.world.get(owner,TerrainDriver),crash:ctx.world.get(owner,CrashDriver),
    collision:ctx.world.get(owner,CollisionDriver),pool:ctx.world.get(owner,TrafficPool)};
  const data=originalRouteSources().get(1,0),identity={mapId:1,routeEpoch:before.route.routeEpoch,mapEpoch:before.route.mapEpoch};
  before.driving={...before.driving,active:true,playing:true,legacySpeed:speed,gear:1,steering:0,lateral:0};
  const raw=hydrateRouteTrafficPool(before.pool,before.coordinates,identity,data);
  raw.parked=raw.parked.map(()=>1);raw.parked[0]=0;raw.active[0]=1;raw.ai[0]=1;raw.side[0]=0;
  raw.z[0]=before.driving.distance+702;raw.previousZ[0]=raw.z[0]!;
  raw.offset[0]=q(lateralSeparation/1600);raw.previousOffset[0]=raw.offset[0]!;raw.speed[0]=trafficSpeed;
  const packed=packRouteTrafficPool(raw,identity,data);before.pool=packed.pool;before.coordinates=packed.coordinates;
  const prepared=prepareRoutePlayerTick(before.driving,before.terrain,before.crash,GAS,DT,data),step=10;
  before.route={...before.route,pending:true,pendingStep:step,pendingReset:false,pendingHandoff:false,
    pendingFromMapId:1,pendingFromGradient:0,pendingOldMapEpoch:before.route.mapEpoch,pendingPreviousCamera:before.driving.distance,
    pendingOutgoingCamera:prepared.driving.distance,pendingRawCamera:prepared.unwrappedCamera,camera:prepared.driving.distance};
  const result=commitRouteActors(before,GAS,originalRouteSources(),DT,step,{range:lo=>lo});
  return {before,result,prepared,physical:finishRoutePlayerTick(prepared,data,null),step};
}
worldTest('collision.bump route contact consumes once without recovery and preserves steering gear and movement',async ctx=>{
  const {before,result,physical,step}=await fixture(ctx,120,120);
  expect(result.hit?.kind).toBe(2);expect(result.hit!.impactSpeed).toBe(physical.driving.legacySpeed);
  expect(result.collision.acceptedCount).toBe(before.collision.acceptedCount+1);
  expect(result.crash.consumedAcceptedCount).toBe(result.collision.acceptedCount);
  expect(result.crash.phase).toBe(0);expect(result.crash.pendingStep).toBe(0);expect(result.collision.locked).toBe(false);
  expect(result.driving.legacySpeed).toBe(minorBumpSpeed(physical.driving.legacySpeed,result.bumpStrength));
  expect(result.driving.distance).toBe(physical.driving.distance);expect(result.driving.lateral).toBe(physical.driving.lateral);
  expect(result.driving.steering).toBe(physical.driving.steering);expect(result.driving.gear).toBe(physical.driving.gear);
  expect(result.terrain.recentering).toBe(false);
  expect(hasNewCrashImpact(result.crash,result.collision.acceptedCount,step,1,false,true)).toBe(false);
  const next=prepareRoutePlayerTick(result.driving,result.terrain,result.crash,{...GAS,left:true},DT,originalRouteSources().get(1,0));
  expect(next.mode).toBe('ordinary');expect(next.driving.steering<0).toBe(true);expect(next.driving.legacySpeed>result.driving.legacySpeed).toBe(true);
  const continued={...result,route:{...result.route,pending:true,pendingStep:step+1,pendingPreviousCamera:result.driving.distance,
    pendingOutgoingCamera:next.driving.distance,pendingRawCamera:next.unwrappedCamera,camera:next.driving.distance}};
  const again=commitRouteActors(continued,{...GAS,left:true},originalRouteSources(),DT,step+1,{range:lo=>lo});
  expect(again.hit).toBe(null);expect(again.collision.acceptedCount).toBe(result.collision.acceptedCount);
  expect(again.crash.phase).toBe(0);expect(again.driving.legacySpeed>result.driving.legacySpeed).toBe(true);
},{scene:'scenes/original-route-sim.scene.json'});
worldTest('collision.bump route sideswipe and heavy central traffic both remain playable',async ctx=>{
  const width=q(PLAYER_COLLIDER.halfWidth+collisionTrafficHull(1).halfWidth);
  const side=await fixture(ctx,200,100,q(width*q(.85)));
  expect(side.result.hit?.kind).toBe(2);expect(side.result.crash.phase).toBe(0);
  expect(side.result.crash.consumedAcceptedCount).toBe(side.result.collision.acceptedCount);
  const hard=await fixture(ctx,200,100);
  expect(hard.result.hit?.kind).toBe(2);expect(hard.result.heavy).toBe(true);expect(hard.result.crash.pendingStep).toBe(0);
  expect(hard.result.driving.legacySpeed).toBe(heavyImpactSpeed(hard.physical.driving.legacySpeed,hard.result.bumpStrength));
  expect(hasNewCrashImpact(hard.result.crash,hard.result.collision.acceptedCount,hard.step,1,false,true)).toBe(false);
},{scene:'scenes/original-route-sim.scene.json'});

worldTest('collision.bump biome handoff keeps old traffic speed after endpoint histories synchronize',async ctx=>{
  const {before}=await fixture(ctx,130,120),data=originalRouteSources().get(1,0);
  const identity={mapId:1,routeEpoch:before.route.routeEpoch,mapEpoch:before.route.mapEpoch};
  const raw=hydrateRouteTrafficPool(before.pool,before.coordinates,identity,data),z=before.driving.distance+702;
  raw.z[0]=z;raw.previousZ[0]=z;
  const trace={kind:'player' as const,z0:z,z1:z,l0:0,ls:0,lc:0,lr:0,lf:0,drift:0,previousGap:0,carryApplied:false};
  const previous={...before.collision,mapId:2};
  const handoff={routeEpoch:before.route.routeEpoch,oldMapId:2,oldMapEpoch:1,mapEpoch:2,candidates:[]};
  const speeds=Array(32).fill(0);speeds[0]=120;
  const close=evaluateRouteCollisionDriver(previous,before.driving,trace,raw,data,20,{mode:'endpoint',handoff,contactSpeeds:speeds});
  expect(close.hit?.kind).toBe(2);expect(close.bump).toBe(true);
  speeds[0]=10;
  const hard=evaluateRouteCollisionDriver(previous,before.driving,trace,raw,data,20,{mode:'endpoint',handoff,contactSpeeds:speeds});
  expect(hard.hit?.kind).toBe(2);expect(hard.bump).toBe(true);expect(hard.heavy).toBe(true);
},{scene:'scenes/original-route-sim.scene.json'});
