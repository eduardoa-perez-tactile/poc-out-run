import {defineSystem,query,read,write} from '@gameengine/runtime';
import {CollisionBumpState,RaceState,RaceOwner,RouteDriver,TerrainDriver,CrashDriver,DrivingState} from '../schema.gen.ts';
import {advanceCollisionBump,cancelCollisionBump} from './collision-bump-math.ts';
import {raceTimeFrozen} from './race-flow-math.ts';

export const BeginCollisionBump=defineSystem({
  name:'BeginCollisionBump',after:['AdmitRace'],before:['AdvanceDriving','AdvanceRoute'],
  runIf:{query:query(read(RaceOwner),read(RouteDriver))},
  query:query(read(RaceOwner),read(RouteDriver),read(TerrainDriver),read(CrashDriver)),
  resources:[write(CollisionBumpState),read(RaceState),read(DrivingState)],
  run(ctx,owners){
    if(owners.count!==1)return;
    const race=ctx.get(RaceState),driving=ctx.get(DrivingState);
    for(const chunk of owners.chunks())for(let row=0;row<chunk.length;row++){
      if(!race.initialized||!chunk.get(RaceOwner,row).enabled)return;
      const route=chunk.get(RouteDriver,row),terrain=chunk.get(TerrainDriver,row),crash=chunk.get(CrashDriver,row);
      ctx.set(CollisionBumpState,advanceCollisionBump(ctx.get(CollisionBumpState),{
        step:ctx.step,raceEpoch:race.raceEpoch,mapEpoch:route.mapEpoch,paused:raceTimeFrozen(race.phase,race.activeTick),
        admitted:race.racingAdmitted&&route.routeEpoch===race.routeEpoch&&driving.active&&!route.goalEntered,
        blocked:crash.phase!==0||terrain.recentering||terrain.leftOutside||terrain.rightOutside}));
    }
  },
});
export const FinishCollisionBump=defineSystem({
  name:'FinishCollisionBump',after:['AdvanceTraffic','BeginCrashRecovery'],before:['FinishRace'],
  runIf:{query:query(read(RaceOwner),read(RouteDriver))},
  query:query(read(RouteDriver),read(TerrainDriver),read(CrashDriver)),
  resources:[write(CollisionBumpState),read(RaceState)],
  run(ctx,owners){
    const race=ctx.get(RaceState),before=ctx.get(CollisionBumpState);
    if(owners.count!==1||!before.initialized||raceTimeFrozen(race.phase,race.activeTick))return;
    for(const chunk of owners.chunks())for(let row=0;row<chunk.length;row++){
      const route=chunk.get(RouteDriver,row),terrain=chunk.get(TerrainDriver,row),crash=chunk.get(CrashDriver,row);
      if(crash.phase!==0||terrain.recentering||terrain.leftOutside||terrain.rightOutside||route.goalEntered||
        route.mapEpoch!==before.mapEpoch||!race.racingAdmitted)ctx.set(CollisionBumpState,cancelCollisionBump(before));
    }
  },
});
