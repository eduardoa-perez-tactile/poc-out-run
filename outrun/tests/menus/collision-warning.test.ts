import {worldTest,expect} from '@gameengine/test';
import type {AudioVoice} from '@gameengine/runtime';
import {CollisionWarningState} from '../../src/schema.gen.ts';
import {closingTrafficThreat} from '../../src/render/collision-warning-math.ts';
import {createEmptyTrafficPool} from '../../src/sim/traffic-math.ts';
import {originalRouteSources} from '../../src/content/route-boot.ts';
import {RaceAudioController,type RaceAudioBackend,type RaceAudioSample} from '../../src/audio/race-audio.ts';
import {RACE_SOUNDS} from '../../src/content/audio-catalog.ts';

worldTest('collision.warning predicts closing path time and ignores adjacent behind departing or protected cars',({world})=>{
  const data=originalRouteSources().get(1,0),pool={...createEmptyTrafficPool(),initialized:true,epoch:1};
  pool.parked=pool.parked.map(()=>1);pool.parked[0]=0;pool.active[0]=1;pool.generation[0]=1;pool.speed[0]=100;
  const player={z:45702,lateral:0,previousLateral:0,speed:200};
  const coordinates={initialized:true,routeEpoch:1,mapEpoch:1,originZ:0,rawZ:Array(32).fill(0),previousRawZ:Array(32).fill(0)};
  const put=(gap:number)=>{coordinates.rawZ[0]=player.z+gap;coordinates.previousRawZ[0]=coordinates.rawZ[0]-100;};
  put(6750);expect(closingTrafficThreat(data,pool,coordinates,player)?.level).toBe(1);
  put(2550);expect(closingTrafficThreat(data,pool,coordinates,player)?.level).toBe(2);
  put(2000);expect(closingTrafficThreat(data,pool,coordinates,{...player,speed:90})).toBe(null);
  put(-300);expect(closingTrafficThreat(data,pool,coordinates,player)).toBe(null);
  put(6750);pool.offset[0]=pool.previousOffset[0]=.8;
  expect(closingTrafficThreat(data,pool,coordinates,player)).toBe(null);
  pool.offset[0]=pool.previousOffset[0]=.5;
  expect(closingTrafficThreat(data,pool,coordinates,{...player,previousLateral:-.02})?.slot).toBe(0);
  expect(closingTrafficThreat(data,pool,coordinates,{...player,previousLateral:.02})).toBe(null);
  pool.offset[0]=pool.previousOffset[0]=0;
  const grace={mapId:1,id:0,epoch:1,generation:1};
  expect(closingTrafficThreat(data,pool,coordinates,{...player,grace})).toBe(null);
  pool.generation[0]=2;expect(closingTrafficThreat(data,pool,coordinates,{...player,grace})?.slot).toBe(0);
  const hash=world.hash();world.setResource(CollisionWarningState,{active:true,level:2,left:-.2,right:.2,top:0,bottom:-.3});
  expect(world.hash()).toBe(hash);
});

worldTest('collision.warning original urgent beep escalates once and respects cooldown pause mute reset and disposal',()=>{
  const voices:{key:string;volume:number;stopped:boolean}[]=[];
  const backend:RaceAudioBackend={voice(key,options){
    const row={key,volume:options.volume??1,stopped:false};voices.push(row);
    return {set(){},stop(){row.stopped=true;}} as AudioVoice;
  },music(){},stopMusic(){}};
  const prefs={radio:0,muted:false,musicVolume:0,sfxVolume:1},controller=new RaceAudioController(backend,()=>prefs);
  const sample:RaceAudioSample={active:true,raceEpoch:1,phase:1,resumePhase:1,countdownTicks:0,remainingTicks:9000,
    checkpoints:0,passes:0,speed:180,gear:1,held:1,crashPhase:0,impacts:0,
    skidding:false,offRoad:false,traffic:0,trafficPan:0,warningLevel:0};
  const beeps=()=>voices.filter(v=>v.key===RACE_SOUNDS.semaphorePrepare);
  controller.sample(sample,0);controller.sample({...sample,warningLevel:1},.1);expect(beeps().length).toBe(0);
  controller.sample({...sample,warningLevel:2},.2);controller.sample({...sample,warningLevel:2},.25);
  expect(beeps().length).toBe(1);expect(beeps()[0]!.volume).toBe(.24);
  controller.sample(sample,.3);controller.sample({...sample,warningLevel:2},.4);expect(beeps().length).toBe(1);
  controller.sample({...sample,warningLevel:2,phase:8},.5);expect(beeps()[0]!.stopped).toBe(true);
  controller.sample({...sample,warningLevel:2},1);expect(beeps().length).toBe(1);
  prefs.muted=true;controller.sample(sample,1.1);controller.sample({...sample,warningLevel:2},1.2);
  prefs.muted=false;controller.sample({...sample,warningLevel:2},1.3);expect(beeps().length).toBe(1);
  controller.sample({...sample,raceEpoch:2},1.4);controller.sample({...sample,raceEpoch:2,warningLevel:2},1.5);
  expect(beeps().length).toBe(2);controller.dispose();expect(beeps().every(v=>v.stopped)).toBe(true);
});
