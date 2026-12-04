import {worldTest,expect} from '@gameengine/test';
import type {AudioVoice} from '@gameengine/runtime';
import {RaceState,DrivingState,RivalEncounter} from '../../src/schema.gen.ts';
import {rivalHudModel,raceHudModel,type RivalHudState} from '../../src/ui/race-hud-model.ts';
import {rivalMarkerSlot,appendRivalMarker} from '../../src/render/rival-marker.ts';
import {ProjectionBuffers} from '../../src/render/projection-buffers.ts';
import {TRAFFIC_COMPOSITE_CAPACITY,TRAFFIC_COMPOSITE_BYTES} from '../../src/render/traffic-buffers.ts';
import {ENVIRONMENT_CAPACITY,ENVIRONMENT_BYTES} from '../../src/render/environment-buffers.ts';
import {RaceAudioController,type RaceAudioBackend,type RaceAudioSample} from '../../src/audio/race-audio.ts';
import {RACE_SOUNDS} from '../../src/content/audio-catalog.ts';
import {createEmptyTrafficPool} from '../../src/sim/traffic-math.ts';

worldTest('on.car.world rival marker follows only its live opponent and stays above the unchanged source bounds',({world})=>{
  const rival={...world.resource(RivalEncounter),initialized:true,phase:1,raceEpoch:2,routeEpoch:3,slot:0,poolEpoch:4,generation:5};
  const pool={...createEmptyTrafficPool(),initialized:true,epoch:4,population:9};
  pool.generation[0]=5;pool.active[0]=1;pool.parked[0]=0;
  expect(rivalMarkerSlot(rival,pool,2,3)).toBe(0);
  for(const change of [{generation:6},{poolEpoch:5},{raceEpoch:3},{routeEpoch:4},{phase:2},{slot:9}])expect(rivalMarkerSlot({...rival,...change},pool,2,3)).toBe(-1);
  pool.parked[0]=1;expect(rivalMarkerSlot(rival,pool,2,3)).toBe(-1);
  const p={left:-.2,right:.2,bottom:-.8,top:-.4,height:.4,depth:.03},before=JSON.stringify(p),marker=new ProjectionBuffers(2);
  marker.reset();expect(appendRivalMarker(marker,p,94,44)).toBe(2);expect(marker.count).toBe(2);
  for(let n=0;n<marker.positions.length;n+=3){expect(marker.positions[n+1]!>p.top).toBe(true);expect(Math.abs(marker.positions[n]!)<.2).toBe(true);expect(marker.positions[n+2]).toBeCloseTo(p.depth,6);}
  for(let n=3;n<marker.colors.length;n+=4)expect(marker.colors[n]).toBe(0);
  expect(JSON.stringify(p)).toBe(before);
  marker.reset();expect(appendRivalMarker(marker,{...p,top:p.bottom},94,44)).toBe(0);
  marker.reset();const tiny={left:-.001,right:.001,bottom:-.402,top:-.4,height:.002,depth:.03};
  expect(appendRivalMarker(marker,tiny,94,44)).toBe(2);
  expect(marker.positions[3]!-marker.positions[9]!).toBeCloseTo(.036,6);
  expect(marker.positions[7]!-marker.positions[1]!).toBeCloseTo(.024,6);
  expect(marker.positions[1]!-tiny.top>.0059).toBe(true);
  // The inset stays visible even when source-space pixels become subpixel.
  expect(marker.positions[3]!-marker.positions[15]!).toBeCloseTo(.003,6);

  // Two marker quads and the bounded original roadside sign family are reserved.
  expect(TRAFFIC_COMPOSITE_CAPACITY).toBe(256+32+64+2+654);expect(TRAFFIC_COMPOSITE_BYTES).toBe(1008*252);
  expect(ENVIRONMENT_CAPACITY).toBe(1000+32+64+2+654);expect(ENVIRONMENT_BYTES).toBe(1752*252);
});

worldTest('rival.encounter.presentation original HUD explains the target and outcome without covering higher-priority race cues',({world})=>{
  const race={...world.resource(RaceState),initialized:true,raceEpoch:2,routeEpoch:3,phase:1,resumePhase:1,phaseTicks:120,remainingTicks:9000};
  const driver={...world.resource(DrivingState),legacySpeed:180};
  const rival:RivalHudState={initialized:true,raceEpoch:2,routeEpoch:3,phase:1,gap:7680,cruiseSpeed:160,noticeTicks:0,isFinal:false};
  expect(rivalHudModel(race,rival).rivalLabel).toBe('RIVAL · 0.8 S AHEAD');expect(rivalHudModel(race,rival).rivalGoal).toBe('PASS BEFORE CHECKPOINT');
  expect(rivalHudModel(race,{...rival,isFinal:true}).rivalGoal).toBe('PASS BEFORE FINISH');
  expect(rivalHudModel(race,{...rival,gap:0}).rivalLabel).toBe('RIVAL · SIDE BY SIDE');
  const won=rivalHudModel(race,{...rival,phase:2,noticeTicks:90});expect(won.showRival).toBe(true);expect(won.rivalLabel).toBe('RIVAL BEATEN +50,000');
  expect(rivalHudModel(race,{...rival,phase:3,noticeTicks:90}).rivalLabel).toBe('RIVAL GOT AWAY');
  for(const change of [{raceEpoch:3},{routeEpoch:4},{phase:0},{phase:2,noticeTicks:0}])expect(rivalHudModel(race,{...rival,...change}).showRival).toBe(false);
  for(const phase of [0,2,7,8,9])expect(rivalHudModel({...race,phase},rival).showRival).toBe(false);
  const model=(r=race,checkpoint?:Parameters<typeof raceHudModel>[3])=>raceHudModel(r,driver,0,checkpoint,undefined,undefined,undefined,undefined,rival);
  expect(model().showRival).toBe(false);expect(model({...race,phaseTicks:0}).showRival).toBe(false);
  const checkpoint={routeTree:'textures/hud/route-1',checkpointLap:'',showCheckpoint:true,checkpointBonus:'+60 SEC',showCheckpointBonus:true,timeReward:true,displayTime:undefined};
  expect(model(race,checkpoint).showRival).toBe(false);
});

worldTest('rival.encounter.presentation original win cue is once-only and consumes paused muted expired and historical wins',()=>{
  const played:{key:string;volume:number}[]=[];
  const backend:RaceAudioBackend={voice(key,options){played.push({key,volume:options.volume??1});return {set(){},stop(){}}as AudioVoice;},music(){},stopMusic(){}};
  let muted=false;
  const controller=new RaceAudioController(backend,()=>({radio:0,muted,musicVolume:0,sfxVolume:1}));
  const sample:RaceAudioSample={active:true,raceEpoch:1,phase:1,resumePhase:1,countdownTicks:0,remainingTicks:9000,checkpoints:0,passes:0,
    speed:0,gear:0,held:0,crashPhase:0,impacts:0,skidding:false,offRoad:false,traffic:0,trafficPan:0,rivalWins:1,rivalPhase:2,rivalNoticeTicks:90};
  const wins=()=>played.filter(x=>x.key===RACE_SOUNDS.scoreBonus);
  controller.sample(sample,0);expect(wins().length).toBe(0);
  controller.sample({...sample,rivalWins:2},.1);controller.sample({...sample,rivalWins:2},.2);expect(wins().length).toBe(1);expect(wins()[0]!.volume).toBeCloseTo(.35,6);
  controller.sample({...sample,rivalWins:3,phase:8},.3);controller.sample({...sample,rivalWins:3},.4);
  muted=true;controller.sample({...sample,rivalWins:4},.5);muted=false;controller.sample({...sample,rivalWins:4},.6);
  controller.setForeground(false);controller.sample({...sample,rivalWins:5},.7);controller.setForeground(true);controller.sample({...sample,rivalWins:5},.8);
  controller.sample({...sample,rivalWins:6,rivalNoticeTicks:0},.9);
  controller.sample({...sample,raceEpoch:2,rivalWins:7},1);expect(wins().length).toBe(1);
  controller.sample({...sample,raceEpoch:2,rivalWins:8},1.1);expect(wins().length).toBe(2);
  controller.dispose();
});
