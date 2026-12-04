import type { MeshArrays } from '@gameengine/runtime';
import {applySpeedProjection,type SpeedFeedbackVisual} from './speed-feedback-math.ts';
import { FERRARI1 } from '../content/vehicles/ferrari1.manifest.ts';
import { previewFrame, effectFrame, WHEEL_ANCHORS_PX, SMOKE_FOOT_PX, VISUAL_POOL_CAPACITY } from '../content/vehicles/vehicle-poses.ts';
import {BUMP_FEEDBACK_SECONDS} from './car-feedback-math.ts';
import {emitOnCarSignals,ON_CAR_SIGNAL_QUADS,type OnCarSignalVisual} from './on-car-signal-geometry.ts';
// Original body/two-wheel slots remain fixed. Small flat-color clusters share
// this material/mesh, with unused geometry overwritten to degenerates each frame.
export const VEHICLE_IMPACT_QUADS=12,VEHICLE_WARNING_QUADS=8,VEHICLE_SPEED_QUADS=16;
export const VEHICLE_QUAD_CAPACITY=VISUAL_POOL_CAPACITY+VEHICLE_IMPACT_QUADS+VEHICLE_WARNING_QUADS+ON_CAR_SIGNAL_QUADS+VEHICLE_SPEED_QUADS;
const positions=new Float32Array(VEHICLE_QUAD_CAPACITY*12);
const normals=new Float32Array(VEHICLE_QUAD_CAPACITY*12);
const tangents=new Float32Array(VEHICLE_QUAD_CAPACITY*16);
const uvs=new Float32Array(VEHICLE_QUAD_CAPACITY*8);
const colors=new Uint8Array(VEHICLE_QUAD_CAPACITY*16);
const indices=new Uint16Array(VEHICLE_QUAD_CAPACITY*6);
const buffers:MeshArrays={positions,normals,tangents,uvs,colors,indices};
export const vehicleBufferStats={visible:0,impact:0,warning:0,signals:0,vertices:VEHICLE_QUAD_CAPACITY*4,indices:VEHICLE_QUAD_CAPACITY*6};
/** Small rigid-body motion, and two short-lived puffs using the original wheel art.
 * Distances are source pixels; wheel ages are normalized lifetimes, not render time. */
export interface VehicleFeedbackTransform {
  lean:number;lift:number;kick:number;
  leftAge:number;rightAge:number;leftType:number;rightType:number;
  impactTime?:number;impactDir?:number;impactAxis?:number;
}
export interface VehicleWarningRectangle {active:boolean;level:number;left:number;right:number;bottom:number;top:number;}
const WHITE=[255,255,255],YELLOW=[255,200,0],ORANGE=[255,64,0],AMBER=[255,145,0],RED=[255,18,8],SPEED_CYAN=[190,245,255];
function flatQuad(slot:number,left:number,bottom:number,right:number,top:number,z:number,rgb:readonly number[]):void {
  const p=slot*12,v=slot*4,k=slot*6;
  positions[p]=left;positions[p+1]=bottom;positions[p+2]=z;
  positions[p+3]=right;positions[p+4]=bottom;positions[p+5]=z;
  positions[p+6]=right;positions[p+7]=top;positions[p+8]=z;
  positions[p+9]=left;positions[p+10]=top;positions[p+11]=z;
  indices[k]=v;indices[k+1]=v+1;indices[k+2]=v+2;indices[k+3]=v;indices[k+4]=v+2;indices[k+5]=v+3;
  for(let n=0;n<4;n++){
    normals[(v+n)*3+2]=1;tangents[(v+n)*4]=1;tangents[(v+n)*4+3]=1;
    const c=(v+n)*4;colors[c]=rgb[0]!;colors[c+1]=rgb[1]!;colors[c+2]=rgb[2]!;
    // PlayerCarPixels uses alpha0 as its existing solid vertex-color channel.
    colors[c+3]=0;
  }
  vehicleBufferStats.visible++;
}
function impactClusters(feedback:Readonly<VehicleFeedbackTransform>,unit:number):void {
  const time=feedback.impactTime??0,dir=feedback.impactDir??0;
  if(!(time>0&&time<=BUMP_FEEDBACK_SECONDS)||Math.abs(dir)<.2)return;
  const phase=Math.max(0,Math.min(1,1-time/BUMP_FEEDBACK_SECONDS)),strength=Math.min(1,Math.abs(dir)),side=dir<0?1:-1;
  const longitudinal=feedback.impactAxis===1;
  const x=(longitudinal?0:side*43+feedback.kick)*unit,y=-.9+(longitudinal?(dir<0?34:6):10)*unit;
  let slot=VISUAL_POOL_CAPACITY;
  const pixel=(dx:number,dy:number,w:number,h:number,rgb:readonly number[])=>{
    const l=x+Math.round(dx)*unit,b=y+Math.round(dy)*unit;
    flatQuad(slot++,l,b,l+w*unit,b+h*unit,.17,rgb);vehicleBufferStats.impact++;
  };
  // A tiny stepped contact cross, strongest on birth and gone within 70ms.
  if(phase<.32){
    pixel(-2,-.5,5,1,YELLOW);pixel(0,-2,1,4,YELLOW);
    pixel(-.5,-.5,2,2,WHITE);pixel(side*3,-2,1,1,ORANGE);
  }
  // Six crisp fragments only on firm impacts; no random source, glow or cloud.
  if(strength>=.7&&phase<.9){
    for(let i=0;i<6;i++){
      const direction=longitudinal?(i%2===0?-1:1):side;
      const dx=direction*(2+i*.5+phase*(9+i*2));
      const dy=(i%3)*2+phase*(8+i*2)-phase*phase*18;
      pixel(dx,dy,i%2===0?2:1,1,phase<.4&&i%2===0?YELLOW:ORANGE);
    }
  }
}
function warningCorners(warning:Readonly<VehicleWarningRectangle>):void {
  if(!warning.active||(warning.level!==1&&warning.level!==2)||
    ![warning.left,warning.right,warning.bottom,warning.top].every(Number.isFinite)||
    warning.right<=warning.left||warning.top<=warning.bottom)return;
  const px=2/720,pad=3*px,thick=2*px;
  const l=warning.left-pad,r=warning.right+pad,b=warning.bottom-pad,t=warning.top+pad;
  const arm=Math.max(4*px,Math.min(12*px,(r-l)*.24,(t-b)*.24));
  const color=warning.level===2?RED:AMBER;
  // The target may approach behind the player sprite. This overlay shares the
  // player's draw pass, so suppress any stroke that its actual posed canvas
  // would occlude rather than drawing a warning through the player's car.
  let playerLeft=Infinity,playerRight=-Infinity,playerBottom=Infinity,playerTop=-Infinity;
  for(let n=0;n<4;n++){
    playerLeft=Math.min(playerLeft,positions[n*3]!);playerRight=Math.max(playerRight,positions[n*3]!);
    playerBottom=Math.min(playerBottom,positions[n*3+1]!);playerTop=Math.max(playerTop,positions[n*3+1]!);
  }
  let slot=VISUAL_POOL_CAPACITY+VEHICLE_IMPACT_QUADS;
  const stroke=(x0:number,y0:number,x1:number,y1:number)=>{
    if(x1>playerLeft&&x0<playerRight&&y1>playerBottom&&y0<playerTop)return;
    flatQuad(slot++,x0,y0,x1,y1,.18,color);vehicleBufferStats.warning++;
  };
  // Two quiet L-shaped rear corners leave the NPC silhouette unobstructed.
  // Keep the existing eight-slot reserve, with its unused half degenerate.
  stroke(l,b,l+arm,b+thick);stroke(l,b,l+thick,b+arm);
  stroke(r-arm,b,r,b+thick);stroke(r-thick,b,r,b+arm);
}
export function buildVehicleBuffers(pose:number,sample:number,effect:number,scale:number,placeholder=false,wheelEffects?:readonly [number,number],hidden=false,feedback?:Readonly<VehicleFeedbackTransform>,warning?:Readonly<VehicleWarningRectangle>,speed?:Readonly<SpeedFeedbackVisual>,signals?:Readonly<OnCarSignalVisual>):MeshArrays {
  positions.fill(0);normals.fill(0);tangents.fill(0);uvs.fill(0);indices.fill(0);colors.fill(255);
  vehicleBufferStats.visible=vehicleBufferStats.impact=vehicleBufferStats.warning=vehicleBufferStats.signals=0;
  // Keep the fixed pool and its asset pin alive. Alpha0 is the opaque loading
  // placeholder's control channel, so hiding uses degenerate geometry instead.
  if(hidden)return buffers;
  const unit=2*Math.max(.5,Math.min(6,scale))/720;
  const body=previewFrame(placeholder?0:pose,placeholder?0:sample);
  const sharedEffectId=placeholder?null:effectFrame(effect,sample);
  // Source crash/reaction/arrival frames own their silhouettes completely.
  const liveFeedback=!placeholder&&pose<18?feedback:undefined;
  const lean=liveFeedback?Math.max(-.04,Math.min(.04,liveFeedback.lean)):0;
  const c=Math.cos(lean),s=Math.sin(lean);
  const lift=liveFeedback?Math.max(-1.5,Math.min(3.5,liveFeedback.lift))*unit:0;
  const kick=liveFeedback?Math.max(-6,Math.min(6,liveFeedback.kick))*unit:0;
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
    const spriteUnit=unit*size,smoke=puff&&type===1;
    const anchorX=slot===0?0:(WHEEL_ANCHORS_PX[slot-1]![0]+(puff&&!smoke?(slot===1?-1:1)*puffAge*.75:0))*unit;
    // Dust/snow keep their existing canvas attachment. Source smoke instead
    // pins its visible alpha foot, cancelling padding and growth around that foot.
    const anchorY=-.9-(slot===0?0:WHEEL_ANCHORS_PX[slot-1]![1]*unit);
    let left=anchorX-ax*spriteUnit,top=anchorY+ay*spriteUnit;
    if(smoke){
      const foot=SMOKE_FOOT_PX[effectId!-1]!;
      // Flat body tyre edge is source y43 relative to ground anchor y44.
      // Follow drawn wheel lateral motion/compression, never lift smoke off road.
      const wheelX=WHEEL_ANCHORS_PX[slot-1]![0]*unit,groundY=-.9+unit;
      const contactX=wheelX*c-unit*s+kick;
      const contactY=Math.min(groundY,-.9+wheelX*s+unit*c+lift);
      left=contactX-foot[0]*spriteUnit;top=contactY+foot[1]*spriteUnit;
    }
    const right=left+w*spriteUnit,bottom=top-h*spriteUnit;
    const z=slot===0?.15:.14+slot*.001,p=slot*12;
    // Camera-facing XY source canvases retain their original aspect, including
    // baked underbody shadows. No ground-plane rotation is applied to wheel art.
    positions[p]=left;positions[p+1]=bottom;positions[p+2]=z;
    positions[p+3]=right;positions[p+4]=bottom;positions[p+5]=z;
    positions[p+6]=right;positions[p+7]=top;positions[p+8]=z;
    positions[p+9]=left;positions[p+10]=top;positions[p+11]=z;
    if(slot===0&&liveFeedback){
      // Rotate the complete source canvas rigidly about the rear-axle anchor.
      // Smoke attachment follows wheel lateral motion and downward compression;
      // its upright plume never inherits the chassis rotation or upward lift.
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
  if(signals&&!placeholder&&pose>=0&&pose<18){
    let slot=VISUAL_POOL_CAPACITY+VEHICLE_IMPACT_QUADS+VEHICLE_WARNING_QUADS;
    emitOnCarSignals(body.sourceFrame,signals,(left,top,right,bottom,z,rgb)=>{
      const p=slot*12;
      flatQuad(slot++,(left-body.groundAnchorPx[0])*unit,-.9+(body.groundAnchorPx[1]-bottom)*unit,
        (right-body.groundAnchorPx[0])*unit,-.9+(body.groundAnchorPx[1]-top)*unit,z,rgb);
      for(let n=0;n<4;n++){
        const at=p+n*3,x=positions[at]!,y=positions[at+1]!+.9;
        positions[at]=x*c-y*s+kick;positions[at+1]=-.9+x*s+y*c+lift;
      }
      vehicleBufferStats.signals++;
    });
  }
  if(liveFeedback)impactClusters(liveFeedback,unit);
  if(warning&&!placeholder&&pose<18)warningCorners(warning);
  if(speed?.enabled){
    applySpeedProjection(buffers,speed.zoom,speed);
    speedStreaks(speed);
  }
  return buffers;
}

/** Restrained source-palette pixel dashes live only in the outer18% of the view.
 * They share the existing solid-colour channel and never cross road/traffic. */
function speedStreaks(speed:Readonly<SpeedFeedbackVisual>):void {
  if(speed.streaks<.04)return;
  let slot=VISUAL_POOL_CAPACITY+VEHICLE_IMPACT_QUADS+VEHICLE_WARNING_QUADS+ON_CAR_SIGNAL_QUADS;
  const px=2/720;
  for(let side=-1;side<=1;side+=2)for(let i=0;i<8;i++){
    const phase=(speed.clock+i*.137)%1;
    const y=.32-phase*.92;
    const outer=speed.aspect*(.88+((i*3)%5)*.021);
    const len=(.025+.055*phase)*speed.streaks;
    const x=side*outer;
    const left=side<0?x-len:x,right=side<0?x:x+len;
    flatQuad(slot++,left,y,right,y+px*(i%3===0?2:1),.18,i%3===0?YELLOW:SPEED_CYAN);
  }
}
