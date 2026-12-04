import {defineSystem,query,read,write,RenderTime,ViewInfo} from '@gameengine/runtime';
import {CollisionWarningState,CollisionBumpState,SlipstreamState,RouteDriver,RouteTrafficCoordinates,
  TrafficPool,TerrainDriver,CrashDriver,RaceOwner,RaceState,RaceMode,DrivingState} from '../schema.gen.ts';
import {originalRouteSources} from '../content/route-boot.ts';
import type {SourceBiomeId} from '../content/biome.ts';
import {TRAFFIC_SOURCE} from '../content/vehicles/traffic-source.manifest.ts';
import {sampleRouteZ} from '../sim/route-space.ts';
import {RacePhase} from '../sim/race-flow-math.ts';
import {trafficProjection,trafficSourceFrame} from './traffic-sprites.ts';
import {sourceProjectionStats} from './source-projection.ts';
import {closingTrafficThreat} from './collision-warning-math.ts';

export const CollisionWarningPresentation=defineSystem({
  name:'CollisionWarningPresentation',stage:'LateUpdate',after:['RoutePresentation'],before:['VehiclePresentation','RaceAudioPresentation'],
  query:query(read(RouteDriver),read(RouteTrafficCoordinates),read(TrafficPool),read(TerrainDriver),read(CrashDriver),read(RaceOwner)),
  resources:[write(CollisionWarningState),read(RaceState),read(RaceMode),read(DrivingState),read(CollisionBumpState),read(SlipstreamState),read(RenderTime),read(ViewInfo)],
  run(ctx,owners){
    const race=ctx.get(RaceState),driving=ctx.get(DrivingState),previous=ctx.get(CollisionWarningState);
    const clear=()=>ctx.set(CollisionWarningState,{active:false,level:0,raceEpoch:race.raceEpoch,mapEpoch:0});
    if(owners.count!==1||!race.initialized||!driving.active){clear();return;}
    for(const chunk of owners.chunks())for(let row=0;row<chunk.length;row++){
      const route=chunk.get(RouteDriver,row),pool=chunk.get(TrafficPool,row),terrain=chunk.get(TerrainDriver,row),crash=chunk.get(CrashDriver,row);
      if(!chunk.get(RaceOwner,row).enabled||!route.initialized||route.pending||route.goalEntered||route.routeEpoch!==race.routeEpoch||crash.phase!==0||terrain.recentering){clear();return;}
      const coordinates=chunk.get(RouteTrafficCoordinates,row);
      if(!pool.initialized||pool.mapId!==route.mapId||!coordinates.initialized||
        coordinates.mapEpoch!==route.mapEpoch||coordinates.routeEpoch!==route.routeEpoch){clear();return;}
      if((race.phase===RacePhase.Paused||race.phase===RacePhase.Resuming)){
        if(previous.raceEpoch!==race.raceEpoch||previous.mapEpoch!==route.mapEpoch||
          previous.slot>=pool.population||!pool.active[previous.slot]||pool.parked[previous.slot]||
          pool.generation[previous.slot]!==previous.generation)clear();
        return;
      }
      if(race.phase!==RacePhase.Racing||!driving.playing){clear();return;}
      const bump=ctx.get(CollisionBumpState),boost=ctx.get(SlipstreamState);
      const data=originalRouteSources(ctx.get(RaceMode).value).get(route.mapId as SourceBiomeId,route.gradient as -1|0|1);
      const grace=bump.initialized&&bump.raceEpoch===race.raceEpoch&&bump.mapEpoch===route.mapEpoch&&bump.graceTicks>0&&bump.contactKind===2
        ?{mapId:bump.contactMapId,id:bump.contactId,epoch:bump.contactEpoch,generation:bump.contactGeneration}:undefined;
      const extra=boost.initialized&&boost.raceEpoch===race.raceEpoch?boost.extraSpeed:0;
      const threat=closingTrafficThreat(data,pool,coordinates,{z:route.camera+data.playerOffsetZ,lateral:driving.lateral,
        previousLateral:driving.previousLateral,speed:driving.legacySpeed+extra,grace});
      if(!threat){clear();return;}
      // Reuse the same source projector for every biome rather than assuming
      // Map1 compositor samples also describe the destination environments.
      const alpha=Math.max(0,Math.min(1,ctx.get(RenderTime).alpha));
      const raw=coordinates.previousRawZ[threat.slot]!+(coordinates.rawZ[threat.slot]!-coordinates.previousRawZ[threat.slot]!)*alpha;
      const integer=Math.floor(raw),z=sampleRouteZ(data,integer).canonicalZ+(raw-integer);
      const offset=pool.previousOffset[threat.slot]!+(pool.offset[threat.slot]!-pool.previousOffset[threat.slot]!)*alpha;
      const model=TRAFFIC_SOURCE.models[threat.slot]!,frame=trafficSourceFrame(data,z,offset,pool.side[threat.slot]!,
        sourceProjectionStats.playerSampleZ,sourceProjectionStats.lateral,pool.motionTicks[threat.slot]!);
      const view=ctx.get(ViewInfo),projected=trafficProjection(data,z,offset,pool.side[threat.slot]!,model.frames[frame-1]!,model.scale,
        view.width/Math.max(1,view.height),TRAFFIC_SOURCE.atlas.sizePx);
      // Lower-corner brackets require the actual rear/ground contact to be
      // visible. Do not invent a floating contact at a hill's clipping plane.
      if(!projected||projected.fraction<.999){clear();return;}
      ctx.set(CollisionWarningState,{active:true,level:threat.level,slot:threat.slot,generation:threat.generation,seconds:threat.seconds,
        left:projected.left,right:projected.right,bottom:projected.bottom,top:projected.top,raceEpoch:race.raceEpoch,mapEpoch:route.mapEpoch});
    }
  },
});
