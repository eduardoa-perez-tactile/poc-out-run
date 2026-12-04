import {worldTest,expect} from '@gameengine/test';
import {CornerEntryFeedback,RouteDriver,TerrainDriver,DrivingState,DrivingInput,RaceState,PreRaceSelection} from '../../src/schema.gen.ts';
import {originalRouteSources} from '../../src/content/route-boot.ts';
import {advanceCornerEntry,emptyCornerEntry,cornerEntryTargetSpeed,type CornerEntryInput,type CornerRoad} from '../../src/ui/corner-entry-math.ts';
import {AGILE_HANDLING,BALANCED_HANDLING,POWERFUL_HANDLING} from '../../src/sim/vehicle-handling.ts';

const input:CornerEntryInput={valid:true,phase:1,resumePhase:1,raceEpoch:1,routeEpoch:1,mapEpoch:1,mapId:1,
  playerRow:100,boundaryRow:499,speed:180,roadSide:0,steering:3,held:1,throttle:true,brake:false,
  blocked:false,slideLoadTicks:0,slideSlip:0};
const road:CornerRoad={segmentLength:150,totalCount:500,segments:Array.from({length:500},(_,row)=>
  ({curve:row>=250&&row<400?3:0,mirror:true}))};
worldTest('corner.entry gives actual bend direction severity and profile-aware advice without changing simulation',({world})=>{
  const hash=world.hash();
  const balanced=advanceCornerEntry(emptyCornerEntry(),input,road,BALANCED_HANDLING);
  expect(balanced.visible).toBe(true);expect(balanced.direction).toBe(1);expect(balanced.severity).toBe(3);
  expect(balanced.advice).toBe(2);expect(balanced.gripWarning).toBe(0);
  const agile=advanceCornerEntry(emptyCornerEntry(),{...input,speed:160},road,AGILE_HANDLING);
  const powerful=advanceCornerEntry(emptyCornerEntry(),{...input,speed:160},road,POWERFUL_HANDLING);
  expect(agile.advice).toBe(1);expect(powerful.advice).toBe(2);
  expect(cornerEntryTargetSpeed(3,AGILE_HANDLING)>cornerEntryTargetSpeed(3,POWERFUL_HANDLING)).toBe(true);
  const mirrored=advanceCornerEntry(emptyCornerEntry(),{...input,roadSide:1},road,BALANCED_HANDLING);
  expect(mirrored.direction).toBe(-1);
  // Read the real source rows as well: no generated direction table or guessed sign.
  const data=originalRouteSources().get(1,0),bend=data.segments.findIndex(row=>Math.abs(row.curve)>=.75);
  const source=advanceCornerEntry(emptyCornerEntry(),{...input,playerRow:bend-60,boundaryRow:data.swapLine},data,BALANCED_HANDLING);
  expect(source.visible).toBe(true);expect(source.direction).toBe(Math.sign(data.segments[bend]!.curve));
  world.setResource(CornerEntryFeedback,balanced);
  expect(world.hash()).toBe(hash);
});
worldTest('corner.entry keeps braking and pause readable and clears stale ownership unsupported boundaries and finished corners',()=>{
  const state=advanceCornerEntry(emptyCornerEntry(),input,road,BALANCED_HANDLING);
  const slow=advanceCornerEntry(state,{...input,speed:50},road,BALANCED_HANDLING);
  expect(slow.visible).toBe(true);expect(slow.bendRow).toBe(state.bendRow);expect(slow.advice).toBe(0);
  const switched=advanceCornerEntry(state,{...input,speed:50,roadSide:1},road,BALANCED_HANDLING);
  expect(switched.direction).toBe(-1);
  const paused=advanceCornerEntry(state,{...input,phase:8},road,BALANCED_HANDLING);
  expect(paused.visible).toBe(false);expect(paused.bendRow).toBe(state.bendRow);expect(paused.gripWarning).toBe(0);
  expect(advanceCornerEntry(paused,input,road,BALANCED_HANDLING).visible).toBe(true);
  for(const change of [{phase:0},{phase:2},{phase:7},{valid:false},{blocked:true},{boundaryRow:249}]){
    expect(advanceCornerEntry(emptyCornerEntry(),{...input,...change},road,BALANCED_HANDLING).visible).toBe(false);
  }
  for(const change of [{raceEpoch:2},{routeEpoch:2},{mapEpoch:2},{mapId:2}]){
    expect(advanceCornerEntry(state,{...input,speed:50,...change},road,BALANCED_HANDLING).visible).toBe(false);
  }
  const entered=advanceCornerEntry(state,{...input,playerRow:260},road,BALANCED_HANDLING);
  expect(entered.bendRow).toBe(250);expect(entered.visible).toBe(true);
  const passed=advanceCornerEntry(entered,{...input,playerRow:300},road,BALANCED_HANDLING);
  expect(passed.visible).toBe(false);expect(passed.bendRow).toBe(250);
  expect(advanceCornerEntry(passed,{...input,playerRow:499},road,BALANCED_HANDLING).visible).toBe(false);
});
worldTest('corner.entry early grip follows actual hard-turn loading before slides and clears braking countersteer pause and hits',()=>{
  const current={...input,playerRow:270,slideLoadTicks:10};
  const load=advanceCornerEntry(emptyCornerEntry(),current,road,BALANCED_HANDLING);
  expect(load.gripWarning>0&&load.gripWarning<.75).toBe(true);
  for(const change of [{slideLoadTicks:0},{slideLoadTicks:18},{slideSlip:-.04},{steering:0},{held:-1},
    {speed:100},{throttle:false},{brake:true},{blocked:true},{phase:8},{phase:9}]){
    expect(advanceCornerEntry(load,{...current,...change},road,BALANCED_HANDLING).gripWarning).toBe(0);
  }
  const straight=advanceCornerEntry(load,{...current,playerRow:150},road,BALANCED_HANDLING);
  expect(straight.visible).toBe(true);expect(straight.gripWarning).toBe(0);
});

worldTest('corner.entry bridge reads the completed occupied route and recorded vehicle selection',async({world,step})=>{
  await step(1);
  const owner=world.entities(RouteDriver)[0]!,route=world.get(owner,RouteDriver),data=originalRouteSources().get(1,0);
  const bend=data.segments.findIndex(row=>Math.abs(row.curve)>=.75),playerRow=bend-60;
  const camera=playerRow*data.segmentLength-data.playerOffsetZ;
  world.insert(owner,RouteDriver,{camera,previousCamera:camera});
  world.insert(owner,TerrainDriver,{previousGap:data.segments[playerRow]!.gap,roadSide:0,recentering:false,leftOutside:false,rightOutside:false});
  world.setResource(PreRaceSelection,{launch:true,enabled:false,car:2});
  world.setResource(RaceState,{phase:1,countdownTicks:0,controlMode:1,lastPublishedPlaying:true,remainingTicks:9600});
  world.setResource(DrivingState,{active:true,playing:true,distance:camera,previousDistance:camera,legacySpeed:180,gear:1,
    steering:0,lateral:0,previousLateral:0});
  world.setResource(DrivingInput,{keyboard:0,ui:0});
  await step(1);
  const feedback=world.resource(CornerEntryFeedback),completed=world.get(owner,RouteDriver);
  expect(feedback.initialized).toBe(true);expect(feedback.visible).toBe(true);
  expect(feedback.mapEpoch).toBe(completed.mapEpoch);expect(feedback.direction).toBe(Math.sign(data.segments[bend]!.curve));
  expect(feedback.targetSpeed).toBe(cornerEntryTargetSpeed(feedback.severity,POWERFUL_HANDLING));
  expect(feedback.gripWarning).toBe(0);
},{scene:'scenes/original-race.scene.json'});
