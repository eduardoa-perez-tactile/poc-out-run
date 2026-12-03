import {defineSystem,query,read,ViewInfo} from '@gameengine/runtime';
import {DrivingState,DrivingInput,RaceState,SlipstreamState,RaceOwner,RouteDriver} from '../schema.gen.ts';
import {raceTimeFrozen,RacePhase} from '../sim/race-flow-math.ts';
import {advanceSpeedFeedback,emptySpeedFeedback,type SpeedFeedbackVisual} from './speed-feedback-math.ts';
let current:SpeedFeedbackVisual=emptySpeedFeedback();
export const getSpeedFeedback=():Readonly<SpeedFeedbackVisual>=>current;
export const SpeedFeedbackPresentation=defineSystem({
  name:'SpeedFeedbackPresentation',stage:'LateUpdate',before:['RoutePresentation','VehiclePresentation'],
  query:query(read(RaceOwner),read(RouteDriver)),
  resources:[read(DrivingState),read(DrivingInput),read(RaceState),read(SlipstreamState),read(ViewInfo)],
  run(ctx,owners){
    const local=ctx.local(()=>({state:emptySpeedFeedback(),step:ctx.step}));
    const race=ctx.get(RaceState),driver=ctx.get(DrivingState),input=ctx.get(DrivingInput),boost=ctx.get(SlipstreamState),view=ctx.get(ViewInfo);
    let enabled=owners.count===1&&race.initialized&&driver.active;
    for(const chunk of owners.chunks())for(let row=0;row<chunk.length;row++)enabled=enabled&&chunk.get(RaceOwner,row).enabled&&chunk.get(RouteDriver,row).initialized;
    local.state=advanceSpeedFeedback(local.state,{enabled,epoch:race.raceEpoch,speed:driver.legacySpeed,
      boosting:boost.initialized&&boost.raceEpoch===race.raceEpoch&&boost.boostTicks>0,
      braking:((input.keyboard|input.ui)&2)!==0,frozen:raceTimeFrozen(race.phase,race.activeTick),
      racing:race.phase===RacePhase.Racing||race.phase===RacePhase.Countdown,
      seconds:Math.max(0,ctx.step-local.step)*ctx.dt,aspect:view.width/Math.max(1,view.height)});
    local.step=ctx.step;current=local.state;
  },
});
