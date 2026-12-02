import { defineSystem, write, read, query, math, KeyEvent, Keys } from '@gameengine/runtime';
import { DrivingState, DrivingInput, DrivingBindings, PendingDrivingKeyboard, DrivingControlChanged, DrivingControlsCancelled, DrivingResetRequested, DrivingPauseRequested, TerrainDriver, RouteDriver, RouteResetRequested, RaceRestartRequested, RaceOwner, RaceState } from '../schema.gen.ts';

import {resolveBindings} from '../content/keyboard-bindings.ts';
import {loadMap01} from '../content/biome.ts';

export const TouchShift={Down:4,Up:5} as const;

export const CaptureDrivingInput = defineSystem({
  name: 'CaptureDrivingInput',
  queries:{sourceDrivers:query(read(TerrainDriver)),raceOwners:query(read(RaceOwner)),routes:query(read(RouteDriver))},
  events: [KeyEvent, DrivingControlChanged, DrivingControlsCancelled, DrivingResetRequested, DrivingPauseRequested, RouteResetRequested, RaceRestartRequested],
  resources: [write(DrivingState), write(DrivingInput), write(PendingDrivingKeyboard), read(RaceState), read(DrivingBindings)],
  run(ctx,{sourceDrivers,raceOwners,routes}) {
    const state = ctx.resource(DrivingState);
    const held = ctx.resource(DrivingInput);
    const pending = ctx.resource(PendingDrivingKeyboard);
    const bindings=resolveBindings(ctx.get(DrivingBindings));
    const race = ctx.resource(RaceState);
    const countdown = raceOwners.count===1 && race.initialized[0]!==0 && (race.phase[0]===0||race.phase[0]===9);
    // The editor sends one physical keydown and suppresses repeats. Preserve a
    // key held on the radio screen while the race scene resets DrivingInput.
    const waiting = state.active[0]===0 || (raceOwners.count===1 && race.initialized[0]===0) ||
      (countdown && pending.keyboard[0]!==0);
    let pendingKeys = waiting ? pending.keyboard[0]! : 0;
    if(waiting)for(const key of ctx.events.read(KeyEvent)){
      const control=key.code===bindings.throttle?0:key.code===bindings.brake?1:key.code===bindings.left?2:key.code===bindings.right?3:-1;
      if(control>=0){const bit=1<<control;pendingKeys=key.down?pendingKeys|bit:pendingKeys&~bit;}
    }
    if(ctx.events.count(DrivingControlsCancelled)>0 || ctx.events.count(DrivingResetRequested)>0 || ctx.events.count(DrivingPauseRequested)>0 || ctx.events.count(RouteResetRequested)>0 || ctx.events.count(RaceRestartRequested)>0)pendingKeys=0;
    if(pendingKeys!==pending.keyboard[0])ctx.setField(PendingDrivingKeyboard,'keyboard',pendingKeys);
    if(!state.active[0])return;
    const acceptsControls = () => state.playing[0]!==0 || countdown;
    const setPaused = (paused: boolean) => {
      ctx.setField(DrivingState, 'playing', !paused);
      ctx.set(DrivingInput, { keyboard: 0, ui: 0, shiftUp: false, shiftDown: false });
    };
    ctx.set(DrivingInput, { shiftUp: false, shiftDown: false });
    for (const reset of ctx.events.read(DrivingResetRequested)) {
      let distance:number,lateral:number;
      if(sourceDrivers.count===1){
        const data=loadMap01();
        distance=math.fround(Math.max(0,Math.min(data.lastLine*data.segmentLength,reset.distance)));
        const segment=Math.floor(math.fround(distance+data.playerOffsetZ)/data.segmentLength);
        const right=math.fround(1.5+math.fround(data.segments[segment]!.gap/1600));
        lateral=math.fround(Math.max(-1.5,Math.min(right,reset.lateral)));
      }else{
        distance = ((reset.distance % 180000) + 180000) % 180000;
        lateral = Math.max(-1.5, Math.min(1.5, reset.lateral));
      }
      ctx.set(DrivingState, {
        manual: reset.manual, legacySpeed: Math.max(0, Math.min(200, reset.legacySpeed)),
        gear: reset.legacySpeed >= 100 ? 1 : 0, steering: 0,
        distance, previousDistance: distance, lateral, previousLateral: lateral, playing: true,
      });
      ctx.set(DrivingInput, { keyboard: 0, ui: 0, shiftUp: false, shiftDown: false, upHeld: false, downHeld: false, pauseHeld: false, modeHeld: false });
    }
    if(countdown && pendingKeys!==0 && routes.count===1 && routes.chunks().some(chunk=>chunk.length>0 && chunk.col(RouteDriver).initialized[0]!==0)){
      ctx.setField(DrivingInput,'keyboard',held.keyboard[0]!|pendingKeys);
      ctx.setField(PendingDrivingKeyboard,'keyboard',0);
    }
    for (const key of ctx.events.read(KeyEvent)) {
      if (key.code === Keys.Space) {
        if (key.down && !held.pauseHeld[0]) {
          setPaused(state.playing[0] !== 0);
        }
        ctx.setField(DrivingInput, 'pauseHeld', key.down);
      } else if (key.code === Keys.KeyM) {
        if (key.down && !held.modeHeld[0] && acceptsControls()) ctx.setField(DrivingState, 'manual', !state.manual[0]);
        ctx.setField(DrivingInput, 'modeHeld', key.down);
      } else if (key.code === bindings.up || key.code === bindings.down) {
        const up = key.code === bindings.up;
        const wasHeld = up ? held.upHeld[0] : held.downHeld[0];
        if (key.down && !wasHeld && state.playing[0]) ctx.setField(DrivingInput, up ? 'shiftUp' : 'shiftDown', true);
        ctx.setField(DrivingInput, up ? 'upHeld' : 'downHeld', key.down);
      } else {
        const control = key.code === bindings.throttle ? 0 : key.code === bindings.brake ? 1 : key.code === bindings.left ? 2 : key.code === bindings.right ? 3 : -1;
        if (control >= 0) {
          const bit = 1 << control;
          ctx.setField(DrivingInput, 'keyboard', key.down && acceptsControls() ? held.keyboard[0]! | bit : held.keyboard[0]! & ~bit);
        }
      }
    }
    for (const input of ctx.events.read(DrivingControlChanged)) {
      if(input.control===TouchShift.Down||input.control===TouchShift.Up){
        // A touch press supplies the same one-tick request as Q/E. The existing
        // driving kernel still decides throttle, speed and gear eligibility.
        const racing=raceOwners.count!==1||race.initialized[0]===0||race.phase[0]===1;
        if(input.source===1&&input.down&&state.manual[0]&&state.playing[0]&&racing)
          ctx.setField(DrivingInput,input.control===TouchShift.Up?'shiftUp':'shiftDown',true);
        continue;
      }
      if (input.control > 3 || input.source > 1) continue;
      const field = input.source === 0 ? 'keyboard' : 'ui';
      const bits = input.source === 0 ? held.keyboard[0]! : held.ui[0]!;
      const bit = 1 << input.control;
      ctx.setField(DrivingInput, field, input.down && acceptsControls() ? bits | bit : bits & ~bit);
    }
    // Explicit pause/resume runs after controls: a modal always releases prior holds.
    for (const request of ctx.events.read(DrivingPauseRequested)) setPaused(request.paused);
    // Cancellation wins within this input frame, regardless of device event ordering.
    for (const _ of ctx.events.read(DrivingControlsCancelled)) {
      ctx.set(DrivingInput, { keyboard: 0, ui: 0, shiftUp: false, shiftDown: false, upHeld: false, downHeld: false });
    }
  },
});
