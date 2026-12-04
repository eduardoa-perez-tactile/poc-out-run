import {app,audio,gameengine,defineSystem,query,read,type AudioVoice,type SoundOptions} from '@gameengine/runtime';
import {createEffect,defineUI,onCleanup,useResource} from '@gameengine/ui';
import {RaceState,RaceMode,DrivingState,DrivingInput,RouteDriver,RouteTrafficCoordinates,TerrainDriver,CrashDriver,TrafficPool,NearMissCombo,SlipstreamState,CornerSlideState,CollisionBumpState,CollisionWarningState,CornerExitState,RivalEncounter,CornerEntryFeedback,TrailBrakeState} from '../schema.gen.ts';
import {originalRouteSources} from '../content/route-boot.ts';
import type {SourceBiomeId} from '../content/biome.ts';
import {sampleRoadSurface,type RoadSurfaceSample} from '../sim/road-surface-math.ts';
import {hasRouteChoice} from '../ui/route-choice-math.ts';
import {RADIO_TRACKS,RESULT_MUSIC,RACE_SOUNDS,RACE_SOUND_DURATIONS,type RaceSoundName} from '../content/audio-catalog.ts';

export interface RaceAudioSettings {radio:number;muted:boolean;musicVolume:number;sfxVolume:number;}
export interface RaceAudioSample {
  active:boolean;mode?:number;raceEpoch:number;phase:number;resumePhase:number;countdownTicks:number;remainingTicks:number;
  checkpoints:number;passes:number;speed:number;gear:number;held:number;crashPhase:number;impacts:number;
  skidding:boolean;offRoad:boolean;traffic:number;trafficPan:number;
  nearMisses?:number;nearSide?:number;
  draftCharge?:number;boosting?:boolean;boostCount?:number;
  sliding?:boolean;slideGrip?:number;gripWarning?:number;brakePressure?:number;trailTurnIn?:number;
  cornerExits?:number;cornerExitNoticeTicks?:number;cornerExitQuality?:number;
  rivalWins?:number;rivalPhase?:number;rivalNoticeTicks?:number;
  forkMapEpoch?:number;forkAvailable?:boolean;forkLocked?:boolean;forkSide?:number;
  heavyImpact?:boolean;
  warningLevel?:number;cornerAdvice?:number;cornerAdviceMap?:number;cornerAdviceDirection?:number;
  roadSurface?:RoadSurfaceSample;surfaceStep?:number;
}
export interface RaceAudioBackend {
  voice(key:string,options:SoundOptions&{loop?:boolean}):AudioVoice;
  music(key:string,options:{volume:number;fade:number}):void;
  stopMusic(options:{fade:number}):void;
}
const defaults:RaceAudioSettings={radio:0,muted:false,musicVolume:0.65,sfxVolume:0.8};
let settings:RaceAudioSettings={...defaults};
const listeners=new Set<(settings:Readonly<RaceAudioSettings>)=>void>();
export const musicOwners=new WeakMap<RaceAudioBackend,object>();
let activeController:RaceAudioController|null=null;
const SETTINGS_KEY='outrun.audio.v1';
const clamp=(value:number,min:number,max:number)=>Math.max(min,Math.min(max,value));
function cleanSettings(value:Partial<RaceAudioSettings>):RaceAudioSettings {
  return {radio:Number.isInteger(value.radio)?clamp(value.radio!,0,RADIO_TRACKS.length-1):settings.radio,
    muted:typeof value.muted==='boolean'?value.muted:settings.muted,
    musicVolume:typeof value.musicVolume==='number'&&Number.isFinite(value.musicVolume)?clamp(value.musicVolume,0,1):settings.musicVolume,
    sfxVolume:typeof value.sfxVolume==='number'&&Number.isFinite(value.sfxVolume)?clamp(value.sfxVolume,0,1):settings.sfxVolume};
}
export function getRaceAudioSettings():Readonly<RaceAudioSettings>{return {...settings};}
export function subscribeRaceAudioSettings(listener:(settings:Readonly<RaceAudioSettings>)=>void):()=>void {
  listeners.add(listener);listener(getRaceAudioSettings());return()=>{listeners.delete(listener);};
}
export function setRaceAudioSettings(value:Partial<RaceAudioSettings>):void {
  const next=cleanSettings(value),radioChanged=next.radio!==settings.radio;
  if(next.radio===settings.radio&&next.muted===settings.muted&&next.musicVolume===settings.musicVolume&&next.sfxVolume===settings.sfxVolume)return;
  settings=next;
  // Storage denial must not prevent a user changing the sound in this session.
  try{gameengine.kv.set(SETTINGS_KEY,settings);}catch{/* Session settings still work. */}
  activeController?.settingsChanged(radioChanged);
  for(const listener of listeners)listener(getRaceAudioSettings());
}
export function nextRadio(direction=1):void {setRaceAudioSettings({radio:clamp(settings.radio+(direction<0?-1:1),0,RADIO_TRACKS.length-1)});}
export function toggleMute():void {setRaceAudioSettings({muted:!settings.muted});}
export function setVolumes(musicVolume:number,sfxVolume:number):void {setRaceAudioSettings({musicVolume,sfxVolume});}

const voices=new Set<RaceSoundName>(['showmanStart','showmanCongratulations','tenSeconds','hurryUp','womanCrash','womanDie','checkpointVoice1','checkpointVoice2','checkpointVoice3','crowd','crowdCongratulations']);
type LoopName='speedWind'|'speedRoad'|'engineRun'|'brake'|'skid'|'drift'|'offRoad'|'scoreBonus'|'trafficEngine1'|'trafficEngine2'|'trafficEngine3';
interface HeldVoice {voice:AudioVoice;volume:number;pitch:number;}
interface Shot {name:RaceSoundName;voice:AudioVoice;until:number;priority:number;ui:boolean;}
const MAX_SHOTS=6;
const logicalPhase=(sample:RaceAudioSample)=>(sample.phase===8||sample.phase===9)?sample.resumePhase:sample.phase;

/** Owns presentation voices only. It never emits an input/event or writes race state.
 * The fake backend used by the compact behavior test follows this same public boundary. */
export class RaceAudioController {
  private last:RaceAudioSample|null=null;
  private loops=new Map<LoopName,HeldVoice>();
  private shots:Shot[]=[];
  private musicKey='';
  private musicVolume=-1;
  private foreground=true;
  private now=0;
  private lastWarningAt=-Infinity;
  private lastCornerWarningAt=-Infinity;
  private speedAudioAt:number|null=null;
  private windGain=0;
  private roadGain=0;
  constructor(private backend:RaceAudioBackend=audio,private preferences:()=>Readonly<RaceAudioSettings>=()=>settings){}
  get voiceCount():number{return this.loops.size+this.shots.length;}
  private level():number {const p=this.preferences();return p.muted?0:p.sfxVolume;}
  private stopSounds(keepUi=false):void {
    this.windGain=0;this.roadGain=0;this.speedAudioAt=null;
    for(const loop of this.loops.values())loop.voice.stop();this.loops.clear();
    this.shots=this.shots.filter(shot=>{if(keepUi&&shot.ui)return true;shot.voice.stop();return false;});
  }
  private cue(name:RaceSoundName,priority=40,volume=1,pan=0,durationSeconds?:number):void {
    const level=this.level();if(!this.foreground||level<=0)return;
    this.shots=this.shots.filter(shot=>{if(shot.until>this.now)return true;shot.voice.stop();return false;});
    if(this.shots.length>=MAX_SHOTS){
      let oldest=0;for(let i=1;i<this.shots.length;i++)if(this.shots[i]!.priority<this.shots[oldest]!.priority)oldest=i;
      if(this.shots[oldest]!.priority>priority)return;
      this.shots[oldest]!.voice.stop();this.shots.splice(oldest,1);
    }
    const voice=this.backend.voice(RACE_SOUNDS[name],{bus:name==='radioSelect'?'UI':voices.has(name)?'Voice':'SFX',volume:volume*level,priority,maxVoices:1,pan,loop:false});
    this.shots.push({name,voice,priority,until:this.now+(durationSeconds??RACE_SOUND_DURATIONS[name]+0.1),ui:name==='radioSelect'});
  }
  private loop(name:LoopName,enabled:boolean,volume:number,pitch=1):void {
    const old=this.loops.get(name),level=this.level()*volume;
    if(!enabled||!this.foreground||level<=0){if(old){old.voice.stop();this.loops.delete(name);}return;}
    if(!old){const voice=this.backend.voice(RACE_SOUNDS[name],{bus:'SFX',volume:level,pitch,loop:true,maxVoices:1,priority:name==='engineRun'?50:name==='speedWind'||name==='speedRoad'?10:20});this.loops.set(name,{voice,volume:level,pitch});}
    else if(Math.abs(old.volume-level)>0.005||Math.abs(old.pitch-pitch)>0.005){old.voice.set({volume:level,pitch});old.volume=level;old.pitch=pitch;}
  }
  private speedBed(sample:RaceAudioSample,phase:number,crashing:boolean):void {
    // Held voices keep their playback position; a short envelope follows real
    // presentation time rather than making braking/boost gain changes click.
    const dt=this.speedAudioAt===null?1/60:clamp(this.now-this.speedAudioAt,0,.1);
    this.speedAudioAt=this.now;
    const active=phase===1&&!crashing;
    const speed=active?clamp((sample.speed-45)/180,0,1):0;
    const intensity=speed*speed*(3-2*speed);
    const boost=active&&sample.boosting===true;
    // These are background beds below music/engine/collision cues. The source
    // tire recording remains separate from the existing surface contact voice.
    const cueDuck=this.shots.some(shot=>voices.has(shot.name)&&shot.until>this.now)?.55:1;
    const windTarget=intensity*(boost?.18:.12)*cueDuck;
    const roadTarget=intensity*(sample.offRoad?.025:.055)*(boost?1.12:1)*cueDuck;
    const follow=(current:number,target:number)=>current+(target-current)*(1-Math.exp(-dt/(target>current?.18:.28)));
    this.windGain=follow(this.windGain,windTarget);this.roadGain=follow(this.roadGain,roadTarget);
    if(this.windGain<.001&&windTarget===0)this.windGain=0;
    if(this.roadGain<.001&&roadTarget===0)this.roadGain=0;
    this.loop('speedWind',this.windGain>0,this.windGain,.85+speed*.3);
    this.loop('speedRoad',this.roadGain>0,this.roadGain,.82+speed*.18);
  }
  private music(sample:RaceAudioSample):void {
    const prefs=this.preferences(),phase=logicalPhase(sample);
    const key=phase===6?RESULT_MUSIC.finish:phase===7?RESULT_MUSIC.gameOver:RADIO_TRACKS[prefs.radio]!.key;
    const volume=prefs.muted||sample.phase===8||sample.phase===9?0:prefs.musicVolume;
    if(this.foreground&&(key!==this.musicKey||volume!==this.musicVolume)){
      // Reissuing the same streamed track changes its gain without restarting it.
      this.backend.music(key,{volume,fade:key===this.musicKey?0:0.35});musicOwners.set(this.backend,this);this.musicKey=key;this.musicVolume=volume;
    }
  }
  settingsChanged(radioChanged=false):void {
    if(!this.last?.active)return;
    this.stopSounds();
    this.music(this.last);
  }
  setForeground(foreground:boolean):void {
    this.foreground=foreground;
    if(!foreground)this.stopSounds();
    // The platform suspends/resumes its mixer. Keep the music request/position;
    // the next observed frame restores SFX only from current gameplay state.
  }
  deactivate():void {
    this.stopSounds();if(this.musicKey&&musicOwners.get(this.backend)===this){this.backend.stopMusic({fade:0.1});musicOwners.delete(this.backend);}
    this.musicKey='';this.musicVolume=-1;this.last=null;this.lastWarningAt=-Infinity;this.lastCornerWarningAt=-Infinity;
  }
  dispose():void {this.deactivate();}
  sample(sample:RaceAudioSample,nowSeconds:number):void {
    this.now=nowSeconds;
    if(!sample.active){if(this.last)this.deactivate();return;}
    if(this.last&&sample.raceEpoch!==this.last.raceEpoch)this.deactivate();
    const previous=this.last,phase=logicalPhase(sample),previousPhase=previous?logicalPhase(previous):-1;
    this.music(sample);
    this.shots=this.shots.filter(shot=>{if(shot.until>this.now)return true;shot.voice.stop();return false;});
    const paused=sample.phase===8||sample.phase===9||!this.foreground;
    if(paused){this.stopSounds(true);this.last={...sample};return;}
    // One brief original warning beep when danger becomes urgent. A continuing
    // threat never loops, and pause/mute observations consume the transition.
    if(phase===1&&sample.crashPhase===0&&(sample.warningLevel??0)===2&&(previous?.warningLevel??0)<2&&this.now-this.lastWarningAt>=.65){
      this.cue('semaphorePrepare',32,.24,0,.12);this.lastWarningAt=this.now;
    }
    // One quiet original cue accompanies a NEW urgent on-car advisory. Actual
    // collision danger wins; paused/background/historical states never replay it.
    if(previous&&sample.phase===1&&previous.phase===1&&sample.crashPhase===0&&!sample.offRoad&&
      (sample.warningLevel??0)<2&&sample.cornerAdvice===2&&(previous.cornerAdvice??0)<2&&
      (sample.cornerAdviceMap??0)>0&&sample.cornerAdviceMap===previous.cornerAdviceMap&&
      sample.impacts===previous.impacts&&this.now-this.lastCornerWarningAt>=1.2){
      this.cue('semaphorePrepare',28,.14,clamp(sample.cornerAdviceDirection??0,-1,1)*.15,.12);
      this.lastCornerWarningAt=this.now;
    }
    if(!previous&&phase===0)this.cue('showmanStart',70,0.9);
    if(phase===0){
      const count=Math.ceil(sample.countdownTicks/60),oldCount=previous?Math.ceil(previous.countdownTicks/60):4;
      if(count<oldCount&&(count===2||count===1))this.cue('semaphorePrepare',75,0.8);
    }
    if(phase===1&&previousPhase===0){this.cue('semaphoreStart',80,0.9);this.cue(sample.mode===2?'survivalStart':sample.mode===1?'continuousStart':'raceStart',65,0.75);this.cue('crowd',20,0.35);}
    if(previous&&sample.checkpoints>previous.checkpoints){
      this.cue('checkpointAlarm',80,0.8);
      const names:RaceSoundName[]=['checkpointVoice1','checkpointVoice2','checkpointVoice3'];
      this.cue(names[sample.mode===2?2:sample.mode===1?1:(sample.checkpoints-1)%3]!,75,0.9);
    }
    if(previous&&phase===1&&previousPhase===1&&sample.remainingTicks>0){
      if(sample.remainingTicks<=600&&previous.remainingTicks>600)this.cue('tenSeconds',80,0.9);
      if(sample.remainingTicks<=300&&previous.remainingTicks>300)this.cue('hurryUp',80,0.9);
      const seconds=Math.ceil(sample.remainingTicks/60),previousSeconds=Math.ceil(previous.remainingTicks/60);
      // Source updateTime cues once on each second below ten, without overlapping
      // an unfinished countdown clip. Checkpoint extensions naturally rearm it.
      if(seconds<10&&seconds<previousSeconds&&!this.shots.some(shot=>shot.name==='countdown'&&shot.until-0.1>this.now)){
        this.cue('countdown',75,0.8);
      }
    }
    if(previous&&sample.gear!==previous.gear&&sample.speed>0&&sample.crashPhase===0)this.cue(sample.gear>previous.gear?'gearUp':'gearDown',35,0.4);
    if(sample.crashPhase!==0&&(!previous||previous.crashPhase===0||sample.impacts>previous.impacts)){
      this.cue('crash',90,0.9);this.cue('womanCrash',75,0.7);
    }else if(previous&&sample.crashPhase===0&&sample.impacts>previous.impacts){
      this.cue('crash',sample.heavyImpact?45:35,sample.heavyImpact?0.6:0.25);
    }
    // The existing route latch is the authority. Observe its edge only within
    // the same map/race, so first observation, handoff and paused/background
    // samples cannot queue an old selection sound for later playback.
    if(previous&&sample.phase===1&&previous.phase===1&&(sample.mode??0)===0&&(previous.mode??0)===0&&
      sample.forkAvailable&&previous.forkAvailable&&(sample.forkMapEpoch??0)>0&&
      sample.forkMapEpoch===previous.forkMapEpoch&&sample.forkLocked&&!previous.forkLocked&&
      sample.crashPhase===0&&sample.impacts===previous.impacts){
      this.cue('radioConfirm',30,.3,sample.forkSide===1?.2:-.2);
    }
    const rivalWin=previous&&sample.phase===1&&previous.phase===1&&sample.rivalPhase===2&&
      (sample.rivalNoticeTicks??0)>0&&(sample.rivalWins??0)>(previous.rivalWins??0);
    // Quiet original scoring cue; first/historical, paused, muted and background
    // observations consume the count without replaying it on return.
    if(rivalWin)this.cue('scoreBonus',45,.35,0,.25);
    // A compact original score tick rewards the completed clean exit once.
    // Baselines, expired/cancelled exits, pause, mute and background observations
    // consume counts without queuing a delayed celebration on return.
    if(!rivalWin&&previous&&phase===1&&previousPhase===1&&sample.crashPhase===0&&!sample.offRoad&&
      sample.impacts===previous.impacts&&sample.checkpoints===previous.checkpoints&&
      (sample.cornerExitNoticeTicks??0)>0&&(sample.cornerExits??0)>(previous.cornerExits??0)){
      this.cue('scoreBonus',30,.18+.08*clamp(sample.cornerExitQuality??0,0,1),0,.22);
    }
    const nearMiss=previous&&phase===1&&sample.crashPhase===0&&(sample.nearMisses??0)>(previous.nearMisses??0);
    const boost=previous&&phase===1&&sample.crashPhase===0&&(sample.boostCount??0)>(previous.boostCount??0);
    const draft=previous&&phase===1&&sample.crashPhase===0&&(sample.draftCharge??0)>=15&&(previous.draftCharge??0)<15;
    const windBusy=this.shots.some(shot=>shot.name==='drift'&&shot.until>this.now);
    // One short original wind recording per transition; boost wins over a
    // coincident pass so the same source voice cannot mask its own reward.
    if(boost)this.cue('drift',40,0.32,0,0.25);
    else if(nearMiss){if(!windBusy)this.cue('drift',30,0.28,clamp(sample.nearSide??0,-1,1),0.18);}
    else if(draft){if(!windBusy)this.cue('drift',25,0.16,0,0.12);}
    else if(previous&&sample.passes>previous.passes)this.cue('horn1',25,0.25,sample.trafficPan);
    if(phase>=2&&phase<=4&&previousPhase<2){
      // Alternate the original recordings using race identity, without consuming
      // simulation RNG or allowing audio to influence the result.
      const endings:readonly RaceSoundName[]=sample.mode===2?['survivalFinishFirst','survivalFinishSecond']:
        sample.mode===1?['continuousFinishFirst','continuousFinishSecond']:['finishFirst','finishSecond','finishThird'];
      this.cue(endings[(sample.raceEpoch-1)%endings.length]!,80,0.7);this.cue('showmanCongratulations',75,0.9);
    }
    if(phase===6&&previousPhase!==6)this.cue('crowdCongratulations',60,0.5);
    if(phase===7&&previousPhase!==7){this.stopSounds();this.cue('womanDie',80,0.8);this.cue('gameOver',70,0.65);}
    const driving=phase>=1&&phase<=4&&sample.speed>0,crashing=sample.crashPhase!==0;
    this.speedBed(sample,phase,crashing);
    const braking=(sample.held&2)!==0,accelerating=(sample.held&1)!==0;
    if(driving&&accelerating&&(!previous||previous.speed<=0))this.cue('engineStart',50,0.5);
    const pitch=clamp((0.75+sample.speed/360+(sample.gear?0:0.1))*(sample.boosting?1.06:1),0.75,1.9);
    this.loop('engineRun',driving&&!crashing&&!braking,accelerating?0.38:0.24,pitch);
    const pressure=sample.brakePressure===undefined?undefined:clamp(sample.brakePressure,0,1);
    // Keep the original held brake voice, with a gentler bite and pressure-led
    // release tail. Proof/ending samples without the new state retain source gain.
    const brakeGain=pressure===undefined?.35:braking?.1+pressure*.3:pressure*.4;
    this.loop('brake',driving&&!crashing&&(braking||(pressure??0)>.02),brakeGain,
      pressure===undefined?pitch:pitch*(.9+pressure*.1));
    const slideIntensity=sample.sliding?clamp((1-(sample.slideGrip??1))/.35,0,1):0;
    // Ease the same original tire voice into a slide rather than stacking a new loop.
    const trailLoad=clamp((sample.trailTurnIn??0)/.18,0,1)*.5;
    const grip=phase===1&&!sample.offRoad&&!sample.sliding?clamp(Math.max(sample.gripWarning??0,trailLoad),0,1):0;
    this.loop('skid',driving&&!crashing&&(sample.skidding||slideIntensity>0||grip>.05),
      slideIntensity>0?.18+slideIntensity*.22:sample.skidding?.4:.06+grip*.08,1+slideIntensity*.06);
    const surface=sample.roadSurface;
    if(surface){
      // Reuse the original tire/shoulder recording. Gain follows contact load;
      // compact pitch bands distinguish sand/grass/snow/mud without new assets.
      const kind=surface.leftSurface||surface.rightSurface;
      const tirePitch=kind===1?.83:kind===2?1.08:kind===3?1.28:kind===4?.65:.95;
      const edge=Math.max(surface.leftEdge,surface.rightEdge),chatter=edge>0?((sample.surfaceStep??0)%8<3?1:.55):1;
      const gain=(sample.offRoad?.08+surface.offRoadDepth*.34:.04+surface.roughness*.12)*clamp(sample.speed/60,0,1)*chatter;
      this.loop('offRoad',driving&&!crashing&&(sample.offRoad||surface.roughness>.02),gain,tirePitch);
    }else this.loop('offRoad',driving&&!crashing&&sample.offRoad,0.25);
    this.loop('drift',driving&&crashing,0.45);
    this.loop('scoreBonus',phase===5,0.35);
    this.loop('trafficEngine1',driving&&sample.traffic>0&&sample.traffic%3===1,0.12,pitch);
    this.loop('trafficEngine2',driving&&sample.traffic>0&&sample.traffic%3===2,0.12,pitch);
    this.loop('trafficEngine3',driving&&sample.traffic>0&&sample.traffic%3===0,0.12,pitch);
    this.last={...sample};
  }
}

/** Source radio preview owns only its wave/feedback and streamed music. */
export class RadioAudioPreview {
  private wave:AudioVoice|null=null;
  private feedback:AudioVoice[]=[];
  private key='';
  private volume=-1;
  private disposed=false;
  private foreground=true;
  private unsubscribe:()=>void;
  constructor(private backend:RaceAudioBackend=audio){
    setRaceAudioSettings({radio:0});
    this.unsubscribe=subscribeRaceAudioSettings(()=>this.refresh());
    this.feedback.push(this.backend.voice(RACE_SOUNDS.radioSelect,{bus:'UI',volume:settings.muted?0:settings.sfxVolume,maxVoices:1}));
  }
  private refresh():void {
    if(this.disposed||!this.foreground)return;
    const track=RADIO_TRACKS[settings.radio]!,volume=settings.muted?0:settings.musicVolume,sfx=settings.muted?0:settings.sfxVolume;
    if(this.key!==track.key||this.volume!==volume){this.backend.music(track.key,{volume,fade:0});musicOwners.set(this.backend,this);this.key=track.key;this.volume=volume;}
    if(!this.wave)this.wave=this.backend.voice(RACE_SOUNDS.wave,{loop:true,bus:'SFX',volume:sfx*0.2,maxVoices:1,priority:10});
    else this.wave.set({volume:sfx*0.2});
  }
  move(direction:number):void {
    if(this.disposed)return;
    const next=clamp(settings.radio+(direction<0?-1:1),0,RADIO_TRACKS.length-1);
    if(next===settings.radio)return;
    setRaceAudioSettings({radio:next});
    // Keep only the latest selection feedback, as the source sound channel does.
    for(const voice of this.feedback)voice.stop();
    this.feedback=[this.backend.voice(RACE_SOUNDS.radioMove,{bus:'UI',volume:settings.muted?0:settings.sfxVolume,maxVoices:1})];
  }
  setForeground(foreground:boolean):void {
    this.foreground=foreground;
    if(!foreground){this.wave?.stop();this.wave=null;for(const voice of this.feedback)voice.stop();this.feedback=[];}
    else this.refresh();
  }
  confirm():void {
    if(this.disposed)return;
    this.dispose();
    if(!settings.muted)audio.play(RACE_SOUNDS.radioConfirm,{bus:'UI',volume:settings.sfxVolume,maxVoices:1});
  }
  dispose():void {
    if(this.disposed)return;this.disposed=true;this.unsubscribe();this.wave?.stop();this.wave=null;
    for(const voice of this.feedback)voice.stop();this.feedback=[];
    // A direct scene change can already have handed music to the race sampler.
    if(musicOwners.get(this.backend)===this){this.backend.stopMusic({fade:0});musicOwners.delete(this.backend);}
  }
}

/** A boot/world owns its controller. UI disposal handles scene/editor/test rebuilds. */
export const RaceAudioLifecycle=defineUI({name:'RaceAudioLifecycle',root(){
  let restored=false;
  try{const saved=gameengine.kv.get<Partial<RaceAudioSettings>|null>(SETTINGS_KEY,null);if(saved&&typeof saved==='object'){settings=cleanSettings(saved);restored=true;}}catch{/* Denied storage uses defaults/session values. */}
  // Controls can mount first. Publish restored preferences directly to their
  // observers; do not route this initialization through a UI intent or save.
  if(restored)for(const listener of listeners)listener(getRaceAudioSettings());
  const controller=new RaceAudioController();activeController=controller;
  const race=useResource(RaceState);
  createEffect(()=>{if(race()?.initialized!==true)controller.deactivate();});
  const off=app.onLifecycle(state=>controller.setForeground(state==='foreground'));
  onCleanup(()=>{off();controller.dispose();if(activeController===controller)activeController=null;});
  return null;
}});

// Existing sim data is observed after the transaction; no audio completion can
// admit a race tick, choose a route, advance RNG or delay a score/timer outcome.

export const RaceAudioPresentation=defineSystem({
  name:'RaceAudioPresentation',stage:'LateUpdate',after:['RaceAudioLifecycle','CollisionWarningPresentation','CornerEntryFeedbackPresentation'],
  query:query(read(RouteDriver),read(RouteTrafficCoordinates),read(TerrainDriver),read(CrashDriver),read(TrafficPool)),
  runIf:{any:[{query:query(read(RouteDriver))},{resource:RaceState,field:'initialized',value:true}]},
  resources:[read(RaceState),read(RaceMode),read(DrivingState),read(DrivingInput),read(NearMissCombo),read(SlipstreamState),read(CornerSlideState),read(CollisionBumpState),read(CollisionWarningState),read(CornerExitState),read(RivalEncounter),read(CornerEntryFeedback),read(TrailBrakeState)],
  run(ctx,q){
    if(!activeController||ctx.step===0)return;
    const race=ctx.get(RaceState),driving=ctx.get(DrivingState),held=ctx.get(DrivingInput),combo=ctx.get(NearMissCombo),slipstream=ctx.get(SlipstreamState),slide=ctx.get(CornerSlideState),bump=ctx.get(CollisionBumpState),warning=ctx.get(CollisionWarningState),exit=ctx.get(CornerExitState),rival=ctx.get(RivalEncounter),cornerEntry=ctx.get(CornerEntryFeedback),trail=ctx.get(TrailBrakeState),source=originalRouteSources(ctx.get(RaceMode).value);
    if(!race.initialized||q.count!==1){activeController.deactivate();return;}
    for(const chunk of q.chunks())for(let row=0;row<chunk.length;row++){
      const route=chunk.get(RouteDriver,row),coordinates=chunk.get(RouteTrafficCoordinates,row),terrain=chunk.get(TerrainDriver,row),crash=chunk.get(CrashDriver,row),pool=chunk.get(TrafficPool,row);
      const biome=source.get(route.mapId as SourceBiomeId,route.gradient as -1|0|1);
      const entry=source.catalog.entries[route.mapId-1]!;
      const playerZ=route.camera+biome.playerOffsetZ;
      const roadSurface=sampleRoadSurface(driving.lateral,terrain.previousGap,biome.terrain,biome.roadTerrain);
      let nearest=-1,gap=2000;
      for(let slot=0;slot<pool.population;slot++)if(pool.active[slot]&&pool.moving[slot]){
        const distance=Math.abs(coordinates.rawZ[slot]!-playerZ);if(distance<gap){gap=distance;nearest=slot;}
      }
      const entryOwned=cornerEntry.initialized&&cornerEntry.visible&&cornerEntry.raceEpoch===race.raceEpoch&&
        cornerEntry.routeEpoch===route.routeEpoch&&cornerEntry.mapEpoch===route.mapEpoch&&cornerEntry.mapId===route.mapId;
      activeController.sample({active:route.initialized,mode:ctx.get(RaceMode).value,raceEpoch:race.raceEpoch,phase:race.phase,resumePhase:race.resumePhase,
        countdownTicks:race.countdownTicks,remainingTicks:race.remainingTicks,checkpoints:race.consumedCheckpoints,passes:route.passAwardCount,
        speed:driving.legacySpeed,gear:driving.gear,held:held.keyboard|held.ui,crashPhase:crash.phase,impacts:crash.consumedAcceptedCount,
        forkMapEpoch:route.mapEpoch,forkAvailable:hasRouteChoice(ctx.get(RaceMode).value,entry.links.left,entry.links.right),
        forkLocked:route.choiceLatched,forkSide:route.chosenSide,
        heavyImpact:bump.initialized&&bump.raceEpoch===race.raceEpoch&&bump.mapEpoch===route.mapEpoch&&
          bump.impactCount>0&&bump.impactCount===crash.consumedAcceptedCount&&bump.heavy,
        warningLevel:warning.active&&warning.raceEpoch===race.raceEpoch&&warning.mapEpoch===route.mapEpoch?warning.level:0,
        roadSurface,surfaceStep:ctx.step,skidding:terrain.skidding,offRoad:terrain.leftOutside||terrain.rightOutside,nearMisses:combo.raceEpoch===race.raceEpoch?combo.totalEvents:0,nearSide:combo.lastSide,
        sliding:(race.phase===1||((race.phase===8||race.phase===9)&&race.resumePhase===1))&&slide.initialized&&slide.raceEpoch===race.raceEpoch&&slide.active,
        slideGrip:slide.grip,
        cornerAdvice:entryOwned?cornerEntry.advice:0,cornerAdviceMap:route.mapEpoch,cornerAdviceDirection:entryOwned?cornerEntry.direction:0,
        brakePressure:trail.initialized&&trail.raceEpoch===race.raceEpoch&&trail.mapEpoch===route.mapEpoch&&
          trail.lastStep===ctx.step&&trail.lastImpactCount===crash.consumedAcceptedCount?trail.pressure:undefined,
        trailTurnIn:trail.initialized&&trail.raceEpoch===race.raceEpoch&&trail.mapEpoch===route.mapEpoch&&
          trail.lastStep===ctx.step&&trail.lastImpactCount===crash.consumedAcceptedCount?trail.turnIn:0,
        gripWarning:cornerEntry.initialized&&cornerEntry.raceEpoch===race.raceEpoch&&cornerEntry.routeEpoch===route.routeEpoch&&
          cornerEntry.mapEpoch===route.mapEpoch&&cornerEntry.mapId===route.mapId?cornerEntry.gripWarning:0,
        rivalWins:rival.initialized&&rival.raceEpoch===race.raceEpoch&&rival.routeEpoch===route.routeEpoch?rival.winCount:0,
        rivalPhase:rival.initialized&&rival.raceEpoch===race.raceEpoch&&rival.routeEpoch===route.routeEpoch?rival.phase:0,
        rivalNoticeTicks:rival.initialized&&rival.raceEpoch===race.raceEpoch&&rival.routeEpoch===route.routeEpoch?rival.noticeTicks:0,
        cornerExits:exit.initialized&&exit.raceEpoch===race.raceEpoch?exit.rewardCount:0,
        cornerExitNoticeTicks:exit.initialized&&exit.raceEpoch===race.raceEpoch&&exit.mapEpoch===route.mapEpoch?exit.noticeTicks:0,
        cornerExitQuality:exit.quality,
        draftCharge:slipstream.initialized&&slipstream.raceEpoch===race.raceEpoch?slipstream.chargeTicks:0,
        boosting:slipstream.initialized&&slipstream.raceEpoch===race.raceEpoch&&slipstream.boostTicks>0,
        boostCount:slipstream.initialized&&slipstream.raceEpoch===race.raceEpoch?slipstream.boostCount:0,traffic:nearest<0?0:nearest+1,
        trafficPan:nearest<0?0:clamp(pool.offset[nearest]!-driving.lateral,-1,1)},gameengine.clock.wallNow()/1000);
    }
  }
});
