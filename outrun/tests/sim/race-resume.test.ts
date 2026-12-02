import {worldTest,expect} from '@gameengine/test';
import {EnterScene} from '@gameengine/runtime';
import {RaceState,RouteDriver,DrivingState,DrivingPauseRequested} from '../../src/schema.gen.ts';
import {COUNTDOWN_TICKS,RESUME_COUNTDOWN_TICKS,RacePhase} from '../../src/sim/race-flow-math.ts';
import {raceHudModel} from '../../src/ui/race-hud-model.ts';
import {recordedScene} from '../helpers/recorded-scene.ts';

worldTest('race.resume desired resume freezes motion clocks and score through3-2-1 and final locked tick',async({world,input,step})=>{
  input.emit(EnterScene,{scene:recordedScene('scenes/original-race.scene.json'),release:''});await step(COUNTDOWN_TICKS+1);
  input.key('ArrowUp',true);await step(90);
  input.emit(DrivingPauseRequested,{paused:true});await step(1);input.key('ArrowUp',false);
  const owner=world.entities(RouteDriver)[0]!,paused=world.resource(RaceState),camera=world.get(owner,RouteDriver).camera;
  const speed=world.resource(DrivingState).legacySpeed;
  expect(speed>0).toBe(true);
  const frozen=()=>{
    const r=world.resource(RaceState);
    expect(r.remainingTicks).toBe(paused.remainingTicks);expect(r.totalTicks).toBe(paused.totalTicks);
    expect(r.stageTicks).toBe(paused.stageTicks);expect(r.score).toBe(paused.score);
    expect(world.get(owner,RouteDriver).camera).toBe(camera);expect(world.resource(DrivingState).legacySpeed).toBe(speed);
    expect(world.resource(DrivingState).playing).toBe(false);
  };
  input.emit(DrivingPauseRequested,{paused:false});await step(1);
  expect(world.resource(RaceState).phase).toBe(RacePhase.Resuming);
  expect(world.resource(RaceState).countdownTicks).toBe(RESUME_COUNTDOWN_TICKS);frozen();
  expect(raceHudModel(world.resource(RaceState),world.resource(DrivingState)).notice).toBe('3');
  // Repeated desired-resume input must not reset or bypass the countdown.
  input.emit(DrivingPauseRequested,{paused:false});await step(1);
  expect(world.resource(RaceState).countdownTicks).toBe(179);
  await step(59);expect(raceHudModel(world.resource(RaceState),world.resource(DrivingState)).notice).toBe('2');frozen();
  await step(60);expect(raceHudModel(world.resource(RaceState),world.resource(DrivingState)).notice).toBe('1');frozen();
  await step(59);expect(world.resource(RaceState).countdownTicks).toBe(1);frozen();
  await step(1);expect(world.resource(RaceState).phase).toBe(RacePhase.Racing);frozen();
  await step(1);expect(world.resource(DrivingState).playing).toBe(true);
  expect(world.get(owner,RouteDriver).camera>camera).toBe(true);
  expect(world.resource(RaceState).remainingTicks).toBe(paused.remainingTicks-1);
  expect(world.resource(RaceState).totalTicks).toBe(paused.totalTicks+1);
});

worldTest('race.resume Space re-pause and background-style desired pause preserve target and restart preparation',async({world,input,step})=>{
  input.emit(EnterScene,{scene:recordedScene('scenes/original-race.scene.json'),release:''});await step(COUNTDOWN_TICKS+1);
  input.key('Space',true);await step(1);expect(world.resource(RaceState).phase).toBe(RacePhase.Paused);
  input.key('Space',false);await step(1);input.key('Space',true);await step(1);
  expect(world.resource(RaceState).phase).toBe(RacePhase.Resuming);expect(world.resource(RaceState).countdownTicks).toBe(180);
  input.key('Space',true);await step(1);expect(world.resource(RaceState).phase).toBe(RacePhase.Resuming);
  input.key('Space',false);await step(59);input.key('Space',true);await step(1);
  expect(world.resource(RaceState).phase).toBe(RacePhase.Paused);expect(world.resource(RaceState).resumePhase).toBe(RacePhase.Racing);
  const ticks=world.resource(RaceState).countdownTicks;input.key('Space',false);await step(60);
  expect(world.resource(RaceState).countdownTicks).toBe(ticks);
  input.emit(DrivingPauseRequested,{paused:false});await step(1);expect(world.resource(RaceState).countdownTicks).toBe(180);
  // This is the recorded request emitted by the background lifecycle handler.
  input.emit(DrivingPauseRequested,{paused:true});await step(1);
  expect(world.resource(RaceState).phase).toBe(RacePhase.Paused);expect(world.resource(RaceState).resumePhase).toBe(RacePhase.Racing);
  await step(180);expect(world.resource(RaceState).phase).toBe(RacePhase.Paused);
  input.emit(DrivingPauseRequested,{paused:false});await step(1);expect(world.resource(RaceState).countdownTicks).toBe(180);
  await step(180);expect(world.resource(RaceState).phase).toBe(RacePhase.Racing);
  expect(world.resource(DrivingState).playing).toBe(false);
  await step(1);expect(world.resource(DrivingState).playing).toBe(true);
});
