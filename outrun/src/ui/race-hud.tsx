import {createEffect,defineUI,defineView,emit,onCleanup,untrack,useResource,views,Widget,type ViewHandle} from '@gameengine/ui';
import {scenes,gameengine,defineSystem,KeyEvent,Keys} from '@gameengine/runtime';
import {routeTreeArt} from '../content/race-hud-art.ts';
import {showRankings} from './rankings.tsx';
import {MenuAction} from '../sim/pre-race-selection.ts';
import {RaceState,RaceMode,DrivingState,RaceRestartRequested,PreRaceAction,NearMissCombo,SlipstreamState,CheckpointFeedback,CornerExitState,RouteChoiceFeedback,RivalEncounter,CornerEntryFeedback} from '../schema.gen.ts';
import {createRouteHudFeedback,raceHudModel,raceResultsModel,type RaceHudModel,type RaceResultsModel} from './race-hud-model.ts';

let resultsKeyboardOwner:((keys:Iterable<{code:number;down:boolean}>)=>void)|null=null;

const starting:RaceHudModel={routeTree:routeTreeArt(1),checkpointLap:'',showCheckpoint:false,time:'155',score:'0',lap:'00:00.00',speed:'0',gear:'AUTO · LOW',stage:'STAGE 1/5',notice:'READY',bonus:'',showNotice:true,showBonus:false,urgent:false};
export const RaceHudView=defineView<RaceHudModel>({
  name:'RaceHud',layer:'overlay',blockInput:false,
  description:'Live race time, score, lap, speed, gear, stage and countdown; keeps the road clear.',
  samples:{start:starting,checkpoint:{...starting,notice:'',showNotice:false,showCheckpoint:true,checkpointBonus:'+60 SEC',showCheckpointBonus:true,timeReward:true,checkpointLap:"00 '42 ''36"},racing:{...starting,time:'98',score:'1,250,000',lap:'00:57.25',speed:'288',gear:'AUTO · HIGH',notice:'',showNotice:false},
    cornerEntry:{...starting,time:'72',speed:'288',notice:'',showNotice:false,showCornerEntry:false,cornerEntryLabel:'SHARP RIGHT · BRAKE',cornerEntryRight:true,cornerEntryLeft:false},
    rivalActive:{...starting,time:'72',speed:'288',notice:'',showNotice:false,showRival:false,rivalLabel:'RIVAL · 0.8 S AHEAD',rivalGoal:'PASS BEFORE CHECKPOINT'},
    rivalWon:{...starting,time:'68',score:'2,350,000',speed:'288',notice:'',showNotice:false,showRival:true,rivalLabel:'RIVAL BEATEN +50,000',rivalGoal:'NICE OVERTAKE!'},
    approachLeft:{...starting,time:'72',speed:'288',notice:'',showNotice:false,showRouteChoice:true,routeChoiceTitle:'CHOOSE ROUTE',routeChoiceLeftArt:routeTreeArt(2),routeChoiceRightArt:routeTreeArt(3),routeChoiceLeftLabel:'ROUTE 2',routeChoiceRightLabel:'ROUTE 3',routeChoiceLeftSelected:true,routeChoiceRightSelected:false},
    lockedRight:{...starting,time:'68',speed:'288',notice:'',showNotice:false,showRouteChoice:true,routeChoiceTitle:'ROUTE LOCKED',routeChoiceLeftArt:routeTreeArt(2),routeChoiceRightArt:routeTreeArt(3),routeChoiceLeftLabel:'ROUTE 2',routeChoiceRightLabel:'ROUTE 3',routeChoiceLeftSelected:false,routeChoiceRightSelected:true},
    urgent:{...starting,time:'9',score:'36,256,000',speed:'330',notice:'',showNotice:false,urgent:true},
    cleanExit:{...starting,notice:'',showNotice:false,bonus:'CLEAN EXIT · +13 KM/H',showBonus:false},
    greatExit:{...starting,notice:'',showNotice:false,bonus:'GREAT EXIT · +20 KM/H',showBonus:false},
    goal:{...starting,time:'42',score:'88,512,000',stage:'GOAL',notice:'GOAL!',bonus:'TIME BONUS 41.5 S',showBonus:true},
    combo:{...starting,notice:'',showNotice:false,showCombo:true,comboLabel:'COMBO x3 · 60%',comboFill:.6},
    nearMissLeft:{...starting,notice:'',showNotice:false,showCombo:true,comboLabel:'COMBO x2 · 100%',comboFill:1,showNearMiss:true,nearMissLabel:'NEAR MISS +20,000',nearLeft:true},
    nearMissRight:{...starting,notice:'',showNotice:false,showCombo:true,comboLabel:'COMBO x5 · 90%',comboFill:.9,showNearMiss:true,nearMissLabel:'NEAR MISS +50,000',nearRight:true},
    drafting:{...starting,notice:'',showNotice:false,showCombo:true,comboLabel:'COMBO x2 · 80%',showDraft:false,slipstreamLabel:'DRAFT 67%'},
    boosting:{...starting,notice:'',showNotice:false,speed:'363',showCombo:true,comboLabel:'COMBO x3 · 90%',showNearMiss:true,nearMissLabel:'NEAR MISS +30,000',nearLeft:true,showBoost:false,slipstreamLabel:'BOOST! · 1.5 S'}},
  render:model=><Widget id="race-hud" doc="race-hud" props={{
    showCornerEntry:()=>model().showCornerEntry===true,cornerEntryLabel:()=>model().cornerEntryLabel??'',
    cornerEntryLeft:()=>model().cornerEntryLeft===true,cornerEntryRight:()=>model().cornerEntryRight===true,
    routeTree:()=>model().routeTree,checkpointLap:()=>model().checkpointLap,showCheckpoint:()=>model().showCheckpoint,
    checkpointBonus:()=>model().checkpointBonus??'',showCheckpointBonus:()=>model().showCheckpointBonus===true,timeReward:()=>model().timeReward===true,
    time:()=>model().time,score:()=>model().score,lap:()=>model().lap,speed:()=>model().speed,gear:()=>model().gear,stage:()=>model().stage,
    notice:()=>model().notice,bonus:()=>model().bonus,showNotice:()=>model().showNotice,showBonus:()=>model().showBonus,urgent:()=>model().urgent,
    comboLabel:()=>model().comboLabel??'COMBO x1 · 0%',showCombo:()=>model().showCombo===true,
    nearMissLabel:()=>model().nearMissLabel??'',showNearMiss:()=>model().showNearMiss===true,nearLeft:()=>model().nearLeft===true,nearRight:()=>model().nearRight===true,
    showRival:()=>model().showRival===true,rivalLabel:()=>model().rivalLabel??'RIVAL',rivalGoal:()=>model().rivalGoal??'PASS BEFORE CHECKPOINT',
    showRouteChoice:()=>model().showRouteChoice===true,routeChoiceTitle:()=>model().routeChoiceTitle??'CHOOSE ROUTE',
    routeChoiceLeftArt:()=>model().routeChoiceLeftArt??routeTreeArt(2),routeChoiceRightArt:()=>model().routeChoiceRightArt??routeTreeArt(3),
    routeChoiceLeftLabel:()=>model().routeChoiceLeftLabel??'ROUTE 2',routeChoiceRightLabel:()=>model().routeChoiceRightLabel??'ROUTE 3',
    routeChoiceLeftSelected:()=>model().routeChoiceLeftSelected===true,routeChoiceRightSelected:()=>model().routeChoiceRightSelected===true,
    slipstreamLabel:()=>model().slipstreamLabel??'',showDraft:()=>model().showDraft===true,showBoost:()=>model().showBoost===true,
  }}/>,
});
export const RaceResultsView=defineView<RaceResultsModel>({
  name:'RaceResults',layer:'overlay',blockInput:true,dims:true,
  description:'Final race score and a recorded restart action. Intent: restart.',
  samples:{win:{title:'FINISH!',score:'148,360,000',summary:'TIME BONUS 42 S'},timeout:{title:'TIME UP',score:'26,250,000',summary:'STAGE 3 · TRY AGAIN'}},
  render:(model,{intent})=><Widget id="race-results" doc="race-hud-results" props={{title:()=>model().title,score:()=>model().score,summary:()=>model().summary}}
    onIntent={(_,event)=>{const name=event.path.at(-1);if(name)intent(name);}}/>,
});
export const RaceHudOverlay=defineUI({
  name:'RaceHudOverlay',
  root(){
    const mode=useResource(RaceMode),race=useResource(RaceState),driving=useResource(DrivingState),combo=useResource(NearMissCombo),slipstream=useResource(SlipstreamState),checkpoint=useResource(CheckpointFeedback),cornerExit=useResource(CornerExitState),routeChoice=useResource(RouteChoiceFeedback),rival=useResource(RivalEncounter),entry=useResource(CornerEntryFeedback);
    let handledWin=0;
    const routeFeedback=createRouteHudFeedback();
    const home=()=>{emit(PreRaceAction,{action:MenuAction.Home,value:0});scenes.enter('scenes/pre-race.scene.json');};
    let hud:ViewHandle<RaceHudModel>|null=null,results:ViewHandle<RaceResultsModel>|null=null;
    const resultAction=(name:string)=>{
      const current=race();if(!current)return;
      if(name==='restart')emit(RaceRestartRequested,{});
      else if(name==='home')home();
      else if(name==='rankings')showRankings({mode:mode()?.value??0,difficulty:current.difficulty,population:current.population});
    };
    const held=new Set<number>();
    const keyboard=(keys:Iterable<{code:number;down:boolean}>)=>{
      for(const key of keys){
        if(!key.down){held.delete(key.code);continue;}
        if(held.has(key.code))continue;held.add(key.code);
        // Ranking name entry owns its keys while it covers results.
        if(!results||views.top()!=='RaceResults')continue;
        if(key.code===Keys.Enter)resultAction('restart');
        else if(key.code===Keys.Escape)resultAction('home');
        else if(key.code===Keys.KeyR)resultAction('rankings');
      }
    };
    resultsKeyboardOwner=keyboard;
    createEffect(()=>{
      const current=race(),driver=driving(),active=current?.initialized===true&&driver?.active===true;
      const model=active&&driver?raceHudModel(current,driver,mode()?.value??0,routeFeedback(current,checkpoint()),combo(),slipstream(),cornerExit(),routeChoice(),rival(),entry()):null;
      const terminal=active&&(current.phase===6||current.phase===7),result=terminal?raceResultsModel(current,mode()?.value??0):null;
      untrack(()=>{
        if(model&&!hud)hud=views.push(RaceHudView,model);else if(!model&&hud){hud.close({immediate:true});hud=null;}
        if(model)hud?.update(model);
        if(result&&!results)results=views.push(RaceResultsView,result,{onIntent:resultAction});
        else if(!result&&results){results.close({immediate:true});results=null;}
        if(result)results?.update(result);
        if(result&&current.outcome===1&&current.raceEpoch!==handledWin){
          const opened=showRankings({mode:mode()?.value??0,difficulty:current.difficulty,population:current.population},
            {score:current.score,totalTicks:current.totalTicks,submissionId:`${gameengine.clock.wallNow()}:${current.raceEpoch}:${current.score}`},home);
          if(opened)handledWin=current.raceEpoch;
        }
      });
    });
    onCleanup(()=>{held.clear();if(resultsKeyboardOwner===keyboard)resultsKeyboardOwner=null;hud?.close({immediate:true});results?.close({immediate:true});});
    return null;
  },
});

/** Raw keyboard shortcuts stay explicit when automatic UI navigation is disabled. */
export const RaceResultsKeyboard=defineSystem({
  name:'RaceResultsKeyboard',stage:'LateUpdate',after:['RaceHudOverlay'],before:['RankingsPresentation'],events:[KeyEvent],
  run(ctx){resultsKeyboardOwner?.(ctx.events.read(KeyEvent));},
});
