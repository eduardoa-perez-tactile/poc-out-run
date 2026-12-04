import {worldTest,expect} from '@gameengine/test';
import {advanceOnCarSignals,emptyOnCarSignals,type OnCarSignalsInput} from '../../src/render/on-car-signals-math.ts';
const input:OnCarSignalsInput={step:1,raceEpoch:1,mapEpoch:1,valid:true,racing:true,frozen:false,reducedMotion:false,
  direction:1,advice:2,braking:false,pressure:0,boosting:false};
worldTest('on.car guidance distinguishes recommended braking from actual lamps and real boost',({world})=>{
  const hash=world.hash(),warn=advanceOnCarSignals(emptyOnCarSignals(),input);
  expect(warn.indicator).toBe(1);expect(warn.indicatorLit).toBe(true);expect(warn.advisory).toBe(2);expect(warn.brake).toBe(0);
  const braking=advanceOnCarSignals(warn,{...input,step:2,braking:true,pressure:.8,boosting:true});
  expect(braking.brake).toBe(.8);expect(braking.boost).toBe(0);
  const released=advanceOnCarSignals(braking,{...input,step:3,advice:0,braking:false,pressure:.5,boosting:true});
  expect(released.brake).toBe(0);expect(released.boost).toBe(1);expect(released.advisory).toBe(0);
  const ready=advanceOnCarSignals(released,{...input,step:4,advice:0,boosting:false,ready:true});
  expect(ready.ready).toBe(true);expect(ready.boost).toBe(0);
  expect(advanceOnCarSignals(ready,{...input,step:5,ready:true}).ready).toBe(false);
  expect(world.hash()).toBe(hash);
});
worldTest('on.car pulse clocks freeze reset and become steady with reduced motion',()=>{
  const initial=advanceOnCarSignals(emptyOnCarSignals(),input);
  const off=advanceOnCarSignals(initial,{...input,step:36});
  expect(off.indicatorLit).toBe(false);expect(off.advisoryLit).toBe(false);
  const paused=advanceOnCarSignals(off,{...input,step:90,frozen:true});
  expect(paused.clockTicks).toBe(off.clockTicks);expect(paused.indicatorLit).toBe(off.indicatorLit);
  const resumed=advanceOnCarSignals(paused,{...input,step:91});
  expect(resumed.clockTicks).toBe(off.clockTicks+1);
  const reduced=advanceOnCarSignals(paused,{...input,step:91,frozen:true,reducedMotion:true});
  expect(reduced.indicatorLit).toBe(true);expect(reduced.advisoryLit).toBe(true);expect(reduced.flameFrame).toBe(0);
  for(const change of [{valid:false},{racing:false}])expect(advanceOnCarSignals(initial,{...input,...change})).toEqual(emptyOnCarSignals());
  expect(advanceOnCarSignals(off,{...input,mapEpoch:2,step:40}).clockTicks).toBe(0);
});
