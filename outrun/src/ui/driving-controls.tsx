import {getCameraMotionSettings,subscribeCameraMotionSettings,setCameraMotionSettings} from '../content/camera-settings.ts';
import {TouchShift} from '../input/driving-input.ts';
import { app,platform } from '@gameengine/runtime';
import {touchDrivingControls} from './driving-controller-policy.ts';
import {resolveBindings,keyLabel} from '../content/keyboard-bindings.ts';
import { createEffect, createSignal, defineUI, emit, onCleanup, untrack, useResource, views, type ViewHandle } from '@gameengine/ui';
import { DrivingState, DrivingInput, DrivingBindings, DrivingControlChanged, DrivingControlsCancelled, DrivingPauseRequested, RaceState } from '../schema.gen.ts';
import { DrivingControlsView, DrivingPauseView, type DrivingControlsModel, type DrivingPauseModel } from '../views/driving-controls.view.tsx';
import {getRaceAudioSettings,subscribeRaceAudioSettings,toggleMute,setRaceAudioSettings} from '../audio/race-audio.ts';

export const DrivingControlsOverlay = defineUI({
  name: 'DrivingControlsOverlay',
  root() {
    const state = useResource(DrivingState);
    const input = useResource(DrivingInput);
    const race = useResource(RaceState);
    const bindings = useResource(DrivingBindings);
    const touch = touchDrivingControls(platform.info());
    const [resetVersion, setResetVersion] = createSignal(0);
    let controls: ViewHandle<DrivingControlsModel> | null = null;
    let pause: ViewHandle<DrivingPauseModel> | null = null;
    const [sound,setSound]=createSignal(getRaceAudioSettings());
    onCleanup(subscribeRaceAudioSettings(setSound));
    const [motion,setMotion]=createSignal(getCameraMotionSettings());
    onCleanup(subscribeCameraMotionSettings(setMotion));
    const cancel = () => {
      if (!state()?.active) return;
      setResetVersion((value) => value + 1);
      emit(DrivingControlsCancelled, {});
    };
    const model = (): DrivingControlsModel => {
      const keys=resolveBindings(bindings()??{});
      return {touch,keyboardHint:`${keyLabel(keys.throttle)} ACCEL · ${keyLabel(keys.brake)} BRAKE · ${keyLabel(keys.left)}/${keyLabel(keys.right)} STEER · ${keyLabel(keys.down)}/${keyLabel(keys.up)} SHIFT · SPACE PAUSE`, enabled: state()?.playing === true || (race()?.initialized === true && (race()?.phase === 0 || race()?.phase === 9)), heldMask: input()?.ui ?? 0, resetVersion: resetVersion(), manual:state()?.manual===true,
      shiftEnabled:state()?.playing===true&&(!race()?.initialized||race()?.phase===1) };
    };
    onCleanup(app.onLifecycle((lifecycle) => {
      if (lifecycle !== 'background') return;
      cancel();
      // Return from background to a deliberate pause, including when a resume
      // countdown was in progress; foreground never resumes by itself.
      if(state()?.active&&race()?.initialized)emit(DrivingPauseRequested,{paused:true});
    }));
    createEffect(() => {
      const active = state()?.active === true;
      const playing = state()?.playing === true;
      const paused = race()?.initialized === true ? race()?.phase === 8 : !playing;
      const next = model();
      const audio=sound();
      const pauseModel:DrivingPauseModel={
        musicLabel:`MUSIC ${Math.round(audio.musicVolume*100)}%`,sfxLabel:`SFX ${Math.round(audio.sfxVolume*100)}%`,
        muteLabel:audio.muted?'UNMUTE ALL':'MUTE ALL',motionLabel:`REDUCED MOTION ${motion().reducedMotion?'ON':'OFF'}`};
      untrack(() => {
        if (active && !controls) controls = views.push(DrivingControlsView, next, {
          onIntent(name, payload) {
            if (name === 'pause') emit(DrivingPauseRequested, { paused: true });
            else if(name==='shift'&&payload&&typeof payload==='object'){
              const value=payload as {up?:unknown};
              if(typeof value.up==='boolean')emit(DrivingControlChanged,{control:value.up?TouchShift.Up:TouchShift.Down,source:1,down:true});
            }
            else if (name === 'control' && payload && typeof payload === 'object') {
              const value = payload as { control?: unknown; down?: unknown };
              if (typeof value.control === 'number' && Number.isInteger(value.control) && value.control >= 0 && value.control <= 3 && typeof value.down === 'boolean') {
                emit(DrivingControlChanged, { control: value.control, down: value.down, source: 1 });
              }
            }
          },
        });
        else if (!active && controls) { controls.close({ immediate: true }); controls = null; }
        controls?.update(next);
        if (active && paused && !pause) pause = views.push(DrivingPauseView, pauseModel, {
          onIntent: (name) => {
            if (name === 'resume') emit(DrivingPauseRequested, { paused: false });
            else if(name==='mute')toggleMute();
            else if(name==='reduced-motion')setCameraMotionSettings({reducedMotion:!getCameraMotionSettings().reducedMotion});
            else if(name==='music-down'||name==='music-up'){
              const value=getRaceAudioSettings().musicVolume+(name==='music-up'?.1:-.1);
              setRaceAudioSettings({musicVolume:Math.max(0,Math.min(1,Math.round(value*100)/100))});
            }
            else if(name==='sfx-down'||name==='sfx-up'){
              const value=getRaceAudioSettings().sfxVolume+(name==='sfx-up'?.1:-.1);
              setRaceAudioSettings({sfxVolume:Math.max(0,Math.min(1,Math.round(value*100)/100))});
            }
            else if(name==='music-volume')setRaceAudioSettings({musicVolume:((Math.floor(getRaceAudioSettings().musicVolume*4+0.001)+1)%5)/4});
            else if(name==='sfx-volume')setRaceAudioSettings({sfxVolume:((Math.floor(getRaceAudioSettings().sfxVolume*4+0.001)+1)%5)/4});
          },
        });
        else if ((!active || !paused) && pause) { pause.close({ immediate: true }); pause = null; }
        pause?.update(pauseModel);
      });
    });
    onCleanup(() => { controls?.close({ immediate: true }); pause?.close({ immediate: true }); });
    return null;
  },
});
