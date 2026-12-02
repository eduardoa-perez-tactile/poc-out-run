import type {ReadonlySourceBiomeData} from '../schema.gen.ts';
import {CAMERA_D,HORIZON_Y,ROAD_HALF_WIDTH,VISIBLE_SEGMENTS} from './road-projection.ts';
import {sourceProjectionBuffers as b,sourceProjectionStats} from './source-projection.ts';

const patch={left:0,right:0,bottom:0,farLeft:0,farRight:0,top:0,nearV:1,farV:0,fraction:0,height:0};
/** A source canvas laid along the road, not a camera-facing roadside billboard.
 * Both edges share the road's actual elevation/curve and get their own depth scale.
 * Consume the returned scratch immediately after buildSourceRoad. */
export function projectGroundPatch(data:ReadonlySourceBiomeData,segment:number,side:boolean,offsetX:number,
  offsetY:number,pivotX:number,widthPx:number,heightPx:number,objectScale:number,aspect:number){
  const camera=sourceProjectionStats.cameraOriginZ,base=Math.floor(camera/data.segmentLength),n=segment-base;
  const nearScale=b.scale[n]!;
  if(!(nearScale>0))return null;
  const unit=(.3/170*ROAD_HALF_WIDTH)*objectScale;
  const width=widthPx*unit*3.2,length=heightPx*unit*3.43;
  const nearZ=segment*data.segmentLength;
  const farZ=Math.min(nearZ+length,(base+VISIBLE_SEGMENTS)*data.segmentLength);
  const farRow=Math.min(base+VISIBLE_SEGMENTS-1,Math.floor(farZ/data.segmentLength));
  const f=(farZ-farRow*data.segmentLength)/data.segmentLength,farN=farRow-base;
  const s0=b.scale[farN]!,s1=b.farScale[farN]!;
  if(!(s0>0&&s1>0&&farZ>nearZ))return null;
  const farScale=CAMERA_D/(farZ-camera);
  const center0=side?b.right[n]!:b.left[n]!;
  const center1=((side?b.right[farN]!:b.left[farN]!)/s0*(1-f)
    +(side?b.farRight[farN]!:b.farLeft[farN]!)/s1*f)*farScale;
  const lateral=offsetX*ROAD_HALF_WIDTH*aspect;
  const left=center0+(lateral-pivotX*width*aspect)*nearScale;
  const right=left+width*aspect*nearScale;
  const farLeft=center1+(lateral-pivotX*width*aspect)*farScale;
  const farRight=farLeft+width*aspect*farScale;
  const bottom=b.ground[n]!-offsetY*nearScale*1000;
  const top=HORIZON_Y+((b.ground[farN]!-HORIZON_Y)/s0*(1-f)
    +(b.farGround[farN]!-HORIZON_Y)/s1*f-offsetY*1000)*farScale;
  // The same near crest that clips roadside sprites clips the ground footprint.
  // A footprint facing away behind a crest must not be flipped into an upright face.
  const clip=b.clip[n]!;
  if(top<=clip||top<=bottom)return null;
  const t=bottom<clip?(clip-bottom)/(top-bottom):0;
  const coverage=(farZ-nearZ)/length;
  patch.left=left+(farLeft-left)*t;patch.right=right+(farRight-right)*t;
  patch.bottom=Math.max(bottom,clip);patch.farLeft=farLeft;patch.farRight=farRight;patch.top=top;
  patch.nearV=1-coverage*t;patch.farV=1-coverage;patch.fraction=1-t;patch.height=top-bottom;
  return patch;
}
