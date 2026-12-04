import {defineSystem,query,read,write} from '@gameengine/runtime';
import {RivalEncounter,RaceOwner,RouteDriver,RaceState} from '../schema.gen.ts';
import {emptyRival} from './rival-encounter-math.ts';

/** Clear stale encounter ownership even when a paused actor does not advance
 * traffic. Ownerless proof scenes remain default-inert and skip this observer. */
export const ReconcileRivalEncounter=defineSystem({
  name:'ReconcileRivalEncounter',after:['AdmitRace'],before:['AdvanceDriving','AdvanceRoute','AdvanceTraffic'],
  runIf:{any:[{query:query(read(RaceOwner),read(RouteDriver))},{resource:RivalEncounter,field:'initialized'}]},
  query:query(read(RaceOwner),read(RouteDriver)),resources:[write(RivalEncounter),read(RaceState)],
  run(ctx,owners){
    const current=ctx.get(RivalEncounter),race=ctx.get(RaceState);
    if(!current.initialized)return;
    let valid=owners.count===1&&race.initialized;
    for(const chunk of owners.chunks())for(let row=0;row<chunk.length;row++)valid=valid&&chunk.get(RaceOwner,row).enabled;
    if(!valid||current.raceEpoch!==race.raceEpoch||current.routeEpoch!==race.routeEpoch||ctx.step<current.lastStep){ctx.set(RivalEncounter,emptyRival());return;}
    if(race.phase>=2&&race.phase<=7)ctx.set(RivalEncounter,{...current,phase:0,noticeTicks:0,bonusStep:0,bonusPoints:0,gap:0});
  },
});
