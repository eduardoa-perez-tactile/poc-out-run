import {worldTest,expect} from '@gameengine/test';
import {RaceState,DrivingState} from '../../src/schema.gen.ts';
import {cornerEntryHudModel,raceHudModel,type CornerEntryHudState} from '../../src/ui/race-hud-model.ts';
worldTest('corner.entry hud shows actual direction severity advice and yields to checkpoint and route choice',({world})=>{
  const race={...world.resource(RaceState),initialized:true,raceEpoch:2,routeEpoch:3,mapId:1,phase:1,resumePhase:1,phaseTicks:120,remainingTicks:9000};
  const driver=world.resource(DrivingState);
  const entry:CornerEntryHudState={initialized:true,visible:true,raceEpoch:2,routeEpoch:3,mapEpoch:1,mapId:1,direction:-1,severity:3,advice:2};
  expect(cornerEntryHudModel(race,entry).cornerEntryLabel).toBe('SHARP LEFT · BRAKE');
  expect(cornerEntryHudModel(race,entry).cornerEntryLeft).toBe(true);
  const right=cornerEntryHudModel(race,{...entry,direction:1,severity:2,advice:1});
  expect(right.cornerEntryLabel).toBe('MEDIUM RIGHT · LIFT');expect(right.cornerEntryRight).toBe(true);
  const model=(feedback?:Parameters<typeof raceHudModel>[3],choice?:Parameters<typeof raceHudModel>[7])=>
    raceHudModel(race,driver,0,feedback,undefined,undefined,undefined,choice,undefined,entry);
  expect(model().showCornerEntry).toBe(false);
  const checkpoint={routeTree:'textures/hud/route-1',checkpointLap:'',showCheckpoint:true,timeReward:true,checkpointBonus:'+60 SEC',showCheckpointBonus:true,displayTime:undefined};
  expect(model(checkpoint).showCornerEntry).toBe(false);
  const choice={initialized:true,visible:true,locked:false,raceEpoch:2,routeEpoch:3,mapEpoch:1,mapId:1,leftMapId:2,rightMapId:3,selectedSide:0};
  expect(model(undefined,choice).showCornerEntry).toBe(false);
  for(const phase of [0,2,7,8,9])expect(cornerEntryHudModel({...race,phase},entry).showCornerEntry).toBe(false);
  for(const change of [{raceEpoch:4},{routeEpoch:4},{mapId:2},{visible:false},{direction:0}]){
    expect(cornerEntryHudModel(race,{...entry,...change}).showCornerEntry).toBe(false);
  }
});
