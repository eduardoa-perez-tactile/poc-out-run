import {worldTest,expect,type TestWorld} from '@gameengine/test';
import {RivalEncounter,RaceState,DrivingState,DrivingInput,RouteDriver,TerrainDriver,TrafficPool,RouteTrafficCoordinates,CrashDriver} from '../../src/schema.gen.ts';
import {advanceRival,emptyRival,selectRival,RIVAL_BONUS_POINTS,type RivalInput,type RivalLife} from '../../src/sim/rival-encounter-math.ts';
import {originalRouteSources} from '../../src/content/route-boot.ts';
import {hydrateRouteTrafficPool,packRouteTrafficPool} from '../../src/sim/route-traffic-state.ts';

const car:RivalLife={slot:6,poolEpoch:1,generation:2,gap:8000,speed:150,side:0,active:true,parked:false,impactTicks:0};
const input:RivalInput={step:1,raceEpoch:1,routeEpoch:1,mapEpoch:1,active:true,paused:false,eligible:true,
  checkpointCount:0,goal:false,isFinal:false,room:true,speed:160,side:0,blocked:false,hit:false,poolEpoch:1,lives:[car],passes:[]};
worldTest('rival.encounter selects existing steady traffic once per stage without changing its lifetime or motion',()=>{
  const lives=[{...car,slot:0,speed:120},{...car,slot:7,speed:160},{...car,slot:8,speed:160,side:1}];
  const before=JSON.stringify(lives),candidate=selectRival(lives,0);
  expect(candidate!.slot).toBe(7);
  let state=advanceRival(emptyRival(),{...input,lives});
  expect(state.phase).toBe(1);expect(state.slot).toBe(7);expect(state.cruiseSpeed).toBe(160);
  state=advanceRival(state,{...input,step:2,lives,passes:[{slot:7,epoch:1,generation:2}]});
  expect(state.phase).toBe(2);expect(state.bonusPoints).toBe(RIVAL_BONUS_POINTS);expect(state.winCount).toBe(1);
  for(let step=3;step<110;step++)state=advanceRival(state,{...input,step,lives});
  expect(state.phase).toBe(0);expect(state.winCount).toBe(1);expect(state.bonusPoints).toBe(0);
  expect(JSON.stringify(lives)).toBe(before);
  expect(advanceRival(state,{...input,step:111,mapEpoch:2,eligible:false,lives}).phase).toBe(0);
  expect(advanceRival(state,{...input,step:111,mapEpoch:2,eligible:true,lives}).phase).toBe(1);
});
worldTest('rival.encounter native old-life pass wins before recycle checkpoint or finish deadline and never repeats',()=>{
  const active=advanceRival(emptyRival(),input);
  for(const deadline of [{checkpointCount:1},{goal:true}]){
    const won=advanceRival(active,{...input,step:2,lives:[{...car,generation:3,active:false}],passes:[{slot:6,epoch:1,generation:2}],...deadline});
    expect(won.phase).toBe(2);expect(won.bonusPoints).toBe(50000);
    expect(advanceRival(won,{...input,step:2}).bonusPoints).toBe(50000);
    expect(advanceRival(won,{...input,step:3}).bonusPoints).toBe(0);
  }
  // An unrelated contact cannot invalidate an already accepted native pass;
  // contact with this rival would have suppressed that lifetime's native award.
  expect(advanceRival(active,{...input,step:2,hit:true,lives:[{...car,generation:3}],
    passes:[{slot:6,epoch:1,generation:2}]}).phase).toBe(2);
  expect(advanceRival(active,{...input,step:2,checkpointCount:1}).phase).toBe(3);
  expect(advanceRival(active,{...input,step:2,lives:[{...car,generation:3}]}).phase).toBe(3);
  const final=advanceRival(emptyRival(),{...input,isFinal:true});
  expect(advanceRival(final,{...input,step:2,checkpointCount:1}).phase).toBe(1);
  expect(advanceRival(final,{...input,step:2,goal:true}).phase).toBe(3);
});
worldTest('rival.encounter freezes and transfers identity while bumps remain recoverable and reset clears ownership',()=>{
  const active=advanceRival(emptyRival(),input);
  const paused=advanceRival(active,{...input,step:2,paused:true,active:false});
  expect(paused.phase).toBe(1);expect(paused.gap).toBe(active.gap);
  const transferred=advanceRival(paused,{...input,step:3,mapEpoch:2,lives:[{...car,gap:6000}]});
  expect(transferred.phase).toBe(1);expect(transferred.originMapEpoch).toBe(1);expect(transferred.gap).toBe(6000);
  const hit=advanceRival(active,{...input,step:2,hit:true,lives:[{...car,gap:-400,impactTicks:12}]});
  expect(hit.phase).toBe(1);expect(hit.bonusPoints).toBe(0);
  const ahead=advanceRival(hit,{...input,step:3,lives:[{...car,gap:-600,impactTicks:11}]});
  expect(ahead.phase).toBe(2);expect(ahead.bonusPoints).toBe(50000);
  expect(advanceRival(hit,{...input,step:3,blocked:true,lives:[{...car,gap:-600,impactTicks:11}]}).phase).toBe(1);
  const reset=advanceRival(ahead,{...input,step:4,raceEpoch:2,eligible:false});
  expect(reset.winCount).toBe(0);expect(reset.phase).toBe(0);
});

async function fixture(world:TestWorld,step:(n:number)=>Promise<void>,hit=false){
  await step(1);
  const owner=world.entities(RouteDriver)[0]!,route=world.get(owner,RouteDriver),race=world.resource(RaceState),data=originalRouteSources().get(1,route.gradient as -1|0|1);
  const index=data.segments.findIndex((r,i)=>i>350&&i<data.lastLine-500&&Math.abs(r.curve)>=2.25&&r.gap<3200),camera=index*150-702;
  expect(index>350).toBe(true);const row=data.segments[index]!;
  world.insert(owner,RouteDriver,{camera,previousCamera:camera});
  world.insert(owner,TerrainDriver,{initialized:true,previousGap:row.gap,segment:index,roadSide:0,leftOutside:false,rightOutside:false,recentering:false});
  world.setResource(RaceState,{phase:1,phaseTicks:120,countdownTicks:0,controlMode:1,lastPublishedPlaying:true,remainingTicks:9600});
  world.setResource(DrivingState,{active:true,playing:true,distance:camera,previousDistance:camera,legacySpeed:200,gear:1,steering:0,lateral:0,previousLateral:0});
  world.setResource(DrivingInput,{keyboard:1});
  const identity={mapId:route.mapId,routeEpoch:route.routeEpoch,mapEpoch:route.mapEpoch};
  const raw=hydrateRouteTrafficPool(world.get(owner,TrafficPool),world.get(owner,RouteTrafficCoordinates),identity,data),slot=6;
  raw.active=raw.active.map(()=>0);raw.parked=raw.parked.map(()=>1);
  raw.active[slot]=1;raw.parked[slot]=0;raw.z[slot]=camera+702+20;raw.previousZ[slot]=raw.z[slot];raw.offset[slot]=hit?0:.8;
  raw.previousOffset[slot]=raw.offset[slot];raw.side[slot]=0;raw.speed[slot]=100;raw.ai[slot]=1;raw.impactTicks[slot]=0;
  const packed=packRouteTrafficPool(raw,identity,data);world.insert(owner,TrafficPool,packed.pool);world.insert(owner,RouteTrafficCoordinates,packed.coordinates);
  world.setResource(RivalEncounter,{...emptyRival(),initialized:true,raceEpoch:race.raceEpoch,routeEpoch:route.routeEpoch,lastStep:race.processedStep,
    originMapEpoch:route.mapEpoch,lastStartedMapEpoch:route.mapEpoch,phase:1,slot,poolEpoch:raw.epoch,generation:raw.generation[slot]!,deadlineCheckpoint:route.checkpointCount+1,gap:20,cruiseSpeed:100});
  return {owner,beforeScore:race.score};
}
worldTest('rival.encounter pipeline awards a real native pass once before race score consumption',async({world,step})=>{
  const f=await fixture(world,step);await step(1);
  const rival=world.resource(RivalEncounter),race=world.resource(RaceState);
  expect(rival.phase).toBe(2);expect(rival.winCount).toBe(1);expect(rival.bonusPoints).toBe(50000);
  expect(race.score>=f.beforeScore+70000).toBe(true);
  await step(1);
  expect(world.resource(RivalEncounter).winCount).toBe(1);expect(world.resource(RivalEncounter).bonusPoints).toBe(0);
  expect(world.resource(RaceState).score-race.score<50000).toBe(true);
},{scene:'scenes/original-race.scene.json'});
worldTest('rival.encounter pipeline retains the marked lifetime after a normal recoverable car impact',async({world,step})=>{
  const f=await fixture(world,step,true),before=world.get(f.owner,CrashDriver).consumedAcceptedCount;
  await step(1);
  const rival=world.resource(RivalEncounter),crash=world.get(f.owner,CrashDriver),pool=world.get(f.owner,TrafficPool);
  expect(crash.consumedAcceptedCount>before).toBe(true);expect(crash.phase).toBe(0);
  expect(rival.phase).toBe(1);expect(rival.bonusPoints).toBe(0);expect(pool.impactTicks[rival.slot]!>0).toBe(true);
  expect(world.resource(DrivingState).playing).toBe(true);
},{scene:'scenes/original-race.scene.json'});
