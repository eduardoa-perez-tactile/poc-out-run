import {worldTest,expect} from '@gameengine/test';
import {RaceState,DrivingState} from '../../src/schema.gen.ts';
import {createRouteHudFeedback,raceHudModel,type CheckpointHudSource} from '../../src/ui/race-hud-model.ts';

worldTest('checkpoint.feedback time bonus counts visually while pause skips and reset cannot replay or change the race',({world})=>{
  const hash=world.hash(),feedback=createRouteHudFeedback();
  const initial={...world.resource(RaceState),initialized:true,raceEpoch:1,routeEpoch:1,phase:1,mapId:2,processedStep:100,
    consumedCheckpoints:0,remainingTicks:3000,stageTicks:2542,lastStageTicks:0};
  feedback(initial);
  const source:CheckpointHudSource={initialized:true,routeEpoch:1,mapId:2,checkpointCount:1,checkpointStep:120,bonusSeconds:30};
  const crossed={...initial,consumedCheckpoints:1,processedStep:120,stageTicks:0,lastStageTicks:2542,remainingTicks:4800};
  const before=JSON.stringify(crossed),start=feedback(crossed,source);
  expect(start.checkpointBonus).toBe('+30 SEC');expect(start.showCheckpointBonus).toBe(true);
  expect(start.displayTime).toBe('50');expect(start.timeReward).toBe(true);
  const midRace={...crossed,processedStep:144,stageTicks:24,remainingTicks:4776},mid=feedback(midRace,source);
  expect(mid.displayTime).toBe('65');expect(mid.showCheckpoint).toBe(true); // No blink during tally.
  const paused=feedback({...midRace,processedStep:500,phase:8,resumePhase:1},source);
  expect(paused.displayTime).toBe(mid.displayTime);expect(paused.showCheckpoint).toBe(false);
  expect(feedback(midRace,source).displayTime).toBe(mid.displayTime);
  const ended={...crossed,processedStep:168,stageTicks:48,remainingTicks:4752},finish=feedback(ended,source);
  expect(finish.displayTime).toBe(undefined);expect(finish.timeReward).toBe(true);
  expect(raceHudModel(ended,world.resource(DrivingState),0,finish).time).toBe('80');
  expect(feedback({...ended,stageTicks:66},source).timeReward).toBe(false);
  // A dropped presentation interval lands past the payoff, never starts late.
  const skipped=feedback({...crossed,mapId:3,consumedCheckpoints:2,processedStep:400,stageTicks:90},
    {...source,mapId:3,checkpointCount:2,checkpointStep:310});
  expect(skipped.displayTime).toBe(undefined);expect(skipped.timeReward).toBe(false);
  const restarted=feedback({...initial,raceEpoch:2,routeEpoch:2,mapId:1,consumedCheckpoints:0,stageTicks:0},source);
  expect(restarted.showCheckpoint).toBe(false);expect(restarted.checkpointBonus).toBe('');
  expect(JSON.stringify(crossed)).toBe(before);expect(world.hash()).toBe(hash);
});

worldTest('checkpoint.feedback attaches silently retries delayed producer and never advertises a zero or stale time award',({world})=>{
  const initial={...world.resource(RaceState),initialized:true,raceEpoch:1,routeEpoch:1,phase:1,mapId:2,
    processedStep:100,consumedCheckpoints:0,remainingTicks:3000,stageTicks:0,lastStageTicks:1200};
  const source:CheckpointHudSource={initialized:true,routeEpoch:1,mapId:2,checkpointCount:1,checkpointStep:120,bonusSeconds:30};
  const crossed={...initial,processedStep:120,consumedCheckpoints:1,remainingTicks:4800};
  const attached=createRouteHudFeedback()(crossed,source);
  expect(attached.showCheckpoint).toBe(false);expect(attached.timeReward).toBe(false);expect(attached.displayTime).toBe(undefined);
  const delayed=createRouteHudFeedback();delayed(initial);
  expect(delayed(crossed,{...source,checkpointCount:0}).showCheckpointBonus).toBe(false);
  expect(delayed(crossed,source).displayTime).toBe('50');
  const zero=createRouteHudFeedback();zero(initial);const clear=zero({...crossed,remainingTicks:3000},{...source,bonusSeconds:0});
  expect(clear.showCheckpoint).toBe(true);expect(clear.showCheckpointBonus).toBe(false);expect(clear.checkpointBonus).toBe('');
  expect(clear.displayTime).toBe(undefined);expect(clear.timeReward).toBe(false);
  const stale=createRouteHudFeedback();stale(initial);
  expect(stale(crossed,{...source,routeEpoch:0}).showCheckpointBonus).toBe(false);
  const future=createRouteHudFeedback();future(initial);
  expect(future(crossed,{...source,checkpointStep:121}).showCheckpointBonus).toBe(false);
});
