import {defineSystem,query,read,write} from '@gameengine/runtime';
import {SlipstreamState,RaceState,RaceMode,RaceOwner,RouteDriver,RouteTrafficCoordinates,TerrainDriver,CrashDriver,
  TrafficPool,DrivingState,DrivingInput} from '../schema.gen.ts';
import {originalRouteSources} from '../content/route-boot.ts';
import {hydrateRouteTrafficPool} from './route-traffic-state.ts';
import {advanceSlipstream,draftTarget,cancelSlipstream} from './slipstream-math.ts';
import {raceTimeFrozen} from './race-flow-math.ts';

// Both route preparation sites read the same current fixed-step extra speed.
export const BeginSlipstream=defineSystem({
  name:'BeginSlipstream',after:['AdmitRace'],before:['AdvanceDriving','AdvanceRoute'],
  query:query(read(RaceOwner),read(RouteDriver),read(RouteTrafficCoordinates),read(TerrainDriver),read(CrashDriver),read(TrafficPool)),
  resources:[write(SlipstreamState),read(RaceState),read(RaceMode),read(DrivingState),read(DrivingInput)],
  run(ctx,owners){
    if(owners.count!==1)return;
    const race=ctx.get(RaceState),driving=ctx.get(DrivingState),input=ctx.get(DrivingInput),previous=ctx.get(SlipstreamState);
    for(const chunk of owners.chunks())for(let row=0;row<chunk.length;row++){
      if(!chunk.get(RaceOwner,row).enabled||!race.initialized)return;
      const route=chunk.get(RouteDriver,row),terrain=chunk.get(TerrainDriver,row),crash=chunk.get(CrashDriver,row);
      if(!route.initialized)return;
      const data=originalRouteSources(ctx.get(RaceMode).value).get(route.mapId as import('../content/biome.ts').SourceBiomeId,route.gradient as -1|0|1);
      const raw=hydrateRouteTrafficPool(chunk.get(TrafficPool,row),chunk.get(RouteTrafficCoordinates,row),
        {mapId:route.mapId,routeEpoch:route.routeEpoch,mapEpoch:route.mapEpoch},data);
      const bits=input.keyboard|input.ui,paused=raceTimeFrozen(race.phase,race.activeTick);
      const active=race.racingAdmitted&&route.routeEpoch===race.routeEpoch&&driving.active&&!route.goalEntered;
      const blocked=crash.phase!==0||terrain.recentering||terrain.leftOutside||terrain.rightOutside||driving.legacySpeed<60;
      const target=active&&!paused&&!blocked?draftTarget(raw,data,route.camera+data.playerOffsetZ,driving.lateral,previous,driving.legacySpeed):null;
      ctx.set(SlipstreamState,advanceSlipstream(previous,{step:ctx.step,raceEpoch:race.raceEpoch,mapEpoch:route.mapEpoch,
        poolEpoch:raw.epoch,impactCount:crash.consumedAcceptedCount,active,paused,blocked,
        throttle:(bits&1)!==0,brake:(bits&2)!==0,steering:(bits&4)!==0?-1:(bits&8)!==0?1:0,target}));
    }
  },
});
// A hit, road departure or biome/goal transition can happen during this movement.
// Cancel its future acceleration immediately; never move the player twice.
export const FinishSlipstream=defineSystem({
  name:'FinishSlipstream',after:['AdvanceTraffic','BeginCrashRecovery'],before:['FinishRace'],
  query:query(read(RaceOwner),read(RouteDriver),read(TerrainDriver),read(CrashDriver)),
  resources:[write(SlipstreamState),read(RaceState)],
  run(ctx,owners){
    const race=ctx.get(RaceState),previous=ctx.get(SlipstreamState);
    if(owners.count!==1||!previous.initialized||raceTimeFrozen(race.phase,race.activeTick))return;
    for(const chunk of owners.chunks())for(let row=0;row<chunk.length;row++){
      const route=chunk.get(RouteDriver,row),terrain=chunk.get(TerrainDriver,row),crash=chunk.get(CrashDriver,row);
      const hit=crash.consumedAcceptedCount>previous.lastImpactCount;
      if(hit||crash.phase!==0||terrain.recentering||terrain.leftOutside||terrain.rightOutside||route.goalEntered||
        route.mapEpoch!==previous.mapEpoch||!race.racingAdmitted){
        ctx.set(SlipstreamState,{...cancelSlipstream(previous,hit||previous.boostTicks>0),lastImpactCount:crash.consumedAcceptedCount});
      }
    }
  },
});
