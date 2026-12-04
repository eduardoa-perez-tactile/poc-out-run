import {worldTest,expect} from '@gameengine/test';
import {pcg32,type AudioVoice} from '@gameengine/runtime';
import {originalRouteSources} from '../../src/content/route-boot.ts';
import {advanceRouteState,emptyRouteDriver} from '../../src/sim/route-math.ts';
import {advanceRouteChoice,emptyRouteChoice,routeChoiceLeadRows,type RouteChoiceInput} from '../../src/ui/route-choice-math.ts';
import {RaceAudioController,type RaceAudioBackend,type RaceAudioSample} from '../../src/audio/race-audio.ts';
import {RACE_SOUNDS} from '../../src/content/audio-catalog.ts';

const base:RouteChoiceInput={valid:true,mode:0,phase:1,resumePhase:1,raceEpoch:1,routeEpoch:1,mapEpoch:1,mapId:1,
  playerRow:700,swapLine:1000,lastLine:1800,speed:200,leftMapId:2,rightMapId:3,roadSide:1,
  choiceLatched:false,chosenSide:0,nextMapId:0};

worldTest('route.choice real source boundary previews canonical lineup and preserves the actual locked destination',({world})=>{
  const hash=world.hash(),content=originalRouteSources(),data=content.get(1,0),links=content.catalog.entries[0]!.links;
  const input={...base,swapLine:data.swapLine,lastLine:data.lastLine,leftMapId:links.left,rightMapId:links.right,
    playerRow:data.swapLine-routeChoiceLeadRows(200)+1};
  const preview=advanceRouteChoice(emptyRouteChoice(),input);
  expect(preview.visible).toBe(true);expect(preview.locked).toBe(false);expect(preview.selectedSide).toBe(1);
  expect(preview.leftMapId).toBe(2);expect(preview.rightMapId).toBe(3);
  const route={...emptyRouteDriver(),initialized:true,routeEpoch:1,mapEpoch:1,entryCount:1};
  const camera=data.swapLine*data.segmentLength-data.playerOffsetZ,rng=pcg32(0,0,0,0);
  const at=advanceRouteState(route,camera,0,true,content,rng,1);
  expect(at.route.choiceLatched).toBe(false);
  const lineup=advanceRouteChoice(preview,{...input,playerRow:data.swapLine,roadSide:0});
  expect(lineup.selectedSide).toBe(0);expect(lineup.locked).toBe(false);
  const after=advanceRouteState(at.route,camera+data.segmentLength,1,true,content,rng,2);
  expect(after.route.choiceLatched).toBe(true);expect(after.route.nextMapId).toBe(links.right);
  const locked=advanceRouteChoice(lineup,{...input,playerRow:data.swapLine+1,roadSide:0,
    choiceLatched:after.route.choiceLatched,chosenSide:after.route.chosenSide,nextMapId:after.route.nextMapId});
  expect(locked.visible).toBe(true);expect(locked.locked).toBe(true);expect(locked.selectedSide).toBe(1);
  expect(world.hash()).toBe(hash);
});

worldTest('route.choice retains approach after braking and pause but clears stale ownership phases modes and goal forks',()=>{
  const visible=advanceRouteChoice(emptyRouteChoice(),base);
  expect(visible.visible).toBe(true);
  const braking=advanceRouteChoice(visible,{...base,speed:0});expect(braking.visible).toBe(true);
  const paused=advanceRouteChoice(braking,{...base,phase:8,speed:0});
  expect(paused.visible).toBe(false);expect(paused.approaching).toBe(true);
  const resuming=advanceRouteChoice(paused,{...base,phase:9,speed:0});expect(resuming.visible).toBe(false);
  expect(advanceRouteChoice(resuming,{...base,speed:0}).visible).toBe(true);
  for(const change of [{mapEpoch:2},{raceEpoch:2},{routeEpoch:2},{mapId:2}]){
    expect(advanceRouteChoice(visible,{...base,playerRow:0,...change}).visible).toBe(false);
  }
  for(const change of [{valid:false},{phase:0},{phase:2},{phase:7},{mode:1},{mode:2},{leftMapId:16,rightMapId:16}]){
    expect(advanceRouteChoice(visible,{...base,...change}).visible).toBe(false);
  }
});

worldTest('route.choice original confirmation cues once and consumes historical paused muted and background locks',()=>{
  const played:{key:string;volume:number;pan:number}[]=[];
  const backend:RaceAudioBackend={voice(key,options){played.push({key,volume:options.volume??1,pan:options.pan??0});return {set(){},stop(){}}as AudioVoice;},music(){},stopMusic(){}};
  let muted=false;
  const controller=new RaceAudioController(backend,()=>({radio:0,muted,musicVolume:0,sfxVolume:1}));
  const sample:RaceAudioSample={active:true,mode:0,raceEpoch:1,phase:1,resumePhase:1,countdownTicks:0,remainingTicks:9000,
    checkpoints:0,passes:0,speed:0,gear:0,held:0,crashPhase:0,impacts:0,skidding:false,offRoad:false,traffic:0,trafficPan:0,
    forkMapEpoch:1,forkAvailable:true,forkLocked:false,forkSide:1};
  const cues=()=>played.filter(x=>x.key===RACE_SOUNDS.radioConfirm);
  controller.sample({...sample,forkLocked:true},0);expect(cues().length).toBe(0);
  controller.sample(sample,.1);controller.sample({...sample,forkLocked:true},.2);controller.sample({...sample,forkLocked:true},.3);
  expect(cues().length).toBe(1);expect(cues()[0]!.volume).toBeCloseTo(.3,6);expect(cues()[0]!.pan).toBeCloseTo(.2,6);
  controller.sample({...sample,forkMapEpoch:2,forkLocked:true},.4);expect(cues().length).toBe(1);
  controller.sample({...sample,forkMapEpoch:2},.5);controller.sample({...sample,forkMapEpoch:2,forkLocked:true,phase:8},.6);
  controller.sample({...sample,forkMapEpoch:2,forkLocked:true},.7);
  controller.sample({...sample,forkMapEpoch:3},.8);muted=true;controller.sample({...sample,forkMapEpoch:3,forkLocked:true},.9);
  muted=false;controller.sample({...sample,forkMapEpoch:3,forkLocked:true},1);
  controller.sample({...sample,forkMapEpoch:4},1.1);controller.setForeground(false);
  controller.sample({...sample,forkMapEpoch:4,forkLocked:true},1.2);controller.setForeground(true);
  controller.sample({...sample,forkMapEpoch:4,forkLocked:true},1.3);
  controller.sample({...sample,mode:1,forkMapEpoch:5},1.4);controller.sample({...sample,mode:1,forkMapEpoch:5,forkLocked:true},1.5);
  controller.sample({...sample,forkMapEpoch:6,forkAvailable:false},1.6);controller.sample({...sample,forkMapEpoch:6,forkAvailable:false,forkLocked:true},1.7);
  controller.sample({...sample,raceEpoch:2,forkLocked:true},1.8);expect(cues().length).toBe(1);
  controller.sample({...sample,raceEpoch:2},1.9);controller.sample({...sample,raceEpoch:2,forkLocked:true,forkSide:0},2);
  expect(cues().length).toBe(2);expect(cues()[1]!.pan).toBeCloseTo(-.2,6);
  controller.dispose();
});
