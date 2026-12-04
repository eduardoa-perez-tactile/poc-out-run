import {worldTest,expect} from '@gameengine/test';
import type {AudioVoice} from '@gameengine/runtime';
import {RaceAudioController,type RaceAudioBackend,type RaceAudioSample} from '../../src/audio/race-audio.ts';
import {RACE_SOUNDS} from '../../src/content/audio-catalog.ts';
worldTest('on.car urgent advice cues once and yields to danger pause and mute',()=>{
  const keys:string[]=[];
  const backend:RaceAudioBackend={voice(key){keys.push(key);return {set(){},stop(){}} as AudioVoice;},music(){},stopMusic(){}};
  const prefs={radio:0,muted:false,musicVolume:.6,sfxVolume:1},controller=new RaceAudioController(backend,()=>prefs);
  const base:RaceAudioSample={active:true,raceEpoch:1,phase:1,resumePhase:1,countdownTicks:0,remainingTicks:9600,
    checkpoints:0,passes:0,speed:180,gear:1,held:1,crashPhase:0,impacts:0,skidding:false,offRoad:false,traffic:0,trafficPan:0,
    cornerAdvice:0,cornerAdviceMap:1};
  const cues=()=>keys.filter(k=>k===RACE_SOUNDS.semaphorePrepare).length;
  controller.sample(base,0);controller.sample({...base,cornerAdvice:2},.2);expect(cues()).toBe(1);
  controller.sample({...base,cornerAdvice:2},.4);expect(cues()).toBe(1);
  controller.sample({...base,cornerAdvice:2,phase:8},1.5);
  controller.sample({...base,cornerAdvice:2},1.6);expect(cues()).toBe(1);
  controller.sample(base,2);prefs.muted=true;controller.sample({...base,cornerAdvice:2},2.1);expect(cues()).toBe(1);
  prefs.muted=false;controller.sample({...base,cornerAdvice:2},2.2);expect(cues()).toBe(1);
  controller.sample(base,3);controller.sample({...base,cornerAdvice:2,warningLevel:2},3.2);
  expect(cues()).toBe(2); // one collision cue, no second advisory voice
  controller.dispose();
});
