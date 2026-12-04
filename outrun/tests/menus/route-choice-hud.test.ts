import {worldTest,expect} from '@gameengine/test';
import {RaceState,DrivingState} from '../../src/schema.gen.ts';
import {routeChoiceHudModel,raceHudModel,type RouteChoiceHudState} from '../../src/ui/race-hud-model.ts';

worldTest('route.choice.hud shows original destination art and static selection while yielding to race and checkpoint notices',({world})=>{
  const race={...world.resource(RaceState),initialized:true,raceEpoch:2,routeEpoch:3,mapId:1,phase:1,resumePhase:1,phaseTicks:120,remainingTicks:9000};
  const driver={...world.resource(DrivingState),legacySpeed:180};
  const choice:RouteChoiceHudState={initialized:true,visible:true,locked:false,raceEpoch:2,routeEpoch:3,mapEpoch:1,mapId:1,leftMapId:2,rightMapId:3,selectedSide:0};
  const left=routeChoiceHudModel(race,0,choice);
  expect(left.showRouteChoice).toBe(true);expect(left.routeChoiceTitle).toBe('CHOOSE ROUTE');
  expect(left.routeChoiceLeftArt).toBe('textures/hud/route-2');expect(left.routeChoiceRightArt).toBe('textures/hud/route-3');
  expect(left.routeChoiceLeftLabel).toBe('ROUTE 2');expect(left.routeChoiceRightLabel).toBe('ROUTE 3');
  expect(left.routeChoiceLeftSelected).toBe(true);expect(left.routeChoiceRightSelected).toBe(false);
  const locked=routeChoiceHudModel(race,0,{...choice,locked:true,selectedSide:1});
  expect(locked.routeChoiceTitle).toBe('ROUTE LOCKED');expect(locked.routeChoiceLeftSelected).toBe(false);expect(locked.routeChoiceRightSelected).toBe(true);
  for(const phase of [0,2,7,8,9])expect(routeChoiceHudModel({...race,phase},0,choice).showRouteChoice).toBe(false);
  for(const mode of [1,2])expect(routeChoiceHudModel(race,mode,choice).showRouteChoice).toBe(false);
  for(const change of [{raceEpoch:4},{routeEpoch:4},{mapId:2},{visible:false},{rightMapId:2},{rightMapId:16}]){
    expect(routeChoiceHudModel(race,0,{...choice,...change}).showRouteChoice).toBe(false);
  }
  const model=(r= race,feedback?:Parameters<typeof raceHudModel>[3])=>raceHudModel(r,driver,0,feedback,undefined,undefined,undefined,choice);
  expect(model().showRouteChoice).toBe(true);
  expect(model({...race,phaseTicks:0}).showRouteChoice).toBe(false);
  const checkpoint={routeTree:'textures/hud/route-1',checkpointLap:'',showCheckpoint:true,checkpointBonus:'+60 SEC',showCheckpointBonus:true,timeReward:true,displayTime:undefined};
  expect(model(race,checkpoint).showRouteChoice).toBe(false);
  // The compact exit bonus occupies another vertical band and need not hide a fork.
  const exit={initialized:true,raceEpoch:2,quality:1,boostTicks:45,extraSpeed:12,noticeTicks:60};
  const simultaneous=raceHudModel(race,driver,0,undefined,undefined,undefined,exit,choice);
  expect(simultaneous.showBonus).toBe(true);expect(simultaneous.showRouteChoice).toBe(true);
});
