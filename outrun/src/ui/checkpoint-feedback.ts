import {defineSystem,query,read,write} from '@gameengine/runtime';
import {RouteDriver,CheckpointFeedback,RaceState} from '../schema.gen.ts';

/** Copy the durable checkpoint producer into a read-only HUD resource. The
 * original award/audio stay in their existing systems and never read this. */
export const CheckpointFeedbackPresentation=defineSystem({
  name:'CheckpointFeedbackPresentation',stage:'LateUpdate',
  query:query(read(RouteDriver)),resources:[write(CheckpointFeedback),read(RaceState)],
  run(ctx,owners){
    const race=ctx.get(RaceState);
    if(owners.count!==1||!race.initialized){
      ctx.set(CheckpointFeedback,{initialized:false,routeEpoch:0,mapId:0,checkpointCount:0,checkpointStep:0,bonusSeconds:0});return;
    }
    for(const chunk of owners.chunks())for(let row=0;row<chunk.length;row++){
      const route=chunk.get(RouteDriver,row);
      ctx.set(CheckpointFeedback,{initialized:route.initialized,routeEpoch:route.routeEpoch,mapId:route.mapId,
        checkpointCount:route.checkpointCount,checkpointStep:route.checkpointStep,bonusSeconds:route.checkpointBonusSeconds});
    }
  },
});
