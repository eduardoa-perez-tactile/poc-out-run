import {worldTest,expect} from '@gameengine/test';
import type {AudioVoice} from '@gameengine/runtime';
import {advanceCarFeedback,emptyCarFeedback,cornerSlidePose,type CarFeedbackInput} from '../../src/render/car-feedback-math.ts';
import {RaceAudioController,type RaceAudioBackend,type RaceAudioSample} from '../../src/audio/race-audio.ts';
import {RACE_SOUNDS} from '../../src/content/audio-catalog.ts';

worldTest('corner.slide.feedback original yaw wheel smoke and lean recover without changing simulation',({world})=>{
  const hash=world.hash();
  const sample:CarFeedbackInput={step:1,routeEpoch:1,acceptedCount:0,active:true,paused:false,crashing:false,
    speed:170,steering:0,braking:false,skidding:false,leftEffect:0,rightEffect:0,impactDirection:1};
  const neutral=advanceCarFeedback(emptyCarFeedback(),sample);
  expect([neutral.leftType,neutral.rightType]).toEqual([0,0]);
  const sliding=advanceCarFeedback(neutral,{...sample,step:2,slideSlip:.6});
  expect([sliding.leftType,sliding.rightType]).toEqual([1,1]);
  expect(sliding.lean<0&&sliding.lean>=-.04).toBe(true);
  expect(cornerSlidePose(0,20,.6)).toEqual({pose:1,sample:2});
  expect(cornerSlidePose(12,20,-.6)).toEqual({pose:14,sample:2});
  expect(cornerSlidePose(2,20,.6)).toEqual({pose:2,sample:20}); // countersteering owns the pose
  expect(cornerSlidePose(18,3,.6)).toEqual({pose:18,sample:3}); // crash art stays intact
  expect(cornerSlidePose(0,20,.05)).toEqual({pose:0,sample:20});
  const paused=advanceCarFeedback(sliding,{...sample,step:10,slideSlip:.6,paused:true});
  expect([paused.lean,paused.leftAge]).toEqual([sliding.lean,sliding.leftAge]);
  let recovered=sliding;
  for(let step=3;step<=45;step++)recovered=advanceCarFeedback(recovered,{...sample,step});
  expect([recovered.leftType,recovered.rightType]).toEqual([0,0]);
  expect(Math.abs(recovered.lean)<Math.abs(sliding.lean)).toBe(true);
  expect(advanceCarFeedback(sliding,{...sample,step:3,crashing:true}).enabled).toBe(false);
  expect(world.hash()).toBe(hash);
});

worldTest('corner.slide.feedback existing tire loop follows grip and stops on recovery pause mute and reset',()=>{
  const started:{key:string;volume:number;pitch:number;stopped:boolean}[]=[];
  const backend:RaceAudioBackend={voice(key,options){
    const row={key,volume:options.volume??1,pitch:options.pitch??1,stopped:false};started.push(row);
    return {set(value){if(value.volume!==undefined)row.volume=value.volume;if(value.pitch!==undefined)row.pitch=value.pitch;},stop(){row.stopped=true;}} as AudioVoice;
  },music(){},stopMusic(){}};
  const preferences={radio:0,muted:false,musicVolume:0,sfxVolume:1};
  const controller=new RaceAudioController(backend,()=>preferences);
  const sample:RaceAudioSample={active:true,raceEpoch:1,phase:1,resumePhase:1,countdownTicks:0,remainingTicks:9000,
    checkpoints:0,passes:0,speed:170,gear:1,held:1,crashPhase:0,impacts:0,skidding:false,offRoad:false,traffic:0,trafficPan:0};
  const tires=()=>started.filter(row=>row.key===RACE_SOUNDS.skid);
  controller.sample(sample,0);expect(tires().length).toBe(0);
  controller.sample({...sample,sliding:true,slideGrip:.9},.1);
  const quiet=tires()[0]!.volume;
  controller.sample({...sample,sliding:true,slideGrip:.65},.2);
  expect(tires().length).toBe(1);expect(tires()[0]!.volume>quiet).toBe(true);
  controller.sample({...sample,sliding:true,slideGrip:.65},.3);expect(tires().length).toBe(1);
  controller.sample(sample,.4);expect(tires()[0]!.stopped).toBe(true);
  controller.sample({...sample,sliding:true,slideGrip:.8},.5);
  controller.sample({...sample,phase:8,sliding:true,slideGrip:.8},.6);expect(tires()[1]!.stopped).toBe(true);
  preferences.muted=true;controller.sample({...sample,sliding:true,slideGrip:.65},.7);expect(tires().length).toBe(2);
  preferences.muted=false;controller.sample({...sample,raceEpoch:2},.8);expect(tires().length).toBe(2);
  controller.dispose();
});
