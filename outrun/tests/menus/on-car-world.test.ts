import {worldTest,expect} from '@gameengine/test';
import {RaceState,DrivingState} from '../../src/schema.gen.ts';
import {raceHudModel} from '../../src/ui/race-hud-model.ts';
worldTest('on.car.hud car signals replace corner draft boost and persistent rival alerts while preserving core speed and outcome',({world})=>{
  const race={...world.resource(RaceState),initialized:true,raceEpoch:2,routeEpoch:3,mapId:1,phase:1,resumePhase:1,phaseTicks:120,remainingTicks:9000};
  const driving={...world.resource(DrivingState),legacySpeed:180};
  const slipstream={initialized:true,raceEpoch:2,chargeTicks:30,armedTicks:0,boostTicks:45,extraSpeed:20};
  const rival={initialized:true,raceEpoch:2,routeEpoch:3,phase:1,gap:7000,cruiseSpeed:160,noticeTicks:0,isFinal:false};
  const entry={initialized:true,visible:true,raceEpoch:2,routeEpoch:3,mapEpoch:1,mapId:1,direction:1,severity:3,advice:2};
  const choice={initialized:true,visible:true,locked:false,raceEpoch:2,routeEpoch:3,mapEpoch:1,mapId:1,leftMapId:2,rightMapId:3,selectedSide:0};
  const model=raceHudModel(race,driving,0,undefined,undefined,slipstream,undefined,choice,rival,entry);
  expect(model.showRouteChoice).toBe(false);
  expect(model.showCornerEntry).toBe(false);expect(model.showBoost).toBe(false);expect(model.showDraft).toBe(false);expect(model.showRival).toBe(false);
  expect(model.speed).toBe('330');expect(model.time).toBe('150');
  const won=raceHudModel(race,driving,0,undefined,undefined,undefined,undefined,undefined,{...rival,phase:2,noticeTicks:90});
  expect(won.showRival).toBe(true);expect(won.rivalLabel).toBe('RIVAL BEATEN +50,000');
});
