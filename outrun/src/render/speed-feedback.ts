import {defineSystem,query,read,ViewInfo} from '@gameengine/runtime';
import {DrivingState,DrivingInput,RaceState,SlipstreamState,RaceOwner,RouteDriver,TerrainDriver,CrashDriver,CornerSlideState,CollisionBumpState,RaceMode} from '../schema.gen.ts';
import {getCameraMotionSettings} from '../content/camera-settings.ts';
import {originalRouteSources} from '../content/route-boot.ts';
import type {SourceBiomeId} from '../content/biome.ts';
import {BUMP_GRACE_TICKS,HEAVY_BUMP_GRACE_TICKS} from '../sim/collision-bump-math.ts';
import {raceTimeFrozen,RacePhase} from '../sim/race-flow-math.ts';
import {advanceSpeedFeedback,emptySpeedFeedback,type SpeedFeedbackVisual} from './speed-feedback-math.ts';
let current:SpeedFeedbackVisual=emptySpeedFeedback();
export const getSpeedFeedback=():Readonly<SpeedFeedbackVisual>=>current;
export const SpeedFeedbackPresentation=defineSystem({
  name:'SpeedFeedbackPresentation',stage:'LateUpdate',before:['RoutePresentation','VehiclePresentation'],
  query:query(read(RaceOwner),read(RouteDriver),read(TerrainDriver),read(CrashDriver)),
  resources:[read(DrivingState),read(DrivingInput),read(RaceState),read(SlipstreamState),read(ViewInfo),read(CornerSlideState),read(CollisionBumpState),read(RaceMode)],
  run(ctx,owners){
    const local=ctx.local(()=>{current=emptySpeedFeedback();return {state:emptySpeedFeedback(),step:ctx.step};});
    if(ctx.step<local.step)local.state=emptySpeedFeedback();
    const race=ctx.get(RaceState),driver=ctx.get(DrivingState),input=ctx.get(DrivingInput),boost=ctx.get(SlipstreamState),view=ctx.get(ViewInfo);
    let enabled=owners.count===1&&race.initialized&&driver.active;
    const slide=ctx.get(CornerSlideState),bump=ctx.get(CollisionBumpState);
    let camera={mapEpoch:0,curve:0,slip:0,impactCount:0,impactDirection:0,impactStrength:0,impactAxis:0,impactElapsed:0};
    for(const chunk of owners.chunks())for(let row=0;row<chunk.length;row++){
      const route=chunk.get(RouteDriver,row),terrain=chunk.get(TerrainDriver,row),crash=chunk.get(CrashDriver,row);
      enabled=enabled&&chunk.get(RaceOwner,row).enabled&&route.initialized&&!route.pending;
      if(!enabled)continue;
      const data=originalRouteSources(ctx.get(RaceMode).value).get(route.mapId as SourceBiomeId,route.gradient as -1|0|1);
      const player=Math.floor((route.camera+data.playerOffsetZ)/data.segmentLength)%data.totalCount;
      const turn=(ahead:number)=>{
        const segment=data.segments[Math.min(data.totalCount-1,player+ahead)]!;
        return segment.curve*(terrain.roadSide===1&&segment.mirror?-1:1);
      };
      const matchingBump=bump.initialized&&bump.raceEpoch===race.raceEpoch&&bump.mapEpoch===route.mapEpoch&&bump.impactCount===crash.consumedAcceptedCount;
      camera={mapEpoch:route.mapEpoch,curve:turn(0)*.25+turn(12)*.45+turn(24)*.3,
        slip:slide.initialized&&slide.raceEpoch===race.raceEpoch&&slide.mapEpoch===route.mapEpoch?slide.slip:0,
        impactCount:crash.consumedAcceptedCount,impactDirection:matchingBump?bump.direction:crash.collisionDir,
        impactStrength:matchingBump?bump.strength:1,impactAxis:matchingBump?bump.contactAxis:0,
        impactElapsed:matchingBump?Math.max(0,(bump.heavy?HEAVY_BUMP_GRACE_TICKS:BUMP_GRACE_TICKS)-bump.graceTicks)/60:0};
    }
    local.state=advanceSpeedFeedback(local.state,{enabled,epoch:race.raceEpoch,speed:driver.legacySpeed,
      boosting:boost.initialized&&boost.raceEpoch===race.raceEpoch&&boost.boostTicks>0,
      braking:((input.keyboard|input.ui)&2)!==0,frozen:raceTimeFrozen(race.phase,race.activeTick),
      racing:race.phase===RacePhase.Racing||race.phase===RacePhase.Countdown,
      seconds:Math.max(0,ctx.step-local.step)*ctx.dt,aspect:view.width/Math.max(1,view.height),
      reducedMotion:getCameraMotionSettings().reducedMotion,camera});
    local.step=ctx.step;current=local.state;
  },
});
