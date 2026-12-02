import {worldTest,expect} from '@gameengine/test';
import {ProjectionBuffers} from '../../src/render/projection-buffers.ts';
import {appendTrafficIntentLight} from '../../src/render/traffic-intent-lights.ts';

worldTest('traffic.intent.visual lamps share body direction clipping and fixed-step blink without changing source state',()=>{
  const b=new ProjectionBuffers(2),p={left:-.3,right:.3,bottom:-.7,top:0,height:.7,depth:.03},before=JSON.stringify(p);
  b.reset();expect(appendTrafficIntentLight(b,p,60,70,-1,1)).toBe(2);
  const left=Array.from(b.positions);expect(left[0]!).toBeLessThan(0);
  for(let q=0;q<2;q++)for(let v=0;v<4;v++)expect(b.colors[q*16+v*4+3]).toBe(0);
  expect(Array.from(b.colors.slice(16,19))).toEqual([255,184,32]);
  b.reset();expect(appendTrafficIntentLight(b,p,60,70,1,1)).toBe(2);
  expect(b.positions[0]!).toBeGreaterThan(0);
  // Re-rendering a paused fixed step keeps the identical cluster and phase.
  const right=Array.from(b.positions);b.reset();appendTrafficIntentLight(b,p,60,70,1,1);
  expect(Array.from(b.positions)).toEqual(right);
  b.reset();expect(appendTrafficIntentLight(b,p,60,70,1,9)).toBe(0);expect(b.count).toBe(0);
  expect(appendTrafficIntentLight(b,p,60,70,0,1)).toBe(0);
  expect(appendTrafficIntentLight(b,{...p,bottom:-.3},60,70,1,17)).toBe(0);
  expect(JSON.stringify(p)).toBe(before);
});
