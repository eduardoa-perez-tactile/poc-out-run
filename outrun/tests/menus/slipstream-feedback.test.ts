import {worldTest,expect} from '@gameengine/test';
import type {AudioVoice} from '@gameengine/runtime';
import {RaceState,DrivingState} from '../../src/schema.gen.ts';
import {slipstreamHudModel,raceHudModel,type SlipstreamHudState} from '../../src/ui/race-hud-model.ts';
import {RaceAudioController,type RaceAudioBackend,type RaceAudioSample} from '../../src/audio/race-audio.ts';
import {RACE_SOUNDS} from '../../src/content/audio-catalog.ts';

worldTest('slipstream.presentation HUD displays draft charge and actual capped boost without changing simulation',({world})=>{
  const before=world.hash(),race={...world.resource(RaceState),initialized:true,raceEpoch:2,phase:1,resumePhase:1};
  const slip:SlipstreamHudState={initialized:true,raceEpoch:2,chargeTicks:15,armedTicks:0,boostTicks:0,extraSpeed:0};
  const draft=slipstreamHudModel(race,slip);
  expect([draft.showDraft,draft.showBoost,draft.slipstreamLabel]).toEqual([true,false,'DRAFT 50%']);
  expect(slipstreamHudModel(race,{...slip,chargeTicks:30,armedTicks:24}).slipstreamLabel).toBe('DRAFT READY · PULL OUT');
  const boost={...slip,chargeTicks:0,boostTicks:90,extraSpeed:20},hud=slipstreamHudModel(race,boost);
  expect([hud.showDraft,hud.showBoost,hud.slipstreamLabel,hud.extraSpeed]).toEqual([false,true,'BOOST! · 1.5 S',20]);
  expect(slipstreamHudModel({...race,phase:8},boost)).toEqual(hud);
  expect(slipstreamHudModel({...race,raceEpoch:3},boost).extraSpeed).toBe(0);
  expect(slipstreamHudModel({...race,phase:6},boost).showBoost).toBe(false);
  expect(raceHudModel(race,{...world.resource(DrivingState),legacySpeed:200},0,undefined,undefined,boost).speed).toBe('363');
  expect(world.hash()).toBe(before);
});

worldTest('slipstream.presentation source wind cues are short deduplicated and pause mute reset safe',()=>{
  const started:{key:string;loop:boolean;stopped:boolean}[]=[];
  const backend:RaceAudioBackend={voice(key,options){const row={key,loop:options.loop===true,stopped:false};started.push(row);return {set(){},stop(){row.stopped=true;}} as AudioVoice;},music(){},stopMusic(){}};
  const preferences={radio:0,muted:false,musicVolume:0,sfxVolume:1};
  const controller=new RaceAudioController(backend,()=>preferences);
  const sample:RaceAudioSample={active:true,raceEpoch:1,phase:1,resumePhase:1,countdownTicks:0,remainingTicks:9000,checkpoints:0,passes:0,speed:150,gear:1,held:1,crashPhase:0,impacts:0,skidding:false,offRoad:false,traffic:0,trafficPan:0,draftCharge:0,boosting:false,boostCount:0,nearMisses:0};
  const winds=()=>started.filter(row=>row.key===RACE_SOUNDS.drift&&!row.loop);
  controller.sample(sample,0);controller.sample({...sample,draftCharge:15},.1);controller.sample({...sample,draftCharge:20},.2);
  expect(winds().length).toBe(1);
  controller.sample({...sample,draftCharge:20},.23);expect(winds()[0]!.stopped).toBe(true);
  const boosting={...sample,boosting:true,boostCount:1};
  controller.sample(boosting,.3);controller.sample({...boosting,nearMisses:1,passes:1},.35);
  expect(winds().length).toBe(2);expect(started.filter(row=>row.key===RACE_SOUNDS.horn1).length).toBe(0);
  controller.sample({...boosting,nearMisses:1,passes:1},.56);expect(winds()[1]!.stopped).toBe(true);
  controller.sample({...boosting,nearMisses:1,passes:1,phase:8},.6);controller.sample({...boosting,nearMisses:1,passes:1},.7);
  expect(winds().length).toBe(2);
  preferences.muted=true;controller.sample({...sample,raceEpoch:2},.8);controller.sample({...sample,raceEpoch:2,draftCharge:15},.9);
  expect(winds().length).toBe(2);controller.deactivate();
});
