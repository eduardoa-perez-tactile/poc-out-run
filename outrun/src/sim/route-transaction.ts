import {math} from '@gameengine/runtime';
import type {RouteDriverValue,RouteTrafficCoordinatesValue,DrivingStateValue,TerrainDriverValue,CrashDriverValue,
  CollisionDriverValue,TrafficPoolValue,ContactAcceptedValue} from '../schema.gen.ts';
import type {RouteContent,RouteDriverState,RouteGradient} from './route-math.ts';
import {publishRoutePassAwards} from './route-math.ts';
import {prepareRoutePlayerTick,finishRoutePlayerTick} from './route-driving-math.ts';
import {prepareGoalPlayerTick,finishGoalPlayerTick} from './goal-driving.ts';
import {resetTerrainDriver,nearestTerrainRoad,terrainWheelContact} from './terrain-math.ts';
import {resetRouteCrashRecovery} from './crash-recovery-math.ts';
import {sampleRouteZ} from './route-space.ts';
import {resetTrafficPool,advanceTrafficPool,finalizeOwnedTrafficPool,rebaseTrafficPool,startTrafficImpact,type TrafficRandom,type TrafficPassCandidate} from './traffic-math.ts';
import {hydrateRouteTrafficPool,packRouteTrafficPool} from './route-traffic-state.ts';
import {evaluateRouteCollisionDriver,queryRouteCollisionContacts} from './route-collision-contacts.ts';
import {readCollisionLedger} from './collision-state.ts';
import {minorBumpSpeed,heavyImpactSpeed} from './collision-response.ts';
import {nearMissCandidates,eligibleNearMisses,type NearMissCandidate} from './near-miss-math.ts';
import type {DrivingControls,DrivingBrakeFeel} from './driving-math.ts';
import type {CollisionPlayerMotion} from './collision-motion.ts';
import type {CollisionKey} from './collision-contacts.ts';
import type {SourceBiomeId} from '../content/biome.ts';
import {resolveRouteTrafficContacts} from './contact-resolution.ts';

import type {VehicleHandlingProfile} from './vehicle-handling.ts';

export interface RouteActorSnapshot {
  route:RouteDriverValue;coordinates:RouteTrafficCoordinatesValue;driving:DrivingStateValue;
  terrain:TerrainDriverValue;crash:CrashDriverValue;collision:CollisionDriverValue;pool:TrafficPoolValue;boostSpeed?:number;slideDelta?:number;bumpDelta?:number;graceContact?:CollisionKey;handling?:Readonly<VehicleHandlingProfile>;brakeFeel?:Readonly<DrivingBrakeFeel>;
}
export interface RouteActorResult extends RouteActorSnapshot {
  hit:ContactAcceptedValue|null;bump?:boolean;bumpStrength?:number;heavy?:boolean;contactAxis?:0|1;contactDirection?:number;bumpSuppressed?:boolean;awards:TrafficPassCandidate[];nearMisses?:NearMissCandidate[];
}
function need(value:boolean,message:string):asserts value{if(!value)throw new Error('Route transaction: '+message);}
function gradient(value:number):RouteGradient {need(value===-1||value===0||value===1,'invalid selected gradient');return value;}
function resetCollision(previous:CollisionDriverValue,step:number):CollisionDriverValue{
  return {...previous,mapId:1,initialized:true,motionValid:false,motionStep:step,locked:false,acceptedCount:0,
    z0:0,z1:0,l0:0,ls:0,lc:0,lr:0,lf:0,drift:0,previousGap:0,carryApplied:false,handlingCap:0,
    ledgerCount:0,ledgerKind:Array(64).fill(0),ledgerId:Array(64).fill(0),ledgerEpoch:Array(64).fill(0),ledgerGeneration:Array(64).fill(0)};
}
/** One native AdvanceTraffic invocation supplies its borrowed RNG to BOTH advance
 * and finalize. No scene replacement, second traffic update or new-life query.
 * Route intent is schema-owned; repeat preparation is pure and checked exactly.
 */
export function commitRouteActors(before:RouteActorSnapshot,controls:DrivingControls,content:RouteContent,
  dt:number,step:number,rng:TrafficRandom,population=before.pool.population,endingMode:2|3|4|null=null):RouteActorResult{
  dt=math.fround(dt);need(dt===math.fround(1/60),'requires nominal source60Hz');
  const route=before.route;
  need(route.initialized&&route.pending&&route.pendingStep===step,'missing current route intent');
  need(route.pendingFromMapId>=1&&(route.pendingFromMapId<=15||(route.pendingFromMapId===16&&route.goalEntered&&endingMode!==null&&!route.pendingHandoff&&!route.pendingReset)),'invalid outgoing route map');
  const outgoing=content.get(route.pendingFromMapId as SourceBiomeId,gradient(route.pendingFromGradient));
  const destination=content.get(route.mapId as SourceBiomeId,gradient(route.gradient));
  const oldIdentity={mapId:outgoing.id,routeEpoch:route.routeEpoch,mapEpoch:route.pendingOldMapEpoch};
  const identity={mapId:destination.id,routeEpoch:route.routeEpoch,mapEpoch:route.mapEpoch};
  const domain={kind:'source-route' as const,routeEpoch:route.routeEpoch,mapEpoch:route.pendingOldMapEpoch};
  if(route.pendingReset){
    need(route.mapId===1&&route.mapEpoch===1&&route.stage===0&&!route.pendingHandoff,'invalid reset intent');
    const row=sampleRouteZ(outgoing,45000+702),contact=terrainWheelContact(0,outgoing.segments[row.row]!.gap,outgoing.terrain,outgoing.roadTerrain);
    const terrain={...resetTerrainDriver(),initialized:true,segment:row.row,previousGap:outgoing.segments[row.row]!.gap,
      roadSide:nearestTerrainRoad(0,outgoing.segments[row.row]!.gap),leftOutside:contact.leftOutside,rightOutside:contact.rightOutside};
    const player={previousZ:45702,z:45702,previousLateral:0,lateral:0,previousSide:terrain.roadSide,side:terrain.roadSide,playing:before.driving.playing};
    const raw=resetTrafficPool(before.pool,{mapId:1,population,seedLo:route.seedLo,seedHi:route.seedHi,originZ:0},player,outgoing,rng,domain);
    const advanced=advanceTrafficPool(raw,player,outgoing,dt,rng,{suppressPass:true,route:domain});
    const final=finalizeOwnedTrafficPool(advanced,0,rng),packed=packRouteTrafficPool(final.pool,identity,destination);
    return {route:{...route,pending:false},...packed,driving:{...before.driving,distance:45000,previousDistance:45000,
      lateral:0,previousLateral:0,legacySpeed:0,gear:0,steering:0},terrain,crash:resetRouteCrashRecovery(1),
      collision:resetCollision(before.collision,step),hit:null,awards:final.awards};
  }
  need(before.terrain.mapId===outgoing.id&&before.crash.mapId===outgoing.id&&before.collision.mapId===outgoing.id,'physical maps differ from outgoing intent');
  need(before.driving.distance===route.pendingPreviousCamera,'driving camera differs from route authority');
  const rawPool=hydrateRouteTrafficPool(before.pool,before.coordinates,oldIdentity,outgoing);
  const prepared=endingMode!==null&&outgoing.id===16
    ?prepareGoalPlayerTick({...before.driving,distance:route.pendingPreviousCamera},before.terrain,before.crash,endingMode,dt,outgoing)
    :prepareRoutePlayerTick({...before.driving,distance:route.pendingPreviousCamera},before.terrain,before.crash,controls,dt,outgoing,before.boostSpeed??0,before.slideDelta??0,before.bumpDelta??0,before.handling,before.brakeFeel);
  need(prepared.driving.distance===route.pendingOutgoingCamera&&prepared.unwrappedCamera===route.pendingRawCamera,'preparation differs from route intent');
  need(route.camera===(route.pendingHandoff?0:prepared.driving.distance),'route commit camera mismatch');
  const player={previousZ:route.pendingPreviousCamera+702,z:prepared.unwrappedCamera+702,
    // Source handleEvent controls precede outgoing NPC AI; CF/bounds finish later.
    previousLateral:prepared.driving.lateral,lateral:prepared.driving.lateral,
    previousSide:before.terrain.roadSide,side:before.terrain.roadSide,playing:before.driving.playing};
  const advanced=advanceTrafficPool(rawPool,player,outgoing,dt,rng,{suppressPass:outgoing.id===16,route:domain});
  // Exit keeps outgoing pass eligibility, but never accepts an outgoing impact.
  // Only control + longitudinal movement occurred there: do not invent old-map
  // CF/recovery finishing before the real destination finishing below.
  let outgoingMask=0xffffffff;
  if(route.pendingHandoff){
    const controlTrace:CollisionPlayerMotion={kind:'player',z0:player.previousZ,z1:player.z,
      l0:before.driving.lateral,ls:prepared.driving.lateral,lc:prepared.driving.lateral,
      lr:prepared.driving.lateral,lf:prepared.driving.lateral,drift:0,
      previousGap:before.terrain.previousGap,carryApplied:false};
    outgoingMask=queryRouteCollisionContacts(controlTrace,advanced.pool,outgoing,
      readCollisionLedger(before.collision),{mode:'sweep',locked:prepared.lockedThisTick,graceContact:before.graceContact}).eligibilityMask;
  }
  let physical=endingMode!==null&&outgoing.id===16
    ?finishGoalPlayerTick(prepared,destination,endingMode)
    :finishRoutePlayerTick(prepared,destination,route.pendingHandoff?{outgoingCamera:route.pendingOutgoingCamera}:null);
  const transferred=route.pendingHandoff
    ?rebaseTrafficPool(advanced.pool,destination.id,route.pendingOutgoingCamera,destination,identityDomain(identity))
    :advanced.pool;
  let bumpSuppressed=false;
  // NPC AI advances once above. Reuse those actual trajectories for a pure
  // counterfactual, rather than forecasting AI or granting global immunity.
  // Lateral impulse cancellation does not change the prepared camera or the
  // route's prior-road-side decision, so its longitudinal intent stays exact.
  if(!route.pendingHandoff&&before.bumpDelta&&physical.motion&&!physical.lockedThisTick){
    const ordinary=prepareRoutePlayerTick({...before.driving,distance:route.pendingPreviousCamera},before.terrain,before.crash,
      controls,dt,outgoing,before.boostSpeed??0,before.slideDelta??0,0,before.handling,before.brakeFeel);
    need(ordinary.driving.distance===prepared.driving.distance&&ordinary.unwrappedCamera===prepared.unwrappedCamera,'bounce guard changed route movement');
    const base=finishRoutePlayerTick(ordinary,destination,null);
    if(base.motion){
      const options={mode:'sweep' as const,graceContact:before.graceContact};
      const proposed=queryRouteCollisionContacts({kind:'player',...physical.motion},transferred,destination,readCollisionLedger(before.collision),options).contact;
      const unbumped=queryRouteCollisionContacts({kind:'player',...base.motion},transferred,destination,readCollisionLedger(before.collision),options).contact;
      const added=proposed&&(!unbumped||proposed.kind!==unbumped.kind||proposed.id!==unbumped.id||
        proposed.epoch!==unbumped.epoch||proposed.generation!==unbumped.generation);
      const departure=(physical.driver.leftOutside||physical.driver.rightOutside)&&!base.driver.leftOutside&&!base.driver.rightOutside;
      if(added||departure){physical=base;bumpSuppressed=true;}
    }
  }
  const driving={...before.driving,...physical.driving,previousDistance:route.pendingHandoff?0:route.pendingPreviousCamera,
    previousLateral:route.pendingHandoff?physical.driving.lateral:before.driving.lateral};
  const motion=physical.motion;
  need(motion!==undefined&&physical.motionMode!=='none','admitted route tick requires physical operands');
  const trace:CollisionPlayerMotion={kind:'player',...motion};
  const collision={...before.collision,motionValid:true,motionStep:step,locked:physical.lockedThisTick,
    ...motion,handlingCap:motion.handlingCap};
  const evaluation=evaluateRouteCollisionDriver(collision,driving,trace,transferred,destination,step,{
    mode:route.pendingHandoff?'endpoint':'sweep',locked:physical.lockedThisTick,goal:route.goalEntered,
    graceContact:before.graceContact,playerMovementSpeed:math.fround(prepared.unwrappedCamera-route.pendingPreviousCamera),
    ...(route.pendingHandoff?{contactSpeeds:advanced.pool.z.map((z,slot)=>math.fround(z-advanced.pool.previousZ[slot]!))}:{}),
    ...(route.pendingHandoff?{handoff:{routeEpoch:route.routeEpoch,oldMapId:outgoing.id,
      oldMapEpoch:route.pendingOldMapEpoch,mapEpoch:route.mapEpoch,candidates:advanced.passCandidates}}:{}),
  });
  let crash=physical.crash;
  if(evaluation.hit){
    const hit=evaluation.hit;
    need(crash.phase===0&&!physical.lockedThisTick&&crash.mapId===hit.mapId,'incoherent accepted crash');
    if(evaluation.bump){
      // Contact/ledger still advance once, but this impact never enters recovery.
      // Keep the completed movement and current steering/gear; only momentum changes.
      driving.legacySpeed=evaluation.heavy?heavyImpactSpeed(driving.legacySpeed,evaluation.bumpStrength,evaluation.playerMovementSpeed):minorBumpSpeed(driving.legacySpeed,evaluation.bumpStrength);
      crash={...crash,consumedAcceptedCount:evaluation.driver.acceptedCount,pendingStep:0};
    }else crash={...crash,pendingStep:step,kind:hit.kind,impactSpeed:hit.impactSpeed,handlingCap:hit.handlingCap,
      collisionDir:hit.collisionDir,curve:hit.curve};
  }
  // Both outgoing and destination collision reads are complete. Consume the
  // exclusively owned advance result, then transfer finalized ORIGINAL old lives.
  const closePasses=nearMissCandidates(trace,advanced.pool,advanced.passCandidates,outgoing,driving.legacySpeed,
    route.pendingHandoff||evaluation.hit!==null||physical.lockedThisTick||route.goalEntered);
  if(evaluation.hit?.kind===2){
    const hit=evaluation.hit,center=physical.driver.roadSide===1?physical.driver.previousGap/1600:0;
    const separation=hit.playerX-hit.otherX;
    const fallback=driving.steering!==0?driving.steering:driving.lateral>center?-1:1;
    const playerDirection=separation<0?-1:separation>0?1:fallback<0?-1:1;
    const lateralDirection=evaluation.contactAxis===1?0:-(evaluation.contactDirection??playerDirection);
    if(startTrafficImpact(advanced.pool,hit.slot,hit.epoch,hit.generation,lateralDirection,evaluation.bumpStrength??.65,evaluation.heavy??false))
      advanced.recycleSlots=advanced.recycleSlots.filter(slot=>slot!==hit.slot);
  }
  const restingTraffic=readCollisionLedger(evaluation.driver).some(key=>key.kind==='traffic');
  const separation=!physical.lockedThisTick&&(evaluation.hit?.kind===2||before.graceContact?.kind==='traffic'||restingTraffic)
    ?resolveRouteTrafficContacts(trace,transferred,destination,route.pendingHandoff):{mask:0,resolved:0};
  if(separation.resolved){
    if(route.pendingHandoff)for(let slot=0;slot<transferred.population;slot++)if((separation.mask>>>slot)&1){
      advanced.pool.z[slot]=transferred.z[slot]!+route.pendingOutgoingCamera;
      advanced.pool.offset[slot]=transferred.offset[slot]!;
    }
    advanced.recycleSlots=advanced.recycleSlots.filter(slot=>((separation.mask>>>slot)&1)===0);
  }
  const final=finalizeOwnedTrafficPool(advanced,(outgoingMask&evaluation.eligibilityMask&~separation.mask)>>>0,rng);
  const nearMisses=eligibleNearMisses(closePasses,final.awards);
  const finalRaw=route.pendingHandoff
    ?rebaseTrafficPool(final.pool,destination.id,route.pendingOutgoingCamera,destination,identityDomain(identity))
    :final.pool;
  const packed=packRouteTrafficPool(finalRaw,identity,destination);
  let amount=0;for(const award of final.awards)amount+=award.points;
  const latched=publishRoutePassAwards({...route,gradient:gradient(route.gradient)} as RouteDriverState,route.pendingOldMapEpoch,amount,step);
  return {route:{...route,...latched,pending:false},...packed,driving,terrain:physical.driver,crash,
    collision:evaluation.driver,hit:evaluation.hit,bump:evaluation.bump,bumpStrength:evaluation.bumpStrength,heavy:evaluation.heavy,
    contactAxis:evaluation.contactAxis,contactDirection:evaluation.contactDirection,bumpSuppressed,awards:final.awards,nearMisses};
}
function identityDomain(identity:{routeEpoch:number;mapEpoch:number}){
  return {kind:'source-route' as const,routeEpoch:identity.routeEpoch,mapEpoch:identity.mapEpoch};
}
