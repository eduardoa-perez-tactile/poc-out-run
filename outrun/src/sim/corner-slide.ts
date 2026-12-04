import {defineSystem,query,read,write} from '@gameengine/runtime';
import {CornerSlideState,RaceState,RaceMode,RaceOwner,RouteDriver,TerrainDriver,CrashDriver,
  DrivingState,DrivingInput,PreRaceSelection} from '../schema.gen.ts';
import {originalRouteSources} from '../content/route-boot.ts';
import {advanceCornerSlide,cancelCornerSlide} from './corner-slide-math.ts';
import {selectedVehicleHandling} from './vehicle-handling.ts';
import {raceTimeFrozen} from './race-flow-math.ts';

// Choose the lateral impulse before either route preparation reads it. Both
// intent and commit include this same value in the normal collision sweep.
export const BeginCornerSlide=defineSystem({
  name:'BeginCornerSlide',after:['AdmitRace'],before:['AdvanceDriving','AdvanceRoute'],
  runIf:{query:query(read(RaceOwner),read(RouteDriver))},
  query:query(read(RaceOwner),read(RouteDriver),read(TerrainDriver),read(CrashDriver)),
  resources:[write(CornerSlideState),read(RaceState),read(RaceMode),read(DrivingState),read(DrivingInput),read(PreRaceSelection)],
  run(ctx,owners){
    if(owners.count!==1)return;
    const race=ctx.get(RaceState),driving=ctx.get(DrivingState),input=ctx.get(DrivingInput),previous=ctx.get(CornerSlideState);
    for(const chunk of owners.chunks())for(let row=0;row<chunk.length;row++){
      if(!chunk.get(RaceOwner,row).enabled||!race.initialized)return;
      const route=chunk.get(RouteDriver,row),terrain=chunk.get(TerrainDriver,row),crash=chunk.get(CrashDriver,row);
      if(!route.initialized)return;
      const data=originalRouteSources(ctx.get(RaceMode).value).get(route.mapId as import('../content/biome.ts').SourceBiomeId,route.gradient as -1|0|1);
      const segment=Math.floor((route.camera+data.playerOffsetZ)/data.segmentLength)%data.totalCount;
      const curve=data.segments[segment]!;
      // Source mirrored right carriageways reverse centrifugal force. Steering
      // into that same bend is the opposite sign of its outward force.
      const turn=curve.curve*(terrain.roadSide===1&&curve.mirror?-1:1);
      const bits=input.keyboard|input.ui;
      ctx.set(CornerSlideState,advanceCornerSlide(previous,{step:ctx.step,raceEpoch:race.raceEpoch,mapEpoch:route.mapEpoch,
        impactCount:crash.consumedAcceptedCount,admitted:race.racingAdmitted&&route.routeEpoch===race.routeEpoch&&driving.active&&!route.goalEntered,
        paused:raceTimeFrozen(race.phase,race.activeTick),
        blocked:crash.phase!==0||terrain.recentering||terrain.leftOutside||terrain.rightOutside,
        speed:driving.legacySpeed,steering:driving.steering,turn,held:(bits&4)!==0?-1:(bits&8)!==0?1:0,
        throttle:(bits&1)!==0,brake:(bits&2)!==0},selectedVehicleHandling(ctx.get(PreRaceSelection))));
    }
  },
});
// A same-tick hit/departure/transition clears visual grip and future impulses;
// the completed collision movement is never changed after contact resolution.
export const FinishCornerSlide=defineSystem({
  name:'FinishCornerSlide',after:['AdvanceTraffic','BeginCrashRecovery'],before:['FinishRace'],
  runIf:{query:query(read(RaceOwner),read(RouteDriver))},
  query:query(read(RaceOwner),read(RouteDriver),read(TerrainDriver),read(CrashDriver)),
  resources:[write(CornerSlideState),read(RaceState)],
  run(ctx,owners){
    const race=ctx.get(RaceState),previous=ctx.get(CornerSlideState);
    if(owners.count!==1||!previous.initialized||raceTimeFrozen(race.phase,race.activeTick))return;
    for(const chunk of owners.chunks())for(let row=0;row<chunk.length;row++){
      const route=chunk.get(RouteDriver,row),terrain=chunk.get(TerrainDriver,row),crash=chunk.get(CrashDriver,row);
      if(crash.consumedAcceptedCount>previous.lastImpactCount||crash.phase!==0||terrain.recentering||terrain.leftOutside||
        terrain.rightOutside||route.goalEntered||route.mapEpoch!==previous.mapEpoch||!race.racingAdmitted){
        ctx.set(CornerSlideState,{...cancelCornerSlide(previous),lastImpactCount:crash.consumedAcceptedCount});
      }
    }
  },
});
