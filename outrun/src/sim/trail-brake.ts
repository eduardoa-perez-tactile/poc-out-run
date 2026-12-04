import {defineSystem,query,read,write} from '@gameengine/runtime';
import {TrailBrakeState,RaceState,RaceMode,RaceOwner,RouteDriver,TerrainDriver,CrashDriver,
  DrivingState,DrivingInput,PreRaceSelection} from '../schema.gen.ts';
import {originalRouteSources} from '../content/route-boot.ts';
import {selectedVehicleHandling} from './vehicle-handling.ts';
import {advanceTrailBrake,emptyTrailBrake} from './trail-brake-math.ts';
import {raceTimeFrozen} from './race-flow-math.ts';
import type {SourceBiomeId} from '../content/biome.ts';

// Resolve the recorded brake state BEFORE either copy of route preparation.
export const BeginTrailBraking=defineSystem({
  name:'BeginTrailBraking',after:['AdmitRace'],before:['AdvanceDriving','AdvanceRoute','BeginCornerSlide'],
  query:query(read(RaceOwner),read(RouteDriver),read(TerrainDriver),read(CrashDriver)),
  resources:[write(TrailBrakeState),read(RaceState),read(RaceMode),read(DrivingState),read(DrivingInput),read(PreRaceSelection)],
  run(ctx,owners){
    const previous=ctx.get(TrailBrakeState),race=ctx.get(RaceState),driving=ctx.get(DrivingState),input=ctx.get(DrivingInput);
    if(owners.count!==1){if(previous.initialized)ctx.set(TrailBrakeState,emptyTrailBrake());return;}
    for(const chunk of owners.chunks())for(let row=0;row<chunk.length;row++){
      const route=chunk.get(RouteDriver,row),terrain=chunk.get(TerrainDriver,row),crash=chunk.get(CrashDriver,row);
      if(!route.initialized){if(previous.initialized)ctx.set(TrailBrakeState,emptyTrailBrake());return;}
      const data=originalRouteSources(ctx.get(RaceMode).value).get(route.mapId as SourceBiomeId,route.gradient as -1|0|1);
      const segment=data.segments[Math.floor((route.camera+data.playerOffsetZ)/data.segmentLength)%data.totalCount]!;
      const bits=input.keyboard|input.ui;
      const next=advanceTrailBrake(previous,{step:ctx.step,raceEpoch:race.raceEpoch,mapEpoch:route.mapEpoch,
        impactCount:crash.consumedAcceptedCount,
        admitted:chunk.get(RaceOwner,row).enabled&&race.initialized&&race.phase===1&&race.racingAdmitted&&
          route.routeEpoch===race.routeEpoch&&driving.active&&!route.goalEntered,
        paused:(race.phase===8||race.phase===9||(race.phase===1&&raceTimeFrozen(race.phase,race.activeTick)))&&race.initialized,
        blocked:crash.phase!==0||terrain.recentering||terrain.leftOutside||terrain.rightOutside,
        speed:driving.legacySpeed,brake:(bits&2)!==0,held:(bits&4)!==0?-1:(bits&8)!==0?1:0,
        turn:segment.curve*(terrain.roadSide===1&&segment.mirror?-1:1)},selectedVehicleHandling(ctx.get(PreRaceSelection)));
      if(previous.initialized||next.initialized)ctx.set(TrailBrakeState,next);
    }
  },
});
// Completed impacts/handoffs/endings cancel future assistance, without editing
// the movement which already went through the ordinary collision sweep.
export const FinishTrailBraking=defineSystem({
  name:'FinishTrailBraking',after:['AdvanceTraffic','BeginCrashRecovery','FinishRace'],
  query:query(read(RaceOwner),read(RouteDriver),read(TerrainDriver),read(CrashDriver)),
  resources:[write(TrailBrakeState),read(RaceState)],
  run(ctx,owners){
    const state=ctx.get(TrailBrakeState),race=ctx.get(RaceState);
    if(!state.initialized||raceTimeFrozen(race.phase,race.activeTick))return;
    if(owners.count!==1){ctx.set(TrailBrakeState,emptyTrailBrake());return;}
    for(const chunk of owners.chunks())for(let row=0;row<chunk.length;row++){
      const route=chunk.get(RouteDriver,row),terrain=chunk.get(TerrainDriver,row),crash=chunk.get(CrashDriver,row);
      if(!chunk.get(RaceOwner,row).enabled||state.raceEpoch!==race.raceEpoch||state.mapEpoch!==route.mapEpoch||
        crash.consumedAcceptedCount!==state.lastImpactCount||crash.phase!==0||terrain.recentering||terrain.leftOutside||
        terrain.rightOutside||route.goalEntered||race.phase!==1||!race.racingAdmitted)ctx.set(TrailBrakeState,emptyTrailBrake());
    }
  },
});
