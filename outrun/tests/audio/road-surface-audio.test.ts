import {worldTest,expect} from '@gameengine/test';
import type {AudioVoice} from '@gameengine/runtime';
import {RaceAudioController,type RaceAudioBackend,type RaceAudioSample} from '../../src/audio/race-audio.ts';
import {RACE_SOUNDS} from '../../src/content/audio-catalog.ts';
import {sampleRoadSurface} from '../../src/sim/road-surface-math.ts';
worldTest('surface.audio original tire loop changes with terrain and edge chatter then stops on road pause and mute',({world})=>{
  const hash=world.hash(),voices:{key:string;pitch:number;gain:number;stopped:boolean}[]=[];
  const backend:RaceAudioBackend={voice(key,options){const row={key,pitch:options.pitch??1,gain:options.volume??1,stopped:false};voices.push(row);
    return {set(options){row.pitch=options.pitch??row.pitch;row.gain=options.volume??row.gain;},stop(){row.stopped=true;}}as AudioVoice;},music(){},stopMusic(){}};
  const prefs={radio:0,muted:false,musicVolume:.6,sfxVolume:1},controller=new RaceAudioController(backend,()=>prefs);
  const sample:RaceAudioSample={active:true,raceEpoch:1,phase:1,resumePhase:1,countdownTicks:0,remainingTicks:9600,checkpoints:0,passes:0,
    speed:100,gear:1,held:0,crashPhase:0,impacts:0,skidding:false,offRoad:false,traffic:0,trafficPan:0};
  const tire=()=>voices.filter(v=>v.key===RACE_SOUNDS.offRoad).at(-1)!;
  controller.sample({...sample,roadSurface:sampleRoadSurface(0,0,1)},0);expect(voices.filter(v=>v.key===RACE_SOUNDS.offRoad).length).toBe(0);
  controller.sample({...sample,offRoad:true,roadSurface:sampleRoadSurface(-1.5,0,1)},.1);const sand=tire().pitch;
  controller.sample({...sample,offRoad:true,roadSurface:sampleRoadSurface(-1.5,0,4)},.2);expect(tire().pitch<sand).toBe(true);
  controller.sample({...sample,roadSurface:sampleRoadSurface(0,0,3,3)},.3);expect(tire().pitch>sand).toBe(true);
  controller.sample({...sample,roadSurface:sampleRoadSurface((1831-210)/1600,0,1),surfaceStep:0},.4);const loud=tire().gain;
  controller.sample({...sample,roadSurface:sampleRoadSurface((1831-210)/1600,0,1),surfaceStep:4},.45);expect(tire().gain<loud).toBe(true);
  controller.sample({...sample,roadSurface:sampleRoadSurface(0,0,1)},.5);expect(tire().stopped).toBe(true);
  controller.sample({...sample,offRoad:true,roadSurface:sampleRoadSurface(-1.5,0,2)},.6);
  controller.sample({...sample,phase:8,offRoad:true},.7);expect(controller.voiceCount).toBe(0);
  prefs.muted=true;controller.sample({...sample,offRoad:true,roadSurface:sampleRoadSurface(-1.5,0,1)},.8);expect(controller.voiceCount).toBe(0);
  controller.dispose();expect(world.hash()).toBe(hash);
});
