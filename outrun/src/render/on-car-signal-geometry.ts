/** Source-pixel attachments measured from Ferrari1 c001–c120. All fourteen
 * original colour atlases share these canvases, UVs and ground anchors. */
export interface OnCarSignalVisual {
  enabled:boolean;indicator:number;indicatorLit:boolean;brake:number;
  advisory:number;advisoryLit:boolean;boost:number;flameFrame:number;ready?:boolean;
}
export const ON_CAR_SIGNAL_QUADS=12;
// Each row: left/right amber x spans, left/right original lit-brake x spans,
// left/right exhaust centres. Rows are flat/up/down × straight/entryL/heldL/entryR/heldR.
const ATTACHMENTS=[
  [12,19,75,82,12,24,70,82,28,66],
  [13,20,76,83,13,25,71,83,29,66],
  [14,22,77,85,14,27,73,85,30,67],
  [12,19,75,82,12,24,70,82,28,66],
  [10,18,73,81,10,22,68,81,27,65],
  [12,19,75,82,12,24,70,82,28,66],
  [13,20,76,83,13,25,71,83,29,66],
  [14,21,77,85,14,26,73,85,30,67],
  [12,19,75,82,12,24,70,82,28,66],
  [10,18,74,81,10,22,69,81,27,65],
  [13,20,76,83,13,25,71,83,29,67],
  [13,20,76,83,13,25,71,83,29,66],
  [14,21,77,85,14,26,73,85,30,67],
  [12,19,75,82,12,24,70,82,28,66],
  [10,18,74,81,10,22,69,81,27,65],
] as const;
export type SourceSignalQuad=(left:number,top:number,right:number,bottom:number,z:number,rgb:readonly number[])=>void;
const AMBER=[255,200,0],AMBER_CORE=[255,239,132],BRAKE_CORE=[255,181,173],
  BLACK=[0,0,0],READY=[190,245,255],URGENT=[255,64,0],FLAME=[255,115,0],FLAME_CORE=[255,239,132];
/** Only attachments to real rear driving frames are supported. Crash/arrival
 * poses own their full silhouette and must not carry a fixed rear light bar. */
export function emitOnCarSignals(sourceFrame:number,visual:Readonly<OnCarSignalVisual>,quad:SourceSignalQuad):number {
  if(!visual.enabled||!Number.isInteger(sourceFrame)||sourceFrame<1||sourceFrame>120)return 0;
  const local=(sourceFrame-1)%60,elevation=Math.floor(local/20),phase=Math.floor(local%20/4);
  const p=ATTACHMENTS[elevation*5+phase]!,y=[22,28,16][elevation]!;
  let count=0;
  const emit:SourceSignalQuad=(...args)=>{quad(...args);count++;};
  // These fill the very same red pixels used by original c061–c120. The
  // advisory below never illuminates these cores on the player's behalf.
  const brake=Math.max(0,Math.min(1,visual.brake));
  if(brake>0){
    const shade=[Math.round(200+55*brake),0,0];
    for(const start of [4,6]){
      emit(p[start]!,y+2,p[start+1]!,y+4,.152,shade);
      if(brake>=.65){const x=Math.floor((p[start]!+p[start+1]!)/2);emit(x-2,y+2,x+2,y+3,.153,BRAKE_CORE);}
    }
  }
  if(visual.indicatorLit&&(visual.indicator===-1||visual.indicator===1)){
    const start=visual.indicator<0?0:2;
    emit(p[start]!,y,p[start+1]!,y+2,.154,AMBER);
    emit(p[start]!+1,y,p[start+1]!-1,y+1,.155,AMBER_CORE);
  }
  const ready=visual.ready===true&&visual.advisory===0&&brake===0&&!(visual.boost>0);
  if(ready||(visual.advisoryLit&&(visual.advisory===1||visual.advisory===2))){
    // Distinct small rear-centre guidance accent on the painted gap above the
    // plate, below the original horse emblem. Not a fake brake lamp or label.
    const center=Math.round((p[5]+p[6])/2),color=ready?READY:visual.advisory===2?URGENT:AMBER;
    emit(center-5,y+6,center+5,y+7,.152,BLACK);
    emit(center-4,y+6,center-1,y+7,.153,color);
    emit(center+1,y+6,center+4,y+7,.153,color);
  }
  const boost=Math.max(0,Math.min(1,visual.boost));
  if(boost>0&&brake===0){
    const outletY=[34,39,28][elevation]!,frame=Math.max(0,Math.min(2,Math.floor(visual.flameFrame)));
    const length=Math.max(2,Math.min(3+frame+Math.round(boost*2),42-outletY));
    // Tiny stepped source-palette exhaust clusters, attached to the original
    // low chrome outlets rather than the tyres. No new raster art or puff slots.
    for(const x of [p[8],p[9]]){
      emit(x-2,outletY,x+2,outletY+length-1,.151,FLAME);
      emit(x-1,outletY+length-1,x+1,outletY+length+1,.151,FLAME);
      emit(x-1,outletY,x+1,outletY+Math.max(2,length-2),.152,FLAME_CORE);
    }
  }
  return count;
}
