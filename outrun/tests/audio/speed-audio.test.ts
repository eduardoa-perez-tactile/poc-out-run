import {worldTest,expect} from '@gameengine/test';
import type {AudioVoice} from '@gameengine/runtime';
import {RaceAudioController,type RaceAudioBackend,type RaceAudioSample,type RaceAudioSettings} from '../../src/audio/race-audio.ts';
import {RACE_SOUNDS} from '../../src/content/audio-catalog.ts';
function fixture(){
  const started:{key:string;volume:number;stopped:boolean}[]=[];
  const prefs:RaceAudioSettings={radio:0,muted:false,musicVolume:.65,sfxVolume:1};
  const backend:RaceAudioBackend={voice(key,options){const row={key,volume:options.volume??1,stopped:false};started.push(row);
    return {set(change){row.volume=change.volume??row.volume;},stop(){row.stopped=true;}}as AudioVoice;},music(){},stopMusic(){}};
  const controller=new RaceAudioController(backend,()=>prefs);
  const sample:RaceAudioSample={active:true,raceEpoch:1,phase:1,resumePhase:1,countdownTicks:0,remainingTicks:9600,checkpoints:0,passes:0,
    speed:0,gear:1,held:0,crashPhase:0,impacts:0,skidding:false,offRoad:false,traffic:0,trafficPan:0};
  return {started,prefs,controller,sample,wind:()=>started.filter(x=>x.key===RACE_SOUNDS.speedWind).at(-1)!,road:()=>started.filter(x=>x.key===RACE_SOUNDS.speedRoad).at(-1)!};
}
worldTest('speed.audio original wind and tire beds build with speed boost smoothly and recede with braking',({world})=>{
  const hash=world.hash(),{controller,sample,started,wind,road}=fixture();
  controller.sample(sample,0);expect(started.some(x=>x.key===RACE_SOUNDS.speedWind||x.key===RACE_SOUNDS.speedRoad)).toBe(false);
  for(let i=1;i<=30;i++)controller.sample({...sample,speed:225},i/60);
  const cruise=wind().volume,roadCruise=road().volume;
  expect(cruise>.09&&cruise<.121).toBe(true);expect(roadCruise>.04&&roadCruise<.056).toBe(true);
  controller.sample({...sample,speed:225,boosting:true},31/60);const first=wind().volume;
  expect(first>=cruise&&first<.18).toBe(true);
  for(let i=32;i<=70;i++)controller.sample({...sample,speed:225,boosting:true},i/60);
  expect(wind().volume>cruise).toBe(true);expect(wind().volume<=.18).toBe(true);
  const boosted=wind().volume;
  controller.sample({...sample,speed:60,held:2},71/60);expect(wind().volume<boosted&&wind().volume>0).toBe(true);
  for(let i=72;i<=160;i++)controller.sample({...sample,speed:0,held:2},i/60);
  expect(wind().stopped).toBe(true);expect(road().stopped).toBe(true);
  controller.dispose();expect(world.hash()).toBe(hash);
});
worldTest('speed.audio beds respect SFX mute pause resume preparation background and race ownership',()=>{
  const {controller,sample,prefs,started,wind,road}=fixture();
  for(let i=0;i<30;i++)controller.sample({...sample,speed:225,boosting:true},i/60);
  expect(wind().volume>.1).toBe(true);
  controller.sample({...sample,speed:225,phase:8},.6);expect(wind().stopped&&road().stopped).toBe(true);
  const count=started.length;controller.sample({...sample,speed:225,phase:9},.8);expect(started.length).toBe(count);
  prefs.sfxVolume=.25;controller.settingsChanged();controller.sample({...sample,speed:225},1);
  expect(wind().volume<.03&&wind().volume>0).toBe(true);
  prefs.muted=true;controller.settingsChanged();expect(wind().stopped&&road().stopped).toBe(true);
  prefs.muted=false;controller.settingsChanged();controller.sample({...sample,speed:225},1.1);
  controller.setForeground(false);expect(wind().stopped&&road().stopped).toBe(true);
  controller.setForeground(true);controller.sample({...sample,speed:225,phase:9},1.2);expect(controller.voiceCount).toBe(0);
  controller.sample({...sample,speed:225,raceEpoch:2},1.3);const newest=wind();expect(newest.volume<.03).toBe(true);
  controller.sample({...sample,active:false,raceEpoch:2},1.4);expect(controller.voiceCount).toBe(0);expect(started.every(x=>x.stopped)).toBe(true);
});
