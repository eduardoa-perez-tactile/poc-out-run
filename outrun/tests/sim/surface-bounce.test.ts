import {worldTest,expect} from '@gameengine/test';
import {originalRouteSources} from '../../src/content/route-boot.ts';
import {sampleRoadSurface,applyRoadSurfaceDrag} from '../../src/sim/road-surface-math.ts';
import {terrainWheelContact} from '../../src/sim/terrain-math.ts';
import {advanceCarFeedback,emptyCarFeedback,type CarFeedbackInput} from '../../src/render/car-feedback-math.ts';

const base:CarFeedbackInput={step:1,routeEpoch:1,acceptedCount:0,active:true,paused:false,crashing:false,
  speed:180,steering:0,braking:false,skidding:false,leftEffect:0,rightEffect:0,impactDirection:-1};
function surfaceInput(lateral:number,gap:number,terrain:number,roadTerrain=0):CarFeedbackInput {
  const surface=sampleRoadSurface(lateral,gap,terrain,roadTerrain),contact=terrainWheelContact(lateral,gap,terrain,roadTerrain);
  return {...base,leftEffect:contact.leftEffect,rightEffect:contact.rightEffect,
    surfaceDepth:surface.offRoadDepth,surfaceRoughness:surface.roughness,leftEdge:surface.leftEdge,rightEdge:surface.rightEdge,
    leftSurface:surface.leftSurface,rightSurface:surface.rightSurface,surfaceEdgeEffect:terrain+1};
}
worldTest('surface.bounce driveable original sand and mud roads settle without perpetual body bounce or lost source wheel effects',()=>{
  const sources=originalRouteSources();
  for(const id of [4,10,12] as const){
    const data=sources.get(id,0),gap=data.segments[300]!.gap;
    const input=surfaceInput(0,gap,data.terrain,data.roadTerrain);
    expect(input.surfaceDepth).toBe(0);expect(input.surfaceRoughness!>0).toBe(true);
    expect(input.leftEdge).toBe(0);expect(input.rightEdge).toBe(0);
    let state=advanceCarFeedback(emptyCarFeedback(),base);
    for(let step=2;step<=92;step++){
      state=advanceCarFeedback(state,{...input,step});
      if(step>20){expect(state.surfaceLift).toBe(0);expect(state.lift).toBe(0);expect(state.lean).toBe(0);}
    }
    expect(state.leftType).toBe(data.roadTerrain+1);expect(state.rightType).toBe(data.roadTerrain+1);
    expect(applyRoadSurfaceDrag(180,sampleRoadSurface(0,gap,data.terrain,data.roadTerrain),data.terrain,1/60)).toBe(180);
  }
});
worldTest('surface.bounce real edges offroad impacts pause and reentry retain their feedback',()=>{
  const neutral=advanceCarFeedback(emptyCarFeedback(),base);
  const edge=surfaceInput((1831-210)/1600,0,4);
  expect(edge.surfaceDepth).toBe(0);expect(edge.rightEdge!>.99).toBe(true);
  const edgeState=advanceCarFeedback(neutral,{...edge,step:2});
  expect(Math.abs(edgeState.surfaceLift)>0).toBe(true);expect(Math.abs(edgeState.surfaceLean)>0).toBe(true);
  const offroad=surfaceInput(-1.5,0,4);
  const rough=advanceCarFeedback(neutral,{...offroad,step:3});
  expect(rough.surfaceDepth>.8).toBe(true);expect(Math.abs(rough.surfaceLift)>0).toBe(true);
  expect(rough.leftType).toBe(5);expect(rough.rightType).toBe(5);
  const paused=advanceCarFeedback(rough,{...offroad,step:30,paused:true});
  expect(paused.surfaceLift).toBe(rough.surfaceLift);expect(paused.leftAge).toBe(rough.leftAge);
  let returned=advanceCarFeedback(rough,{...base,step:4});
  expect(returned.settleTime>0).toBe(true);
  for(let step=5;step<=30;step++)returned=advanceCarFeedback(returned,{...base,step});
  expect(returned.surfaceLift).toBe(0);expect(returned.lift).toBe(0);
  const hit=advanceCarFeedback(neutral,{...base,step:2,acceptedCount:1});
  const recoil=advanceCarFeedback(hit,{...base,step:3,acceptedCount:1});
  expect(hit.impactTime>0).toBe(true);expect(Math.abs(recoil.kick)>0).toBe(true);expect(recoil.lift>0).toBe(true);
});
