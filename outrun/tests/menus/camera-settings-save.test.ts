import {worldTest,expect} from '@gameengine/test';
import {CameraMotionSettingsStore,CAMERA_SETTINGS_KEY} from '../../src/content/camera-settings.ts';

worldTest('camera.settings round-trips comfort choice without duplicate writes or shared mutations',()=>{
  let saved:unknown=null,writes=0;
  const storage={get:()=>saved,set:(key:string,value:unknown)=>{expect(key).toBe(CAMERA_SETTINGS_KEY);saved=value;writes++;}};
  const first=new CameraMotionSettingsStore(storage);
  expect(first.current()).toEqual({reducedMotion:false});
  first.save({reducedMotion:true});first.save({reducedMotion:true});expect(writes).toBe(1);
  const reopened=new CameraMotionSettingsStore(storage),snapshot=reopened.current();
  expect(snapshot.reducedMotion).toBe(true);snapshot.reducedMotion=false;
  expect(reopened.current().reducedMotion).toBe(true);
  reopened.save({reducedMotion:false});
  expect(new CameraMotionSettingsStore(storage).current().reducedMotion).toBe(false);
});

worldTest('camera.settings corrupt or denied storage keeps a usable session choice',()=>{
  for(const saved of [null,'{',[],{version:2,reducedMotion:true},{version:1,reducedMotion:'yes'}]){
    expect(new CameraMotionSettingsStore({get:()=>saved,set:()=>{}}).current()).toEqual({reducedMotion:false});
  }
  const store=new CameraMotionSettingsStore({get(){throw Error('denied');},set(){throw Error('denied');}});
  expect(store.save({reducedMotion:true})).toBe(false);expect(store.current().reducedMotion).toBe(true);
});
