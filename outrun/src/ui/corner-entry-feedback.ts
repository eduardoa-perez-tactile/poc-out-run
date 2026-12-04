import {defineSystem,query,read,write} from '@gameengine/runtime';
import {CornerEntryFeedback,RaceOwner,RouteDriver,TerrainDriver,CrashDriver,RaceState,RaceMode,
  DrivingState,DrivingInput,CornerSlideState,PreRaceSelection} from '../schema.gen.ts';
import {originalRouteSources} from '../content/route-boot.ts';
import type {SourceBiomeId} from '../content/biome.ts';
import {selectedVehicleHandling} from '../sim/vehicle-handling.ts';
import {advanceCornerEntry,emptyCornerEntry} from './corner-entry-math.ts';

/** Advisories observe completed movement. All state is presentation-only. */
export const CornerEntryFeedbackPresentation=defineSystem({
  name:'CornerEntryFeedbackPresentation',stage:'LateUpdate',before:['CarFeedbackPresentation','RaceAudioPresentation'],
  query:query(read(RaceOwner),read(RouteDriver),read(TerrainDriver),read(CrashDriver)),
  resources:[write(CornerEntryFeedback),read(RaceState),read(RaceMode),read(DrivingState),read(DrivingInput),read(CornerSlideState),read(PreRaceSelection)],
  run(ctx,owners){
    const race=ctx.get(RaceState),driving=ctx.get(DrivingState),mode=ctx.get(RaceMode).value;
    if(owners.count!==1||!race.initialized||!driving.active){ctx.set(CornerEntryFeedback,emptyCornerEntry());return;}
    for(const chunk of owners.chunks())for(let row=0;row<chunk.length;row++){
      const route=chunk.get(RouteDriver,row),terrain=chunk.get(TerrainDriver,row),crash=chunk.get(CrashDriver,row);
      if(!chunk.get(RaceOwner,row).enabled||!route.initialized||route.pending||route.goalEntered||route.routeEpoch!==race.routeEpoch){
        ctx.set(CornerEntryFeedback,emptyCornerEntry());return;
      }
      const content=originalRouteSources(mode),data=content.get(route.mapId as SourceBiomeId,route.gradient as -1|0|1);
      const links=content.catalog.entries[route.mapId-1]!.links;
      const fork=mode===0&&links.left!==links.right;
      const input=ctx.get(DrivingInput),bits=input.keyboard|input.ui,slide=ctx.get(CornerSlideState);
      const slideOwned=slide.initialized&&slide.raceEpoch===race.raceEpoch&&slide.mapEpoch===route.mapEpoch;
      ctx.set(CornerEntryFeedback,advanceCornerEntry(ctx.get(CornerEntryFeedback),{
        valid:true,phase:race.phase,resumePhase:race.resumePhase,raceEpoch:race.raceEpoch,
        routeEpoch:route.routeEpoch,mapEpoch:route.mapEpoch,mapId:route.mapId,
        playerRow:Math.floor((route.camera+data.playerOffsetZ)/data.segmentLength)%data.totalCount,
        boundaryRow:fork&&!route.choiceLatched?Math.min(data.swapLine,data.lastLine):data.lastLine,
        speed:driving.legacySpeed,roadSide:terrain.roadSide,steering:driving.steering,
        held:(bits&4)!==0?-1:(bits&8)!==0?1:0,throttle:(bits&1)!==0,brake:(bits&2)!==0,
        blocked:crash.phase!==0||terrain.recentering||terrain.leftOutside||terrain.rightOutside,
        slideLoadTicks:slideOwned?slide.loadTicks:0,slideSlip:slideOwned?slide.slip:0,
      },data,selectedVehicleHandling(ctx.get(PreRaceSelection))));
    }
  },
});
