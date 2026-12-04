import {defineSystem,query,read,write} from '@gameengine/runtime';
import {RouteChoiceFeedback,RaceOwner,RouteDriver,TerrainDriver,RaceState,RaceMode,DrivingState} from '../schema.gen.ts';
import {originalRouteSources} from '../content/route-boot.ts';
import type {SourceBiomeId} from '../content/biome.ts';
import {advanceRouteChoice,emptyRouteChoice} from './route-choice-math.ts';

/** A read-only bridge from the completed route transaction to the HUD. No
 * preview, animation or sound can write the actual route latch or driving. */
export const RouteChoiceFeedbackPresentation=defineSystem({
  name:'RouteChoiceFeedbackPresentation',stage:'LateUpdate',
  query:query(read(RaceOwner),read(RouteDriver),read(TerrainDriver)),
  resources:[write(RouteChoiceFeedback),read(RaceState),read(RaceMode),read(DrivingState)],
  run(ctx,owners){
    const race=ctx.get(RaceState),driving=ctx.get(DrivingState),mode=ctx.get(RaceMode).value;
    if(owners.count!==1||!race.initialized||!driving.active){ctx.set(RouteChoiceFeedback,emptyRouteChoice());return;}
    for(const chunk of owners.chunks())for(let row=0;row<chunk.length;row++){
      const route=chunk.get(RouteDriver,row),terrain=chunk.get(TerrainDriver,row);
      if(!chunk.get(RaceOwner,row).enabled||!route.initialized||route.pending||route.goalEntered||route.routeEpoch!==race.routeEpoch){
        ctx.set(RouteChoiceFeedback,emptyRouteChoice());return;
      }
      const content=originalRouteSources(mode),data=content.get(route.mapId as SourceBiomeId,route.gradient as -1|0|1);
      const entry=content.catalog.entries[route.mapId-1]!;
      ctx.set(RouteChoiceFeedback,advanceRouteChoice(ctx.get(RouteChoiceFeedback),{
        valid:true,mode,phase:race.phase,resumePhase:race.resumePhase,raceEpoch:race.raceEpoch,
        routeEpoch:route.routeEpoch,mapEpoch:route.mapEpoch,mapId:route.mapId,
        playerRow:Math.floor((route.camera+data.playerOffsetZ)/data.segmentLength)%data.totalCount,
        swapLine:data.swapLine,lastLine:data.lastLine,speed:driving.legacySpeed,
        leftMapId:entry.links.left,rightMapId:entry.links.right,roadSide:terrain.roadSide,
        choiceLatched:route.choiceLatched,chosenSide:route.chosenSide,nextMapId:route.nextMapId,
      }));
    }
  },
});
