import {worldTest,expect} from '@gameengine/test';
import {math} from '@gameengine/runtime';
import {originalRouteSources} from '../../src/content/route-boot.ts';
import {createEmptyTrafficPool,startTrafficImpact} from '../../src/sim/traffic-math.ts';
import {advanceTrafficIntents,trafficIntentSafe,TRAFFIC_INTENT_LEAD_TICKS} from '../../src/sim/traffic-intent.ts';
import type {TrafficPlayerSample} from '../../src/sim/traffic-math.ts';

const q=math.fround,DT=q(1/60),data=()=>originalRouteSources().get(1,0);
const player=(z=150000,lateral=0,speed=100):TrafficPlayerSample=>({previousZ:z-speed,z,previousLateral:lateral,lateral,previousSide:0,side:0,playing:true});
function fixture(offsets:number[],z=152000){
  const pool={...createEmptyTrafficPool(),initialized:true,epoch:1};pool.parked=pool.parked.map(()=>1);
  offsets.forEach((offset,slot)=>{pool.parked[slot]=0;pool.active[slot]=1;pool.generation[slot]=1;
    pool.z[slot]=pool.previousZ[slot]=z;pool.offset[slot]=pool.previousOffset[slot]=q(offset);pool.speed[slot]=100;pool.ai[slot]=2;});return pool;
}
worldTest('traffic.intent lane changes announce for36 ticks and retain their committed target',()=>{
  const p=fixture([.5]),map=data(),sample=player();
  advanceTrafficIntents(p,sample,map,DT);const target=p.target[0]!;
  expect(p.intentDirection[0]).toBe(-1);expect(p.intentTicks[0]).toBe(1);expect(p.offset[0]).toBe(q(.5));
  for(let i=1;i<TRAFFIC_INTENT_LEAD_TICKS;i++)advanceTrafficIntents(p,player(150000,-.5),map,DT);
  expect(p.offset[0]).toBe(q(.5));expect(p.target[0]).toBe(target);
  advanceTrafficIntents(p,sample,map,DT);expect(p.offset[0]!<q(.5)).toBe(true);expect(p.intentDirection[0]).toBe(-1);
  const chaser=fixture([.5]);chaser.ai[0]=3;advanceTrafficIntents(chaser,player(150000,-.5),map,DT);
  const committed=chaser.target[0];advanceTrafficIntents(chaser,player(150000,.8),map,DT);expect(chaser.target[0]).toBe(committed);
});
worldTest('traffic.intent defers player cut-ins and actual overlapping fork arms while aliases remain equivalent',()=>{
  const map=data(),p=fixture([.5],150500),sample=player(150000,0,200);
  expect(trafficIntentSafe(p,0,0,sample,map)).toBe(false);
  advanceTrafficIntents(p,sample,map,DT);expect(p.intentDirection[0]).toBe(0);expect(p.offset[0]).toBe(q(.5));
  const overlapRow=4122,z=overlapRow*150,same=fixture([-.5,0],z);same.side[1]=1;
  // Authentic fork overlap: different logical arms still share body space.
  expect(map.segments[overlapRow]!.gap).toBe(22);
  expect(trafficIntentSafe(same,0,0,player(z-5000,0,100),map)).toBe(false);
  const period=map.totalCount*150;
  const aliased={...same,z:same.z.map(z=>z+period),previousZ:same.previousZ.map(z=>z+period)};
  expect(trafficIntentSafe(aliased,0,0,player(z-5000+period,0,100),map)).toBe(false);
});
worldTest('traffic.intent opens a body-wide escape from blocked rows without moving the player or teleporting traffic',()=>{
  const p=fixture([-.5,0,.5],158000),map=data(),sample=player(150000,0,200),before=JSON.stringify(sample),zs=p.z.slice();
  const open=fixture([-.9,0,.6],158000);
  expect(trafficIntentSafe(open,0,q(-.6),sample,map)).toBe(false); // Do not close the only reachable passage.
  const fork=fixture([-.9,0,.6],4122*150);fork.side.fill(1);
  expect(trafficIntentSafe(fork,0,q(-.6),player(4122*150-8000,0,200),map)).toBe(false);
  p.ai.fill(1);advanceTrafficIntents(p,sample,map,DT);
  expect(p.intentDirection[0]).toBe(-1);expect(p.target[0]).toBe(q(-.9));expect(p.offset[0]).toBe(q(-.5));
  for(let tick=0;tick<120;tick++)advanceTrafficIntents(p,sample,map,DT);
  expect(p.offset[0]).toBe(q(-.9));expect(p.z).toEqual(zs);expect(JSON.stringify(sample)).toBe(before);
  // The left/center car edges now leave room for the original player body plus
  // the two64-unit steering margins used by the corridor reservation.
  const leftX=q(p.offset[0]!*1600),centerX=q(p.offset[1]!*1600);
  expect(centerX-leftX>1100).toBe(true);
  expect(startTrafficImpact(p,0,1,1,1,q(.7),true)).toBe(true);
  expect(p.intentTicks[0]).toBe(0);expect(p.intentDirection[0]).toBe(0);
});
