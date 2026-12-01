import {worldTest,expect} from '@gameengine/test';
import type {AudioVoice} from '@gameengine/runtime';
import {nearMissHudModel,type NearMissHudState} from '../../src/ui/race-hud-model.ts';
import {RaceAudioController,type RaceAudioBackend,type RaceAudioSample} from '../../src/audio/race-audio.ts';
import {RACE_SOUNDS} from '../../src/content/audio-catalog.ts';

worldTest('near.miss.presentation HUD keeps the road clear and freezes with combo racing time',()=>{
  const race={initialized:true,raceEpoch:2,phase:1,resumePhase:1};
  const combo:NearMissHudState={initialized:true,raceEpoch:2,chain:3,multiplier:2,idleTicks:12,holdTicks:360,totalEvents:3,lastSide:-1,lastPoints:20000};
  const hud=nearMissHudModel(race,combo);
  expect(hud.comboLabel).toBe('COMBO x2 · 97%');expect(hud.nearMissLabel).toBe('NEAR MISS +20,000');
  expect([hud.showCombo,hud.showNearMiss,hud.nearLeft,hud.nearRight]).toEqual([true,true,true,false]);
  expect(nearMissHudModel({...race,phase:8},combo)).toEqual(hud);
  expect(nearMissHudModel(race,{...combo,idleTicks:30}).showNearMiss).toBe(false);
  expect(nearMissHudModel({...race,raceEpoch:3},combo).showCombo).toBe(false);
  expect(nearMissHudModel({...race,phase:6},combo).showNearMiss).toBe(false);
  expect(nearMissHudModel(race,{...combo,lastSide:1}).nearRight).toBe(true);
});
worldTest('near.miss.presentation whoosh is directional short deduplicated and replaces pass horn',()=>{
  const started:{key:string;pan:number;stopped:boolean}[]=[];
  const backend:RaceAudioBackend={voice(key,options){const row={key,pan:options.pan??0,stopped:false};started.push(row);return {set(){},stop(){row.stopped=true;}} as AudioVoice;},music(){},stopMusic(){}};
  const controller=new RaceAudioController(backend,()=>({radio:0,muted:false,musicVolume:0,sfxVolume:1}));
  const sample:RaceAudioSample={active:true,raceEpoch:1,phase:1,resumePhase:1,countdownTicks:0,remainingTicks:9000,checkpoints:0,passes:0,speed:120,gear:1,held:1,crashPhase:0,impacts:0,skidding:false,offRoad:false,traffic:0,trafficPan:0,nearMisses:0,nearSide:-1};
  controller.sample(sample,0);controller.sample({...sample,nearMisses:1,passes:1},.1);controller.sample({...sample,nearMisses:1,passes:1},.2);
  const whooshes=started.filter(row=>row.key===RACE_SOUNDS.drift);
  expect(whooshes.length).toBe(1);expect(whooshes[0]!.pan).toBe(-1);
  expect(started.filter(row=>row.key===RACE_SOUNDS.horn1).length).toBe(0);
  controller.sample({...sample,nearMisses:1,passes:1},.3);expect(whooshes[0]!.stopped).toBe(true);
  controller.sample({...sample,nearMisses:1,passes:1,phase:8},.4);
  controller.sample({...sample,nearMisses:1,passes:1},.5);
  expect(started.filter(row=>row.key===RACE_SOUNDS.drift).length).toBe(1);
  controller.deactivate();
});
