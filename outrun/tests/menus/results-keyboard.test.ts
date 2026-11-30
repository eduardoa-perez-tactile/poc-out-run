import {worldTest,expect} from '@gameengine/test';
import {EnterScene,type Keys} from '@gameengine/runtime';
import {views} from '@gameengine/ui';
import {PreRaceAction,PreRaceSelection,RaceState,DrivingState} from '../../src/schema.gen.ts';
import {MenuAction,MenuPage} from '../../src/sim/pre-race-selection.ts';
import {recordedScene} from '../helpers/recorded-scene.ts';

worldTest('results.keyboard rankings owns Escape, Enter retries and results Escape returns home',async({world,input,step})=>{
  for(const action of [MenuAction.Accept,MenuAction.Accept,MenuAction.Accept,MenuAction.Accept,MenuAction.Launch])input.emit(PreRaceAction,{action,value:0});
  await step(1);input.emit(EnterScene,{scene:recordedScene('scenes/original-race.scene.json'),release:''});await step(3);
  const terminal=async()=>{world.setResource(RaceState,{phase:7,outcome:2,remainingTicks:0});world.setResource(DrivingState,{playing:false});await step(2);expect(views.top()).toBe('RaceResults');};
  const key=async(name:keyof typeof Keys)=>{input.key(name,true);await step(1);input.key(name,false);await step(1);};
  await terminal();
  const epoch=world.resource(RaceState).raceEpoch;
  await key('KeyR');expect(views.top()).toBe('Rankings');
  await key('Escape');expect(views.top()).toBe('RaceResults');
  expect(world.resource(RaceState).raceEpoch).toBe(epoch);expect(world.resource(RaceState).phase).toBe(7);
  expect(world.resource(PreRaceSelection).page).toBe(MenuPage.Race);
  await key('Enter');expect(world.resource(RaceState).phase).toBe(0);
  expect(world.resource(RaceState).raceEpoch).toBe(epoch+1);await step(2);
  await terminal();await key('Escape');
  expect(world.resource(PreRaceSelection).page).toBe(MenuPage.Home);
  expect(world.resource(PreRaceSelection).launch).toBe(false);expect(world.resource(DrivingState).active).toBe(false);
},{scene:'scenes/pre-race.scene.json'});
