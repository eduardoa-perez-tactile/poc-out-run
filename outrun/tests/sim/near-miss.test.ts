import {worldTest,expect} from '@gameengine/test';
import {math} from '@gameengine/runtime';
import {RouteDriver,RouteTrafficCoordinates,DrivingState,TerrainDriver,CrashDriver,CollisionDriver,TrafficPool,RaceState,NearMissCombo,NearMissFeed} from '../../src/schema.gen.ts';
import {nearMissCandidates,eligibleNearMisses,advanceNearMissCombo,emptyNearMissCombo,type NearMissComboInput} from '../../src/sim/near-miss-math.ts';
import {createEmptyTrafficPool} from '../../src/sim/traffic-math.ts';
import {PLAYER_COLLIDER,collisionTrafficHull} from '../../src/sim/collision-metadata.ts';
import {originalRouteSources} from '../../src/content/route-boot.ts';
import {hydrateRouteTrafficPool,packRouteTrafficPool} from '../../src/sim/route-traffic-state.ts';
import {prepareRoutePlayerTick} from '../../src/sim/route-driving-math.ts';
import {commitRouteActors,type RouteActorSnapshot} from '../../src/sim/route-transaction.ts';
import {createRaceFlow,admitRaceTick,finishRaceTick,sourceDrivingScore,RacePhase,type RaceObservation} from '../../src/sim/race-flow-math.ts';

const q=math.fround,DT=q(1/60),data=()=>originalRouteSources().get(1,0);
const award={epoch:1,slot:0,generation:1,points:20000};
function closePass(clearance=80){
  const pool={...createEmptyTrafficPool(),mapId:1,epoch:1,population:9};
  pool.generation[0]=1;pool.z[0]=45822;pool.previousZ[0]=45722;pool.parked[0]=0;
  pool.offset[0]=pool.previousOffset[0]=q((PLAYER_COLLIDER.halfWidth+collisionTrafficHull(1).halfWidth+clearance)/1600);
  const player={kind:'player' as const,z0:45702,z1:45902,l0:0,ls:0,lc:0,lr:0,lf:0,drift:0,previousGap:0,carryApplied:false};
  return {pool,player};
}
worldTest('near.miss geometry requires a close forward eligible crossing without contact or jump',()=>{
  const {pool,player}=closePass();
  const near=nearMissCandidates(player,pool,[award,award],data(),200);
  expect(near.length).toBe(1);expect(near[0]!.side).toBe(1);
  expect(eligibleNearMisses(near,[award]).length).toBe(1);expect(eligibleNearMisses(near,[]).length).toBe(0);
  for(const clearance of [-1,0,161,500]){const sample=closePass(clearance);expect(nearMissCandidates(sample.player,sample.pool,[award],data(),200).length).toBe(0);}
  expect(nearMissCandidates(player,pool,[award],data(),59).length).toBe(0);
  expect(nearMissCandidates(player,pool,[award],data(),200,true).length).toBe(0);
  expect(nearMissCandidates({...player,z1:player.z0},pool,[award],data(),200).length).toBe(0);
  expect(nearMissCandidates({...player,carryApplied:true,lc:.1},pool,[award],data(),200).length).toBe(0);
  pool.passed[0]=1;expect(nearMissCandidates(player,pool,[award],data(),200).length).toBe(0);
});
worldTest('near.miss right road constant gap carry flag still permits a genuine close pass',()=>{
  const content=data(),index=content.segments.findIndex((row,i)=>row.gap>0&&content.segments[i+1]?.gap===row.gap&&content.segments[i+2]?.gap===row.gap);
  expect(index>=0).toBe(true);
  const {pool,player}=closePass(),start=index*150+2,gap=content.segments[index]!.gap;
  const lateral=q(gap/1600);
  Object.assign(player,{z0:start,z1:start+200,l0:lateral,ls:lateral,lc:lateral,lr:lateral,lf:lateral,previousGap:gap,carryApplied:true});
  pool.previousZ[0]=start+20;pool.z[0]=start+120;pool.side[0]=1;
  expect(nearMissCandidates(player,pool,[award],content,200).length).toBe(1);
});

const input:NearMissComboInput={step:1,raceEpoch:1,active:true,paused:false,crashPhase:0,impactCount:0,clean:true,count:1,side:1};
worldTest('near.miss combo awards once grows capped bonus multiplier and decays between passes',()=>{
  let state=advanceNearMissCombo(emptyNearMissCombo(),input);
  expect(state.chain).toBe(1);expect(state.bonusPoints).toBe(10000);
  expect(advanceNearMissCombo(state,input)).toEqual(state);
  for(let step=2;step<=10;step++)state=advanceNearMissCombo(state,{...input,step});
  expect(state.multiplier).toBe(5);expect(state.chain).toBe(8);expect(state.totalEvents).toBe(10);
  const penalty=advanceNearMissCombo(state,{...input,step:11,impactCount:1,count:0});
  expect(penalty.chain).toBe(4);expect(penalty.multiplier).toBe(3);
  const old=state.chain;
  for(let step=11;step<=370;step++)state=advanceNearMissCombo(state,{...input,step,count:0});
  expect(state.chain).toBe(old-1);expect(state.idleTicks).toBe(360);expect(state.bonusPoints).toBe(0);
});
worldTest('near.miss combo freezes pause resets race and penalizes minor versus full crashes',()=>{
  let state=emptyNearMissCombo();
  for(let step=1;step<=6;step++)state=advanceNearMissCombo(state,{...input,step});
  const paused=advanceNearMissCombo(state,{...input,step:7,paused:true,count:0});
  expect(paused.chain).toBe(state.chain);expect(paused.idleTicks).toBe(state.idleTicks);
  const minor=advanceNearMissCombo(paused,{...input,step:8,impactCount:1,count:1});
  expect(minor.chain).toBe(3);expect(minor.bonusPoints).toBe(0);expect(minor.idleTicks>=30).toBe(true);
  const full=advanceNearMissCombo(minor,{...input,step:9,impactCount:2,crashPhase:1});
  expect(full.chain).toBe(0);expect(full.multiplier).toBe(1);
  const reset=advanceNearMissCombo(full,{...input,step:10,raceEpoch:2,count:0});
  expect(reset.chain).toBe(0);expect(reset.totalEvents).toBe(0);
});

worldTest('near.miss real route pass uses old life then adds current tick score bonus exactly once',async ctx=>{
  await ctx.step(1);const owner=ctx.world.entities(RouteDriver)[0]!;
  const before:RouteActorSnapshot={route:ctx.world.get(owner,RouteDriver),coordinates:ctx.world.get(owner,RouteTrafficCoordinates),
    driving:ctx.world.resource(DrivingState),terrain:ctx.world.get(owner,TerrainDriver),crash:ctx.world.get(owner,CrashDriver),
    collision:ctx.world.get(owner,CollisionDriver),pool:ctx.world.get(owner,TrafficPool)};
  before.driving={...before.driving,active:true,playing:true,legacySpeed:200,gear:1,steering:0,lateral:0};
  const content=data(),identity={mapId:1,routeEpoch:before.route.routeEpoch,mapEpoch:before.route.mapEpoch};
  const raw=hydrateRouteTrafficPool(before.pool,before.coordinates,identity,content);
  raw.parked=raw.parked.map(()=>1);raw.parked[0]=0;raw.active[0]=1;raw.ai[0]=1;raw.side[0]=0;raw.passed[0]=0;
  raw.z[0]=raw.previousZ[0]=before.driving.distance+722;raw.speed[0]=100;
  raw.offset[0]=raw.previousOffset[0]=q((PLAYER_COLLIDER.halfWidth+collisionTrafficHull(1).halfWidth+80)/1600);
  const oldGeneration=raw.generation[0]!,packed=packRouteTrafficPool(raw,identity,content);
  before.pool=packed.pool;before.coordinates=packed.coordinates;
  const gas={throttle:true,brake:false,left:false,right:false,up:false,down:false},prepared=prepareRoutePlayerTick(before.driving,before.terrain,before.crash,gas,DT,content),step=10;
  before.route={...before.route,pending:true,pendingStep:step,pendingReset:false,pendingHandoff:false,
    pendingFromMapId:1,pendingFromGradient:0,pendingOldMapEpoch:before.route.mapEpoch,pendingPreviousCamera:before.driving.distance,
    pendingOutgoingCamera:prepared.driving.distance,pendingRawCamera:prepared.unwrappedCamera,camera:prepared.driving.distance};
  const result=commitRouteActors(before,gas,originalRouteSources(),DT,step,{range:lo=>lo});
  expect(result.hit).toBe(null);expect(result.awards.length).toBe(1);expect(result.nearMisses!.length).toBe(1);
  expect(result.nearMisses![0]!.generation).toBe(oldGeneration);
  const combo=advanceNearMissCombo(emptyNearMissCombo(),{...input,step,count:result.nearMisses!.length});
  const config={mapTimeSeconds:160,difficulty:1 as const,population:20 as const};
  const race={...createRaceFlow(config,1,1),phase:RacePhase.Racing,countdownTicks:0};
  const admission=admitRaceTick(race,{step,pauseToggle:false,restart:false},config);
  const observation:RaceObservation={routeEpoch:1,mapId:1,playerRow:301,crashPhase:0,legacySpeed:200,leftEffect:0,rightEffect:0,
    checkpointCount:0,checkpointStep:0,checkpointBonusSeconds:0,passAwardCount:1,passAwardStep:step,passAwardAmount:20000,arrivalCount:0,arrivalStep:0};
  const source=finishRaceTick(admission,observation),boosted=finishRaceTick(admission,{...observation,nearMissBonus:combo.bonusPoints});
  expect(boosted.score-source.score).toBe(10000);
  const goal={...observation,mapId:16,arrivalCount:1,arrivalStep:step};
  expect(finishRaceTick(admission,{...goal,nearMissBonus:10000}).finishScore-finishRaceTick(admission,goal).finishScore).toBe(10000);
  const following=advanceNearMissCombo(combo,{...input,step:step+1,count:0});expect(following.bonusPoints).toBe(0);
  const next=admitRaceTick(boosted,{step:step+1,pauseToggle:false,restart:false},config);
  const once=finishRaceTick(next,{...observation,nearMissBonus:following.bonusPoints});
  const control=finishRaceTick(next,observation);expect(once.score).toBe(control.score);
},{scene:'scenes/original-route-sim.scene.json'});

worldTest('near.miss.pipeline actual traffic feed and combo system credit score once',async({world,step})=>{
  await step(1);
  const owner=world.entities(RouteDriver)[0]!,route=world.get(owner,RouteDriver),race=world.resource(RaceState);
  world.setResource(RaceState,{phase:RacePhase.Racing,countdownTicks:0,controlMode:1,lastPublishedPlaying:true,remainingTicks:9600});
  world.setResource(DrivingState,{active:true,playing:true,legacySpeed:200,gear:1,steering:0,lateral:0,previousLateral:0});
  const content=data(),identity={mapId:1,routeEpoch:route.routeEpoch,mapEpoch:route.mapEpoch};
  const raw=hydrateRouteTrafficPool(world.get(owner,TrafficPool),world.get(owner,RouteTrafficCoordinates),identity,content);
  raw.parked=raw.parked.map(()=>1);raw.parked[0]=0;raw.active[0]=1;raw.ai[0]=1;raw.side[0]=0;raw.passed[0]=0;
  raw.z[0]=raw.previousZ[0]=route.camera+722;raw.speed[0]=100;
  raw.offset[0]=raw.previousOffset[0]=q((PLAYER_COLLIDER.halfWidth+collisionTrafficHull(1).halfWidth+80)/1600);
  const packed=packRouteTrafficPool(raw,identity,content);
  world.insert(owner,TrafficPool,packed.pool);world.insert(owner,RouteTrafficCoordinates,packed.coordinates);
  await step(1);
  const combo=world.resource(NearMissCombo),feed=world.resource(NearMissFeed),scored=world.resource(RaceState);
  const driving=world.resource(DrivingState),terrain=world.get(owner,TerrainDriver);
  expect(combo.totalEvents).toBe(1);expect(combo.bonusPoints).toBe(10000);expect(feed.count).toBe(1);
  expect(feed.step).toBe(scored.admittedStep);expect(combo.bonusStep).toBe(feed.step);
  expect(scored.score).toBe(sourceDrivingScore(race.score+20000+10000,driving.legacySpeed,terrain.leftEffect,terrain.rightEffect));
  await step(1);
  const again=world.resource(NearMissCombo),nextDriving=world.resource(DrivingState),nextTerrain=world.get(owner,TerrainDriver);
  expect(again.totalEvents).toBe(1);expect(again.bonusPoints).toBe(0);expect(world.resource(NearMissFeed).count).toBe(0);
  expect(world.resource(RaceState).score).toBe(sourceDrivingScore(scored.score,nextDriving.legacySpeed,nextTerrain.leftEffect,nextTerrain.rightEffect));
},{scene:'scenes/original-race.scene.json'});
