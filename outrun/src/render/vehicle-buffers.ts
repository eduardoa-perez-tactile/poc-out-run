import type { MeshArrays } from '@gameengine/runtime';
import { FERRARI1 } from '../content/vehicles/ferrari1.manifest.ts';
import { previewFrame, effectFrame, WHEEL_ANCHORS_PX, VISUAL_POOL_CAPACITY } from '../content/vehicles/vehicle-poses.ts';
// Three slots forever: body + left/right shared effects. All streams overwritten.
const positions=new Float32Array(VISUAL_POOL_CAPACITY*12);
const normals=new Float32Array(VISUAL_POOL_CAPACITY*12);
const tangents=new Float32Array(VISUAL_POOL_CAPACITY*16);
const uvs=new Float32Array(VISUAL_POOL_CAPACITY*8);
const colors=new Uint8Array(VISUAL_POOL_CAPACITY*16);
const indices=new Uint16Array(VISUAL_POOL_CAPACITY*6);
const buffers:MeshArrays={positions,normals,tangents,uvs,colors,indices};
export const vehicleBufferStats={visible:0,vertices:12,indices:18};
/** Small rigid-body motion, and two short-lived puffs using the original wheel art.
 * Distances are source pixels; wheel ages are normalized lifetimes, not render time. */
export interface VehicleFeedbackTransform {
  lean:number;lift:number;kick:number;
  leftAge:number;rightAge:number;leftType:number;rightType:number;
}
export function buildVehicleBuffers(pose:number,sample:number,effect:number,scale:number,placeholder=false,wheelEffects?:readonly [number,number],hidden=false,feedback?:Readonly<VehicleFeedbackTransform>):MeshArrays {
  positions.fill(0);normals.fill(0);tangents.fill(0);uvs.fill(0);indices.fill(0);colors.fill(255);
  vehicleBufferStats.visible=0;
  // Keep the fixed pool and its asset pin alive. Alpha0 is the opaque loading
  // placeholder's control channel, so hiding uses degenerate geometry instead.
  if(hidden)return buffers;
  const unit=2*Math.max(.5,Math.min(6,scale))/720;
  const body=previewFrame(placeholder?0:pose,placeholder?0:sample);
  const sharedEffectId=placeholder?null:effectFrame(effect,sample);
  // Source crash/reaction/arrival frames own their silhouettes completely.
  const liveFeedback=!placeholder&&pose<18?feedback:undefined;
  for(let slot=0;slot<VISUAL_POOL_CAPACITY;slot++) {
    const age=liveFeedback?(slot===1?liveFeedback.leftAge:liveFeedback.rightAge):0;
    const type=liveFeedback?(slot===1?liveFeedback.leftType:liveFeedback.rightType):0;
    const puff=slot>0&&liveFeedback!==undefined;
    const puffSample=Math.min(type===1?3:5,Math.floor(Math.max(0,age)*(type===1?4:6)));
    const effectId=puff?(age>=0&&age<1?effectFrame(type,puffSample):null):slot>0&&wheelEffects&&!placeholder?effectFrame(wheelEffects[slot-1]!,sample):sharedEffectId;
    if(slot>0 && effectId===null)continue;
    const frame=slot===0?body:FERRARI1.effects[effectId!-1]!;
    const [w,h]=frame.sourceSizePx;const [ax,ay]=frame.groundAnchorPx;
    const puffAge=puff?Math.max(0,Math.min(1,age)):0;
    const size=puff?(.35+puffAge*1.6)*(1-puffAge):1;
    const spriteUnit=unit*size;
    const anchorX=slot===0?0:(WHEEL_ANCHORS_PX[slot-1]![0]+(puff?(slot===1?-1:1)*puffAge*1.2:0))*unit;
    const anchorY=-.9-(slot===0?0:(WHEEL_ANCHORS_PX[slot-1]![1]+(puff?puffAge*puffAge*6:0))*unit);
    const left=anchorX-ax*spriteUnit,right=left+w*spriteUnit;
    const top=anchorY+ay*spriteUnit,bottom=top-h*spriteUnit;
    const z=slot===0?.15:.14+slot*.001,p=slot*12;
    positions[p]=left;positions[p+1]=bottom;positions[p+2]=z;
    positions[p+3]=right;positions[p+4]=bottom;positions[p+5]=z;
    positions[p+6]=right;positions[p+7]=top;positions[p+8]=z;
    positions[p+9]=left;positions[p+10]=top;positions[p+11]=z;
    if(slot===0&&liveFeedback){
      const lean=Math.max(-.04,Math.min(.04,liveFeedback.lean));
      const c=Math.cos(lean),s=Math.sin(lean);
      const lift=Math.max(-1.5,Math.min(1.5,liveFeedback.lift))*unit;
      const kick=Math.max(-3,Math.min(3,liveFeedback.kick))*unit;
      // Rotate the complete source canvas rigidly about the rear-axle anchor.
      // Wheel puffs remain on the road and do not inherit body roll or lift.
      for(let n=0;n<4;n++){
        const at=p+n*3,x=positions[at]!,y=positions[at+1]!+.9;
        positions[at]=x*c-y*s+kick;positions[at+1]=-.9+x*s+y*c+lift;
      }
    }
    const [x,y,rw,rh]=frame.atlasRectPx;
    const u0=x/FERRARI1.atlas.sizePx[0],u1=(x+rw)/FERRARI1.atlas.sizePx[0];
    const v0=y/FERRARI1.atlas.sizePx[1],v1=(y+rh)/FERRARI1.atlas.sizePx[1],u=slot*8;
    uvs[u]=u0;uvs[u+1]=v1;uvs[u+2]=u1;uvs[u+3]=v1;
    uvs[u+4]=u1;uvs[u+5]=v0;uvs[u+6]=u0;uvs[u+7]=v0;
    const vertex=slot*4,k=slot*6;
    indices[k]=vertex;indices[k+1]=vertex+1;indices[k+2]=vertex+2;
    indices[k+3]=vertex;indices[k+4]=vertex+2;indices[k+5]=vertex+3;
    for(let n=0;n<4;n++){normals[(vertex+n)*3+2]=1;tangents[(vertex+n)*4]=1;tangents[(vertex+n)*4+3]=1;}
    if(placeholder){for(let n=0;n<4;n++){const at=(vertex+n)*4;colors[at]=180;colors[at+1]=8;colors[at+2]=12;colors[at+3]=0;}}
    vehicleBufferStats.visible++;
  }
  return buffers;
}
