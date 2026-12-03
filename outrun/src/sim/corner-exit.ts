import {defineSystem,query,read,write,type SystemContext,type Chunk} from '@gameengine/runtime';
import {CornerExitState,CornerSlideState,RaceState,RaceMode,RaceOwner,RouteDriver,TerrainDriver,CrashDriver,
  DrivingState,DrivingInput} from '../schema.gen.ts';
import {originalRouteSources} from '../content/route-boot.ts';
import {beginCornerExit,finishCornerExit,type CornerExitInput} from './corner-exit-math.ts';
import type {SourceBiomeId} from '../content/biome.ts';
import {raceTimeFrozen} from './race-flow-math.ts';

const owner=query(read(RaceOwner),read(RouteDriver),read(TerrainDriver),read(CrashDriver));
const resources=[write(CornerExitState),read(CornerSlideState),read(RaceState),read(RaceMode),read(DrivingState),read(DrivingInput)];
// Both observers sample their own completed/prior actor, never presentation.
function observe(ctx:SystemContext,chunk:Chunk,row:number):CornerExitInput {
  const race=ctx.get(RaceState),driving=ctx.get(DrivingState),input=ctx.get(DrivingInput),slide=ctx.get(CornerSlideState);
  const route=chunk.get(RouteDriver,row),terrain=chunk.get(TerrainDriver,row),crash=chunk.get(CrashDriver,row);
  const data=originalRouteSources(ctx.get(RaceMode).value).get(route.mapId as SourceBiomeId,route.gradient as -1|0|1);
  const index=Math.floor((route.camera+data.playerOffsetZ)/data.segmentLength)%data.totalCount,segment=data.segments[index]!;
  const bits=input.keyboard|input.ui;
  return {step:ctx.step,raceEpoch:race.raceEpoch,mapEpoch:route.mapEpoch,impactCount:crash.consumedAcceptedCount,
    admitted:chunk.get(RaceOwner,row).enabled&&race.initialized&&race.phase===1&&race.racingAdmitted&&
      route.initialized&&route.routeEpoch===race.routeEpoch&&driving.active&&!route.goalEntered,
    paused:race.phase===8||race.phase===9||(race.phase===1&&raceTimeFrozen(race.phase,race.activeTick)),blocked:crash.phase!==0||terrain.recentering||terrain.leftOutside||terrain.rightOutside,
    speed:driving.legacySpeed,turn:segment.curve*(terrain.roadSide===1&&segment.mirror?-1:1),
    throttle:(bits&1)!==0,brake:(bits&2)!==0,
    slip:slide.initialized&&slide.raceEpoch===race.raceEpoch&&slide.mapEpoch===route.mapEpoch?slide.slip:0,
    latched:slide.initialized&&slide.raceEpoch===race.raceEpoch&&slide.mapEpoch===route.mapEpoch&&slide.latched};
}
export const BeginCornerExit=defineSystem({
  name:'BeginCornerExit',after:['AdmitRace'],before:['AdvanceDriving','AdvanceRoute'],
  runIf:{query:query(read(RaceOwner),read(RouteDriver))},query:owner,resources,
  run(ctx,owners){
    if(owners.count!==1)return;
    for(const chunk of owners.chunks())for(let row=0;row<chunk.length;row++){
      if(!chunk.get(RouteDriver,row).initialized)return;
      ctx.set(CornerExitState,beginCornerExit(ctx.get(CornerExitState),observe(ctx,chunk,row)));
    }
  },
});
// FinishRace has the final say on timeout/goal; award only from a completed,
// still-racing clean tick. Extra speed becomes available at the next Begin.
export const FinishCornerExit=defineSystem({
  name:'FinishCornerExit',after:['FinishCornerSlide','FinishRace'],
  runIf:{query:query(read(RaceOwner),read(RouteDriver))},query:owner,resources,
  run(ctx,owners){
    if(owners.count!==1)return;
    for(const chunk of owners.chunks())for(let row=0;row<chunk.length;row++){
      if(!chunk.get(RouteDriver,row).initialized)return;
      ctx.set(CornerExitState,finishCornerExit(ctx.get(CornerExitState),observe(ctx,chunk,row)));
    }
  },
});
