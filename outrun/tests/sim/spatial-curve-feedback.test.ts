import {worldTest,expect} from '@gameengine/test';
import {spatialCurveFeedback} from '../../src/render/spatial-curve-feedback.ts';
import type {CornerRoad} from '../../src/ui/corner-entry-math.ts';

const road=():CornerRoad=>({segmentLength:150,totalCount:500,
  segments:Array.from({length:500},(_,row)=>({curve:row>=100&&row<=300?2:0,mirror:false}))});
const advice={visible:true,direction:1,advice:2,bendRow:100};

worldTest('spatial.curve guidance spans approach apex and exit at safe speed and clears on the straight',()=>{
  const data=road();
  const approach=spatialCurveFeedback(data,60,0,advice)!;
  expect(approach.curve).toBe(true);expect(approach.braking).toBe(true);expect(approach.bendRow).toBe(100);
  const apex=spatialCurveFeedback(data,210,0,{...advice,visible:false,advice:0})!;
  expect(apex.curve).toBe(true);expect(apex.braking).toBe(false);expect(apex.urgent).toBe(false);
  expect(apex.endRow).toBe(300);
  const exit=spatialCurveFeedback(data,299,0,{...advice,visible:false,advice:0})!;
  expect(exit.curve).toBe(true);expect(exit.endRow).toBe(300);
  expect(spatialCurveFeedback(data,301,0,{...advice,visible:false})).toBe(undefined);
});

worldTest('spatial.curve braking stays ahead through the bend and never carries an old warning into an opposite turn',()=>{
  const data=road();
  const early=spatialCurveFeedback(data,140,0,{...advice,visible:false})!;
  const late=spatialCurveFeedback(data,230,0,{...advice,visible:false})!;
  expect(early.braking).toBe(true);expect(early.urgent).toBe(true);expect(early.bendRow).toBe(210);
  expect(late.bendRow).toBe(300);expect(late.bendRow>230).toBe(true);
  const sBend={...data,segments:data.segments.map((row,index)=>index>=220&&index<=300?{...row,curve:-2}:row)};
  expect(spatialCurveFeedback(sBend,210,0,{...advice,visible:false})!.endRow).toBe(219);
  const opposite=spatialCurveFeedback(sBend,230,0,{...advice,visible:false})!;
  expect(opposite.curve).toBe(true);expect(opposite.braking).toBe(false);
  const mirrored={...data,segments:data.segments.map(row=>({...row,mirror:true}))};
  expect(spatialCurveFeedback(mirrored,210,1,{...advice,visible:false})!.braking).toBe(false);
  expect(spatialCurveFeedback(mirrored,210,1,{...advice,visible:false,direction:-1})!.braking).toBe(true);
  expect(spatialCurveFeedback(data,500,0,advice)).toBe(undefined);
  expect(spatialCurveFeedback(data,210,2,advice)).toBe(undefined);
});
