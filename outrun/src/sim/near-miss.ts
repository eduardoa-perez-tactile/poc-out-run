import {defineSystem,query,read,write} from '@gameengine/runtime';
import {NearMissCombo,NearMissFeed,RaceState,RaceOwner,RouteDriver,TerrainDriver,CrashDriver,DrivingState} from '../schema.gen.ts';
import {advanceNearMissCombo} from './near-miss-math.ts';
import {raceTimeFrozen} from './race-flow-math.ts';

/** Authoritative score policy runs once after physical contact resolution. */
export const AdvanceNearMissCombo=defineSystem({
  name:'AdvanceNearMissCombo',after:['AdvanceTraffic','BeginCrashRecovery'],before:['FinishRace'],
  runIf:{query:query(read(RaceOwner))},
  query:query(read(RaceOwner),read(RouteDriver),read(TerrainDriver),read(CrashDriver)),
  resources:[write(NearMissCombo),read(NearMissFeed),read(RaceState),read(DrivingState)],
  run(ctx,owners){
    if(owners.count!==1)return;
    const race=ctx.get(RaceState),driving=ctx.get(DrivingState),feed=ctx.get(NearMissFeed);
    for(const chunk of owners.chunks())for(let row=0;row<chunk.length;row++){
      if(!chunk.get(RaceOwner,row).enabled||!race.initialized)return;
      const terrain=chunk.get(TerrainDriver,row),crash=chunk.get(CrashDriver,row),route=chunk.get(RouteDriver,row);
      const active=race.racingAdmitted&&route.routeEpoch===race.routeEpoch;
      const currentFeed=feed.raceEpoch===race.raceEpoch&&feed.step===ctx.step;
      const clean=driving.legacySpeed>=60&&!terrain.leftOutside&&!terrain.rightOutside&&!terrain.recentering;
      ctx.set(NearMissCombo,advanceNearMissCombo(ctx.get(NearMissCombo),{step:ctx.step,raceEpoch:race.raceEpoch,
        active,paused:raceTimeFrozen(race.phase,race.activeTick),crashPhase:crash.phase,impactCount:crash.consumedAcceptedCount,
        clean,count:active&&currentFeed?feed.count:0,side:feed.side}));
    }
  },
});
