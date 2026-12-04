import {defineSystem,query,read,write} from '@gameengine/runtime';
import {VehicleFeedback,DrivingState,DrivingInput,RaceState,RaceOwner,RouteDriver,TerrainDriver,CrashDriver,ContactAccepted,CornerSlideState,CollisionBumpState,CornerEntryFeedback,TrailBrakeState} from '../schema.gen.ts';
import {RacePhase} from '../sim/race-flow-math.ts';
import {advanceCarFeedback} from './car-feedback-math.ts';
import {sampleRoadSurface} from '../sim/road-surface-math.ts';
import {originalRouteSources} from '../content/route-boot.ts';
import type {SourceBiomeId} from '../content/biome.ts';

/** Observes the completed race tick. All outputs live in a sim:false resource. */
export const CarFeedbackPresentation=defineSystem({
  name:'CarFeedbackPresentation',stage:'LateUpdate',after:['RoutePresentation','TerrainPresentation','CornerEntryFeedbackPresentation'],before:['VehiclePresentation'],
  query:query(read(RouteDriver),read(TerrainDriver),read(CrashDriver),read(RaceOwner)),events:[ContactAccepted],
  resources:[write(VehicleFeedback),read(DrivingState),read(DrivingInput),read(RaceState),read(CornerSlideState),read(CollisionBumpState),read(CornerEntryFeedback),read(TrailBrakeState)],
  run(ctx,owners){
    const previous=ctx.get(VehicleFeedback),driving=ctx.get(DrivingState),input=ctx.get(DrivingInput),race=ctx.get(RaceState),slide=ctx.get(CornerSlideState),bump=ctx.get(CollisionBumpState);
    const phase=(race.phase===RacePhase.Paused||race.phase===RacePhase.Resuming)?race.resumePhase:race.phase;
    let surface=sampleRoadSurface(0,0,0,0),edgeEffect=0,gripWarning=0,trailTurnIn=0;
    let brakePressure:number|undefined;
    let active=false,epoch=race.routeEpoch,count=0,crashing=false,leftEffect=0,rightEffect=0,skidding=false,direction=-1,strength=1,axis=0;
    if(owners.count===1){
      for(const chunk of owners.chunks())for(let row=0;row<chunk.length;row++){
        const route=chunk.get(RouteDriver,row),terrain=chunk.get(TerrainDriver,row),crash=chunk.get(CrashDriver,row);
        active=chunk.get(RaceOwner,row).enabled&&race.initialized&&driving.active&&phase===RacePhase.Racing;
        epoch=route.routeEpoch;count=crash.consumedAcceptedCount;
        const trail=ctx.get(TrailBrakeState);
        if(trail.initialized&&trail.raceEpoch===race.raceEpoch&&trail.mapEpoch===route.mapEpoch&&
          trail.lastStep===ctx.step&&trail.lastImpactCount===count){brakePressure=trail.pressure;trailTurnIn=trail.turnIn;}
        const entry=ctx.get(CornerEntryFeedback);
        if(entry.initialized&&entry.raceEpoch===race.raceEpoch&&entry.routeEpoch===route.routeEpoch&&entry.mapEpoch===route.mapEpoch)gripWarning=entry.gripWarning;
        crashing=crash.phase!==0||terrain.recentering;
        leftEffect=terrain.leftEffect;rightEffect=terrain.rightEffect;skidding=terrain.skidding;
        const data=originalRouteSources().get(route.mapId as SourceBiomeId,route.gradient as -1|0|1);
        surface=sampleRoadSurface(driving.lateral,terrain.previousGap,data.terrain,data.roadTerrain);
        edgeEffect=data.terrain>=1&&data.terrain<=4?data.terrain+1:0;
        for(const contact of ctx.events.read(ContactAccepted))if(contact.mapId===route.mapId){
          const separation=contact.playerX-contact.otherX;if(separation!==0)direction=separation<0?-1:1;
        }
        // The fixed-step hit survives frame skips and a completed physical
        // bounce. Never infer its side from this later car/traffic position.
        if(bump.initialized&&bump.raceEpoch===race.raceEpoch&&bump.mapEpoch===route.mapEpoch&&bump.impactCount===count&&count>0){
          direction=bump.direction;strength=bump.strength;axis=bump.contactAxis;
        }
      }
    }
    ctx.set(VehicleFeedback,advanceCarFeedback(previous,{step:ctx.step,routeEpoch:epoch,acceptedCount:count,active,
      paused:race.phase===RacePhase.Paused||!driving.playing,crashing,speed:driving.legacySpeed,steering:driving.steering,
      braking:((input.keyboard|input.ui)&2)!==0,skidding,leftEffect,rightEffect,impactDirection:direction,impactStrength:strength,impactAxis:axis,
      surfaceDepth:surface.offRoadDepth,surfaceRoughness:surface.roughness,leftEdge:surface.leftEdge,rightEdge:surface.rightEdge,
      leftSurface:surface.leftSurface,rightSurface:surface.rightSurface,surfaceEdgeEffect:edgeEffect,
      gripWarning,brakePressure,trailTurnIn,
      slideSlip:slide.initialized&&slide.raceEpoch===race.raceEpoch&&slide.active?slide.slip:0}));
  },
});
