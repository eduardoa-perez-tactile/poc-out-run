import {worldTest,expect} from '@gameengine/test';
import type {AudioVoice} from '@gameengine/runtime';
import {RaceAudioController,type RaceAudioBackend,type RaceAudioSample} from '../../src/audio/race-audio.ts';
import {RACE_SOUNDS} from '../../src/content/audio-catalog.ts';

worldTest('collision.impact.feedback heavy contact uses a firmer original cue once and respects pause mute and reset',()=>{
  const started:{key:string;volume:number;loop:boolean;stopped:boolean}[]=[];
  const backend:RaceAudioBackend={voice(key,options){
    const row={key,volume:options.volume??1,loop:options.loop===true,stopped:false};started.push(row);
    return {set(){},stop(){row.stopped=true;}} as AudioVoice;
  },music(){},stopMusic(){}};
  const preferences={radio:0,muted:false,musicVolume:0,sfxVolume:1};
  const controller=new RaceAudioController(backend,()=>preferences);
  const sample:RaceAudioSample={active:true,raceEpoch:1,phase:1,resumePhase:1,countdownTicks:0,remainingTicks:9000,
    checkpoints:0,passes:0,speed:150,gear:1,held:1,crashPhase:0,impacts:0,
    skidding:false,offRoad:false,traffic:0,trafficPan:0};
  const impacts=()=>started.filter(row=>row.key===RACE_SOUNDS.crash&&!row.loop);
  controller.sample(sample,0);
  controller.sample({...sample,impacts:1},.1);
  expect(impacts().map(row=>row.volume)).toEqual([.25]);
  controller.sample({...sample,impacts:1,heavyImpact:true},.15);
  expect(impacts().length).toBe(1);
  const heavy={...sample,impacts:2,heavyImpact:true};
  controller.sample(heavy,.2);controller.sample(heavy,.25);
  expect(impacts().map(row=>row.volume)).toEqual([.25,.45]);
  expect(started.some(row=>row.key===RACE_SOUNDS.womanCrash)).toBe(false);
  expect(started.some(row=>row.key===RACE_SOUNDS.drift&&row.loop)).toBe(false);
  controller.sample({...heavy,phase:8},.3);
  expect(impacts().every(row=>row.stopped)).toBe(true);
  controller.sample(heavy,.4);expect(impacts().length).toBe(2);
  preferences.muted=true;controller.sample({...heavy,impacts:3},.5);
  preferences.muted=false;controller.sample({...heavy,impacts:3},.6);
  expect(impacts().length).toBe(2);
  controller.sample({...sample,raceEpoch:2},.7);expect(impacts().length).toBe(2);
  controller.sample({...sample,raceEpoch:2,impacts:1,heavyImpact:true},.8);
  expect(impacts().map(row=>row.volume)).toEqual([.25,.45,.45]);
  controller.dispose();expect(impacts().every(row=>row.stopped)).toBe(true);
});
