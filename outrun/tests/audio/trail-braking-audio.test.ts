import {worldTest,expect} from '@gameengine/test';
import type {AudioVoice} from '@gameengine/runtime';
import {RaceAudioController,type RaceAudioBackend,type RaceAudioSample} from '../../src/audio/race-audio.ts';
import {RACE_SOUNDS} from '../../src/content/audio-catalog.ts';
worldTest('braking.feedback original brake and tire voices follow pressure release and slide with lifecycle stops',({world})=>{
  const hash=world.hash(),voices:{key:string;gain:number;pitch:number;stopped:boolean}[]=[];
  const backend:RaceAudioBackend={voice(key,options){const row={key,gain:options.volume??1,pitch:options.pitch??1,stopped:false};voices.push(row);
    return {set(options){row.gain=options.volume??row.gain;row.pitch=options.pitch??row.pitch;},stop(){row.stopped=true;}}as AudioVoice;},music(){},stopMusic(){}};
  const prefs={radio:0,muted:false,musicVolume:.6,sfxVolume:1},controller=new RaceAudioController(backend,()=>prefs);
  const sample:RaceAudioSample={active:true,raceEpoch:1,phase:1,resumePhase:1,countdownTicks:0,remainingTicks:9600,checkpoints:0,passes:0,
    speed:180,gear:1,held:2,crashPhase:0,impacts:0,skidding:false,offRoad:false,traffic:0,trafficPan:0,brakePressure:.25};
  const brakes=()=>voices.filter(v=>v.key===RACE_SOUNDS.brake),tires=()=>voices.filter(v=>v.key===RACE_SOUNDS.skid);
  controller.sample(sample,0);const brake=brakes()[0]!,bite=brake.gain,bitePitch=brake.pitch;
  controller.sample({...sample,brakePressure:1,trailTurnIn:.12},.1);expect(brakes().length).toBe(1);expect(brake.gain>bite&&brake.pitch>bitePitch).toBe(true);
  const full=brake.gain,tire=tires()[0]!,early=tire.gain;
  controller.sample({...sample,held:1,brakePressure:.4,trailTurnIn:.04},.2);expect(brake.stopped).toBe(false);expect(brake.gain<full).toBe(true);
  controller.sample({...sample,brakePressure:.4,trailTurnIn:.12,sliding:true,slideGrip:.8},.3);expect(tires().length).toBe(1);expect(tire.gain>early).toBe(true);
  controller.sample({...sample,held:1,brakePressure:0},.4);expect(brake.stopped).toBe(true);expect(tire.stopped).toBe(true);
  controller.sample(sample,.5);controller.sample({...sample,phase:8},.6);expect(controller.voiceCount).toBe(0);
  prefs.muted=true;controller.sample(sample,.7);expect(controller.voiceCount).toBe(0);
  prefs.muted=false;controller.sample(sample,.8);controller.setForeground(false);expect(controller.voiceCount).toBe(0);
  controller.dispose();expect(world.hash()).toBe(hash);
});
