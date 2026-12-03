import {gameengine} from '@gameengine/runtime';

/** Presentation-only comfort preference; never part of recorded race input. */
export interface CameraMotionSettings {reducedMotion:boolean;}
export interface CameraSettingsStorage {get(key:string,fallback:unknown):unknown;set(key:string,value:unknown):void;}
export const CAMERA_SETTINGS_KEY='outrun.camera-motion.v1';
const defaults:Readonly<CameraMotionSettings>={reducedMotion:false};
function read(value:unknown):CameraMotionSettings|null {
  if(typeof value==='string'){try{value=JSON.parse(value);}catch{return null;}}
  if(typeof value!=='object'||value===null||Array.isArray(value))return null;
  const row=value as Record<string,unknown>;
  return row.version===1&&typeof row.reducedMotion==='boolean'?{reducedMotion:row.reducedMotion}:null;
}
export class CameraMotionSettingsStore {
  private settings:CameraMotionSettings={...defaults};
  private unavailable=false;
  constructor(private storage:CameraSettingsStorage){
    try{this.settings=read(storage.get(CAMERA_SETTINGS_KEY,null))??{...defaults};}catch{this.unavailable=true;/* Denied storage keeps the session usable. */}
  }
  current():CameraMotionSettings{return {...this.settings};}
  save(value:CameraMotionSettings):boolean {
    if(typeof value?.reducedMotion!=='boolean')return false;
    if(value.reducedMotion===this.settings.reducedMotion)return !this.unavailable;
    this.settings={reducedMotion:value.reducedMotion};
    try{this.storage.set(CAMERA_SETTINGS_KEY,{version:1,...this.settings});this.unavailable=false;return true;}catch{this.unavailable=true;return false;}
  }
}
let store:CameraMotionSettingsStore|null=null;
const currentStore=()=>store??=new CameraMotionSettingsStore({
  get:(key,fallback)=>gameengine.kv.get(key,fallback),set:(key,value)=>{gameengine.kv.set(key,value);},
});
const listeners=new Set<(settings:Readonly<CameraMotionSettings>)=>void>();
export function getCameraMotionSettings():Readonly<CameraMotionSettings>{return currentStore().current();}
export function subscribeCameraMotionSettings(listener:(settings:Readonly<CameraMotionSettings>)=>void):()=>void {
  listeners.add(listener);listener(getCameraMotionSettings());return()=>{listeners.delete(listener);};
}
export function setCameraMotionSettings(value:CameraMotionSettings):void {
  if(typeof value?.reducedMotion!=='boolean'||value.reducedMotion===getCameraMotionSettings().reducedMotion)return;
  currentStore().save(value);
  // Write denial affects durability only; camera and button still update now.
  for(const listener of listeners)listener(getCameraMotionSettings());
}
