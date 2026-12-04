import {worldTest,expect} from '@gameengine/test';
import type {AudioVoice} from '@gameengine/runtime';
import {RaceAudioController,type RaceAudioBackend,type RaceAudioSample} from '../../src/audio/race-audio.ts';
import {RACE_SOUNDS} from '../../src/content/audio-catalog.ts';
worldTest('corner.entry audio eases original tire voice into slide and stops on grip return pause mute and background',({world})=>{
  const hash=world.hash(),voices:{key:string;gain:number;stopped:boolean}[]=[];
  const backend:RaceAudioBackend={voice(key,options){const row={key,gain:options.volume??1,stopped:false};voices.push(row);
    return {set(options){row.gain=options.volume??row.gain;},stop(){row.stopped=true;}}as AudioVoice;},music(){},stopMusic(){}};
  const prefs={radio:0,muted:false,musicVolume:.6,sfxVolume:1},controller=new RaceAudioController(backend,()=>prefs);
  const sample:RaceAudioSample={active:true,raceEpoch:1,phase:1,resumePhase:1,countdownTicks:0,remainingTicks:9600,checkpoints:0,passes:0,
    speed:180,gear:1,held:1,crashPhase:0,impacts:0,skidding:false,offRoad:false,traffic:0,trafficPan:0};
  const tires=()=>voices.filter(v=>v.key===RACE_SOUNDS.skid);
  controller.sample(sample,0);expect(tires().length).toBe(0);
  controller.sample({...sample,gripWarning:.5},.1);expect(tires().length).toBe(1);const tire=tires()[0]!,early=tire.gain;
  expect(early>0&&early<.18).toBe(true);
  controller.sample({...sample,sliding:true,slideGrip:.8,gripWarning:.8},.2);expect(tires().length).toBe(1);expect(tire.gain>early).toBe(true);
  controller.sample(sample,.3);expect(tire.stopped).toBe(true);
  controller.sample({...sample,gripWarning:1},.4);controller.sample({...sample,phase:8,gripWarning:1},.5);expect(controller.voiceCount).toBe(0);
  prefs.muted=true;controller.sample({...sample,gripWarning:1},.6);expect(controller.voiceCount).toBe(0);
  prefs.muted=false;controller.sample({...sample,gripWarning:1},.7);controller.setForeground(false);expect(controller.voiceCount).toBe(0);
  controller.dispose();expect(world.hash()).toBe(hash);
});
