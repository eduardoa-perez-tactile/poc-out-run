import {defineSystem,query,read} from '@gameengine/runtime';
import {RaceOwner,RouteDriver,TerrainDriver,CrashDriver,RaceState,DrivingState,DrivingInput,
  CornerEntryFeedback,TrailBrakeState,SlipstreamState,CornerExitState} from '../schema.gen.ts';
import {getCameraMotionSettings} from '../content/camera-settings.ts';
import {raceTimeFrozen} from '../sim/race-flow-math.ts';
import {advanceOnCarSignals,emptyOnCarSignals,type OnCarSignalsVisual} from './on-car-signals-math.ts';

let current:OnCarSignalsVisual=emptyOnCarSignals();
export const getOnCarSignals=():Readonly<OnCarSignalsVisual>=>current;
/** Observes completed race authority; no car light can steer, brake or award boost. */
export const OnCarSignalsPresentation=defineSystem({
  name:'OnCarSignalsPresentation',stage:'LateUpdate',after:['CornerEntryFeedbackPresentation'],before:['VehiclePresentation','RaceAudioPresentation'],
  query:query(read(RaceOwner),read(RouteDriver),read(TerrainDriver),read(CrashDriver)),
  resources:[read(RaceState),read(DrivingState),read(DrivingInput),read(CornerEntryFeedback),read(TrailBrakeState),read(SlipstreamState),read(CornerExitState)],
  run(ctx,owners){
    const local=ctx.local(()=>{current=emptyOnCarSignals();return {state:emptyOnCarSignals()};});
    const race=ctx.get(RaceState),driving=ctx.get(DrivingState),input=ctx.get(DrivingInput),entry=ctx.get(CornerEntryFeedback);
    const trail=ctx.get(TrailBrakeState),slip=ctx.get(SlipstreamState),exit=ctx.get(CornerExitState);
    let valid=owners.count===1&&race.initialized&&driving.active,mapEpoch=0,direction=0,advice=0,pressure=0,boosting=false,ready=false;
    const logicalPhase=(race.phase===8||race.phase===9)?race.resumePhase:race.phase;
    for(const chunk of owners.chunks())for(let row=0;row<chunk.length;row++){
      const route=chunk.get(RouteDriver,row),terrain=chunk.get(TerrainDriver,row),crash=chunk.get(CrashDriver,row);
      valid=valid&&chunk.get(RaceOwner,row).enabled&&route.initialized&&!route.pending&&!route.goalEntered&&
        route.routeEpoch===race.routeEpoch&&crash.phase===0;
      mapEpoch=route.mapEpoch;
      if(!valid)continue;
      const clear=!terrain.recentering&&!terrain.leftOutside&&!terrain.rightOutside;
      const owned=entry.initialized&&entry.visible&&entry.raceEpoch===race.raceEpoch&&entry.routeEpoch===route.routeEpoch&&
        entry.mapEpoch===route.mapEpoch&&entry.mapId===route.mapId;
      if(clear&&owned){direction=entry.direction;advice=entry.advice;}
      if(trail.initialized&&trail.raceEpoch===race.raceEpoch&&trail.mapEpoch===route.mapEpoch&&
        trail.lastImpactCount===crash.consumedAcceptedCount&&trail.lastStep===ctx.step)pressure=trail.pressure;
      ready=clear&&slip.initialized&&slip.raceEpoch===race.raceEpoch&&slip.armedTicks>0;
      boosting=clear&&((slip.initialized&&slip.raceEpoch===race.raceEpoch&&slip.boostTicks>0)||
        (exit.initialized&&exit.raceEpoch===race.raceEpoch&&exit.mapEpoch===route.mapEpoch&&exit.boostTicks>0));
    }
    local.state=advanceOnCarSignals(local.state,{step:ctx.step,raceEpoch:race.raceEpoch,mapEpoch,valid,racing:logicalPhase===1,
      frozen:raceTimeFrozen(race.phase,race.activeTick),reducedMotion:getCameraMotionSettings().reducedMotion,
      direction,advice,braking:((input.keyboard|input.ui)&2)!==0,pressure,boosting,ready});
    current=local.state;
  },
});
