import {worldTest,expect} from '@gameengine/test';
import {RaceState,DrivingState} from '../../src/schema.gen.ts';
import {raceHudModel} from '../../src/ui/race-hud-model.ts';
import {originalRouteSources} from '../../src/content/route-boot.ts';
import {buildSourceRoad,sourceProjectionBuffers,sourceProjectionStats} from '../../src/render/source-projection.ts';
import {ProjectionBuffers} from '../../src/render/projection-buffers.ts';
import {appendRoadsideChevrons,hasAuthoredChevron,ROADSIDE_CHEVRON_QUADS,type RoadsideChevronCue} from '../../src/render/roadside-chevrons.ts';

worldTest('on.car.world original chevrons occupy actual outside bend rows with mirroring clipping and authored duplicate suppression',({world})=>{
  const hash=world.hash(),sources=originalRouteSources(),data=sources.get(1,0),aspect=16/9;
  const bend=data.segments.findIndex(row=>Math.abs(row.curve)>=.75);
  expect(bend>70).toBe(true);
  const cue:RoadsideChevronCue={active:true,bendRow:bend,direction:Math.sign(data.segments[bend]!.curve),roadSide:0,boundaryRow:data.swapLine};
  buildSourceRoad(data,(bend-70)*150-702,0,aspect);
  const signs=new ProjectionBuffers(ROADSIDE_CHEVRON_QUADS);signs.reset();
  let count=0;for(const row of [bend+60,bend+30,bend])count+=appendRoadsideChevrons(signs,data,row,aspect,cue);
  expect(count>0&&count<=ROADSIDE_CHEVRON_QUADS).toBe(true);
  expect(signs.positions.every(Number.isFinite)).toBe(true);
  for(let q=0;q<signs.count;q++){
    expect(signs.colors[q*16+3]).toBe(0);
  }
  const base=Math.floor(sourceProjectionStats.cameraOriginZ/150),n=bend-base;
  const behind=new ProjectionBuffers(ROADSIDE_CHEVRON_QUADS);behind.reset();
  expect(appendRoadsideChevrons(behind,data,bend,aspect,{...cue,boundaryRow:bend-1})).toBe(0);
  const oldClip=sourceProjectionBuffers.clip[n]!;sourceProjectionBuffers.clip[n]=100;
  expect(appendRoadsideChevrons(behind,data,bend,aspect,cue)).toBe(0);sourceProjectionBuffers.clip[n]=oldClip;
  const mirrored=data.segments.findIndex(row=>row.mirror&&Math.abs(row.curve)>=.75);
  const mirrorCue={...cue,bendRow:mirrored,direction:-Math.sign(data.segments[mirrored]!.curve),roadSide:1,boundaryRow:data.lastLine};
  buildSourceRoad(data,(mirrored-70)*150-702,data.segments[mirrored-70]!.gap/1600,aspect);
  signs.reset();expect(appendRoadsideChevrons(signs,data,mirrored,aspect,mirrorCue)>0).toBe(true);
  const marked=sources.get(2,0),object=marked.objects.find(o=>o.sha256==='a0b337537659ef3a8ab3c4e42236049c946f8e029f48e185463df12075392a84')!;
  const placement=marked.placements.find(p=>marked.definitions[p.definition]!.objectId===object.id)!;
  const authored={...cue,bendRow:placement.segment,direction:1,roadSide:Number(marked.definitions[placement.definition]!.side)};
  expect(hasAuthoredChevron(marked,placement.segment,authored)).toBe(true);
  expect(world.hash()).toBe(hash);
});
worldTest('on.car.hud car signals replace corner draft boost and persistent rival alerts while preserving core speed and outcome',({world})=>{
  const race={...world.resource(RaceState),initialized:true,raceEpoch:2,routeEpoch:3,mapId:1,phase:1,resumePhase:1,phaseTicks:120,remainingTicks:9000};
  const driving={...world.resource(DrivingState),legacySpeed:180};
  const slipstream={initialized:true,raceEpoch:2,chargeTicks:30,armedTicks:0,boostTicks:45,extraSpeed:20};
  const rival={initialized:true,raceEpoch:2,routeEpoch:3,phase:1,gap:7000,cruiseSpeed:160,noticeTicks:0,isFinal:false};
  const entry={initialized:true,visible:true,raceEpoch:2,routeEpoch:3,mapEpoch:1,mapId:1,direction:1,severity:3,advice:2};
  const model=raceHudModel(race,driving,0,undefined,undefined,slipstream,undefined,undefined,rival,entry);
  expect(model.showCornerEntry).toBe(false);expect(model.showBoost).toBe(false);expect(model.showDraft).toBe(false);expect(model.showRival).toBe(false);
  expect(model.speed).toBe('330');expect(model.time).toBe('150');
  const won=raceHudModel(race,driving,0,undefined,undefined,undefined,undefined,undefined,{...rival,phase:2,noticeTicks:90});
  expect(won.showRival).toBe(true);expect(won.rivalLabel).toBe('RIVAL BEATEN +50,000');
});
