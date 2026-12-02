import {worldTest,expect,type WorldTestContext} from '@gameengine/test';
import {math} from '@gameengine/runtime';
import {RouteDriver,RouteTrafficCoordinates,TrafficPool,TerrainDriver,CrashDriver,CollisionDriver,DrivingState} from '../../src/schema.gen.ts';
import {PLAYER_COLLIDER,collisionTrafficHull} from '../../src/sim/collision-metadata.ts';
import {resolveRouteTrafficContacts,trafficContactNormal} from '../../src/sim/contact-resolution.ts';
import {routeCollisionPose,sweptRouteContact} from '../../src/sim/route-collision-motion.ts';
import type {CollisionPlayerMotion} from '../../src/sim/collision-motion.ts';
import {createEmptyTrafficPool} from '../../src/sim/traffic-math.ts';
import {originalRouteSources} from '../../src/content/route-boot.ts';
import {hydrateRouteTrafficPool,packRouteTrafficPool} from '../../src/sim/route-traffic-state.ts';
import {prepareRoutePlayerTick} from '../../src/sim/route-driving-math.ts';
import {commitRouteActors,type RouteActorSnapshot} from '../../src/sim/route-transaction.ts';
import type {DrivingControls} from '../../src/sim/driving-math.ts';
import {queryRouteCollisionContacts} from '../../src/sim/route-collision-contacts.ts';
import type {CollisionLedger} from '../../src/sim/collision-contacts.ts';

const q=math.fround,DT=q(1/60),data=()=>originalRouteSources().get(1,0),rng={range:(lo:number)=>lo};
const gas:DrivingControls={throttle:true,brake:false,left:false,right:false,up:false,down:false};
const trace=(z0=45000,z1=45200,l0=0,ls=0):CollisionPlayerMotion=>({kind:'player',z0,z1,l0,ls,lc:ls,lr:ls,lf:ls,drift:0,carryApplied:false,previousGap:0});
function pool(z0:number,z1:number,offset=0){
  const p={...createEmptyTrafficPool(),initialized:true,epoch:1};p.parked=p.parked.map(()=>1);
  p.generation=p.generation.map((_,slot)=>slot<20?1:0);p.parked[0]=0;p.active[0]=1;
  p.previousZ[0]=z0;p.z[0]=z1;p.previousOffset[0]=p.offset[0]=offset;p.speed[0]=100;p.ai[0]=1;return p;
}
worldTest('collision.contact rear constraints prevent tunnelling without changing player motion or NPC start history',()=>{
  const player=trace(45000,45800),p=pool(45220,45400),before=JSON.stringify(player),start=p.previousZ[0];
  const npc={kind:'traffic' as const,z0:p.previousZ[0]!,z1:p.z[0]!,offset0:0,offset1:0,side:0 as const};
  const witness=sweptRouteContact(player,PLAYER_COLLIDER,npc,collisionTrafficHull(1),data())!;
  expect(trafficContactNormal(witness,player,p,0,data())).toEqual({axis:1,direction:-1});
  const resolved=resolveRouteTrafficContacts(player,p,data());
  expect(resolved.resolved).toBe(1);expect(p.z[0]!-player.z1>=152).toBe(true);
  expect(Number.isInteger(p.z[0])).toBe(true);expect(p.previousZ[0]).toBe(start);expect(JSON.stringify(player)).toBe(before);
  // An initial rear overlap also restores ordering, and a protected next tick
  // remains physically solid even though the penalty ledger would suppress it.
  const overlap=pool(45000,45040);resolveRouteTrafficContacts(trace(),overlap,data());
  expect(overlap.z[0]!>=45352).toBe(true);
  overlap.previousZ[0]=overlap.z[0]!;overlap.z[0]=overlap.z[0]!+80;
  resolveRouteTrafficContacts(trace(45200,45320),overlap,data());
  expect(overlap.z[0]!>=45472).toBe(true);
});
worldTest('collision.contact sideswipes separate on the entered face while edges and right-carriageway gaps stay valid',()=>{
  const map=data(),width=q(PLAYER_COLLIDER.halfWidth+collisionTrafficHull(1).halfWidth),offset=q((width+4)/1600);
  const p=pool(45000,45100,offset),player=trace(45000,45100,0,q(.02));
  const npc={kind:'traffic' as const,z0:45000,z1:45100,offset0:offset,offset1:offset,side:0 as const};
  const witness=sweptRouteContact(player,PLAYER_COLLIDER,npc,collisionTrafficHull(1),map)!;
  expect(trafficContactNormal(witness,player,p,0,map)).toEqual({axis:0,direction:-1});
  resolveRouteTrafficContacts(player,p,map);
  expect(q(p.offset[0]!*1600)-q(player.lf*1600)>width).toBe(true);expect(p.previousOffset[0]).toBe(offset);
  const index=map.segments.findIndex((r,i)=>i>400&&r.gap!==map.segments[i+1]?.gap);
  const z0=index*150+140,z1=z0+100,gap0=map.segments[index]!.gap,gap1=map.segments[Math.floor(z1/150)]!.gap;
  const start=q(gap0/1600),steered=q(start+.02),carried=q(steered+q(q(gap1-gap0)/1600));
  const right={...trace(z0,z1,start,steered),lc:carried,lr:carried,lf:carried,previousGap:gap0,carryApplied:true};
  const other=pool(z0,z1,offset);other.side[0]=1;resolveRouteTrafficContacts(right,other,map);
  const final=routeCollisionPose({kind:'traffic',z0:other.previousZ[0]!,z1:other.z[0]!,offset0:other.previousOffset[0]!,offset1:other.offset[0]!,side:1},true,map);
  expect(Math.abs(final.x-routeCollisionPose(right,true,map).x)>width).toBe(true);
  expect(Math.abs(other.offset[0]!)<=.9).toBe(true);
});
worldTest('collision.contact resting skin stays solid without repeat penalties and real separation rearms the lifetime',()=>{
  const p=pool(45152,45252),key={kind:'traffic' as const,mapId:1,id:0,epoch:1,generation:1};
  let ledger:CollisionLedger=[key],camera=45000;
  for(let tick=0;tick<24;tick++){
    p.previousZ[0]=p.z[0]!;p.z[0]=p.z[0]!+100;
    // The pair is resting at a 152-unit gap before each following tick.
    if(tick===0){p.previousZ[0]=camera+152;p.z[0]=p.previousZ[0]!+100;}
    const player=trace(camera,camera+120),query=queryRouteCollisionContacts(player,p,data(),ledger,{mode:'sweep'});
    expect(query.contact).toBe(null);expect(query.ledger.length).toBe(1);ledger=query.ledger;
    resolveRouteTrafficContacts(player,p,data());expect(p.z[0]!-player.z1>=152).toBe(true);camera+=120;
  }
  p.previousZ[0]=p.z[0]!;p.z[0]=p.z[0]!+100;
  const clear=queryRouteCollisionContacts(trace(camera,camera+120,.6,.6),p,data(),ledger,{mode:'sweep'});
  expect(clear.ledger.length).toBe(0);
  p.previousZ[0]=camera+100;p.z[0]=camera+200;
  expect(queryRouteCollisionContacts(trace(camera,camera+120),p,data(),clear.ledger,{mode:'sweep'}).contact?.slot).toBe(0);
});
async function fixture(ctx:WorldTestContext,bumpDelta:number,controls=gas,steering=0){
  await ctx.step(1);const owner=ctx.world.entities(RouteDriver)[0]!;
  const before:RouteActorSnapshot={route:ctx.world.get(owner,RouteDriver),coordinates:ctx.world.get(owner,RouteTrafficCoordinates),
    driving:ctx.world.resource(DrivingState),terrain:ctx.world.get(owner,TerrainDriver),crash:ctx.world.get(owner,CrashDriver),
    collision:ctx.world.get(owner,CollisionDriver),pool:ctx.world.get(owner,TrafficPool),bumpDelta};
  before.driving={...before.driving,active:true,playing:true,legacySpeed:100,gear:1,steering,lateral:0};
  const map=data(),identity={mapId:1,routeEpoch:before.route.routeEpoch,mapEpoch:before.route.mapEpoch};
  const raw=hydrateRouteTrafficPool(before.pool,before.coordinates,identity,map);
  raw.parked=raw.parked.map(()=>1);raw.parked[0]=0;raw.active[0]=1;raw.ai[0]=1;raw.side[0]=0;raw.speed[0]=100;
  raw.z[0]=raw.previousZ[0]=before.driving.distance+702;
  raw.offset[0]=raw.previousOffset[0]=q((PLAYER_COLLIDER.halfWidth+collisionTrafficHull(1).halfWidth+12)/1600);
  const packed=packRouteTrafficPool(raw,identity,map);before.pool=packed.pool;before.coordinates=packed.coordinates;
  const prep=prepareRoutePlayerTick(before.driving,before.terrain,before.crash,controls,DT,map,0,0,bumpDelta);
  before.route={...before.route,pending:true,pendingStep:10,pendingReset:false,pendingHandoff:false,pendingFromMapId:1,pendingFromGradient:0,
    pendingOldMapEpoch:before.route.mapEpoch,pendingPreviousCamera:before.driving.distance,pendingOutgoingCamera:prep.driving.distance,
    pendingRawCamera:prep.unwrappedCamera,camera:prep.driving.distance};
  return {before,result:commitRouteActors(before,controls,originalRouteSources(),DT,10,rng)};
}
worldTest('collision.contact inherited bounce cannot force a new penalty but deliberate steering still accepts contact',async ctx=>{
  const protectedHit=await fixture(ctx,q(.02));
  expect(protectedHit.result.bumpSuppressed).toBe(true);expect(protectedHit.result.hit).toBe(null);
  expect(protectedHit.result.driving.lateral).toBe(0);expect(protectedHit.result.collision.acceptedCount).toBe(protectedHit.before.collision.acceptedCount);
  const deliberate=await fixture(ctx,q(.02),{...gas,right:true},q(100/60));
  expect(deliberate.result.bumpSuppressed).toBe(false);expect(deliberate.result.hit?.kind).toBe(2);
  expect(deliberate.result.contactAxis).toBe(0);expect(deliberate.result.contactDirection).toBe(-1);
},{scene:'scenes/original-route-sim.scene.json'});
