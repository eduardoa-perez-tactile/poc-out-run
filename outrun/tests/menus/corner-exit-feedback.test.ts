import {worldTest,expect} from '@gameengine/test';
import type {AudioVoice} from '@gameengine/runtime';
import {RaceState,DrivingState} from '../../src/schema.gen.ts';
import {cornerExitHudModel,raceHudModel,type CornerExitHudState} from '../../src/ui/race-hud-model.ts';
import {RaceAudioController,type RaceAudioBackend,type RaceAudioSample} from '../../src/audio/race-audio.ts';
import {RACE_SOUNDS} from '../../src/content/audio-catalog.ts';

worldTest('corner.exit.presentation compact original bonus yields to race and checkpoint cues and caps displayed speed',({world})=>{
  const race={...world.resource(RaceState),initialized:true,raceEpoch:2,phase:1,resumePhase:1,phaseTicks:120,remainingTicks:9000};
  const driver={...world.resource(DrivingState),legacySpeed:200};
  const exit:CornerExitHudState={initialized:true,raceEpoch:2,quality:1,boostTicks:54,extraSpeed:12,noticeTicks:60};
  const clean=raceHudModel(race,driver,0,undefined,undefined,undefined,{...exit,quality:0,extraSpeed:8});
  expect(clean.bonus).toBe('CLEAN EXIT · +13 KM/H');expect(clean.showBonus).toBe(false);expect(clean.showNotice).toBe(false);
  const great=raceHudModel(race,driver,0,undefined,undefined,undefined,exit);
  expect(great.bonus).toBe('GREAT EXIT · +20 KM/H');expect(great.speed).toBe('349');
  const slip={initialized:true,raceEpoch:2,chargeTicks:0,armedTicks:0,boostTicks:90,extraSpeed:20};
  expect(raceHudModel(race,driver,0,undefined,undefined,slip,exit).speed).toBe('363');
  expect(raceHudModel({...race,phaseTicks:0},driver,0,undefined,undefined,undefined,exit).showBonus).toBe(false);
  const checkpoint={routeTree:'',checkpointLap:'',showCheckpoint:true,checkpointBonus:'+60 SEC',showCheckpointBonus:true,timeReward:true,displayTime:undefined};
  expect(raceHudModel(race,driver,0,checkpoint,undefined,undefined,exit).showBonus).toBe(false);
  expect(cornerExitHudModel({...race,phase:8},exit).showExit).toBe(false);
  expect(cornerExitHudModel(race,{...exit,noticeTicks:0}).showExit).toBe(false);
  expect(cornerExitHudModel({...race,raceEpoch:3},exit).extraSpeed).toBe(0);
  const finish=raceHudModel({...race,phase:5,bonusDeciseconds:100},driver,0,undefined,undefined,undefined,exit);
  expect(finish.notice).toBe('GOAL!');expect(finish.bonus).toBe('TIME BONUS 10.0 S');
});

worldTest('corner.exit.presentation original score cue is quiet once-only and consumes paused muted expired and historical rewards',()=>{
  const played:{key:string;volume:number}[]=[];
  const backend:RaceAudioBackend={voice(key,options){played.push({key,volume:options.volume??1});return {set(){},stop(){}}as AudioVoice;},music(){},stopMusic(){}};
  let muted=false;
  const controller=new RaceAudioController(backend,()=>({radio:0,muted,musicVolume:0,sfxVolume:1}));
  const sample:RaceAudioSample={active:true,raceEpoch:1,phase:1,resumePhase:1,countdownTicks:0,remainingTicks:9000,checkpoints:0,passes:0,
    speed:0,gear:0,held:0,crashPhase:0,impacts:0,skidding:false,offRoad:false,traffic:0,trafficPan:0,
    cornerExits:1,cornerExitNoticeTicks:60,cornerExitQuality:1};
  const rewards=()=>played.filter(x=>x.key===RACE_SOUNDS.scoreBonus);
  controller.sample(sample,0);expect(rewards().length).toBe(0);
  controller.sample({...sample,cornerExits:2},.1);controller.sample({...sample,cornerExits:2},.2);
  expect(rewards().length).toBe(1);expect(rewards()[0]!.volume).toBeCloseTo(.26,6);
  controller.sample({...sample,cornerExits:3,cornerExitNoticeTicks:0},.3);
  controller.sample({...sample,cornerExits:4,phase:8},.4);controller.sample({...sample,cornerExits:4},.5);
  muted=true;controller.sample({...sample,cornerExits:5},.6);muted=false;controller.sample({...sample,cornerExits:5},.7);
  controller.setForeground(false);controller.sample({...sample,cornerExits:6},.8);
  controller.setForeground(true);controller.sample({...sample,cornerExits:6},.9);
  controller.sample({...sample,raceEpoch:2,cornerExits:7},1);
  expect(rewards().length).toBe(1);
  controller.sample({...sample,raceEpoch:2,cornerExits:8,cornerExitQuality:0},1.1);
  expect(rewards().length).toBe(2);expect(rewards()[1]!.volume).toBeCloseTo(.18,6);
  controller.dispose();
});
