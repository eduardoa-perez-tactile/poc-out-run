import type {PlatformInfo} from '@gameengine/runtime';

/** Input follows the real host/device, never the editor's emulated graphics platform.
 * Tests retain the existing touch fixture; desktop behavior has an explicit view sample. */
export function touchDrivingControls(info:Pick<PlatformInfo,'host'|'target'>&{device:Pick<PlatformInfo['device'],'formFactor'>}):boolean {
  if(info.host==='editor')return false;
  if(info.host==='test')return true;
  return info.target==='ios'||info.target==='android'||info.device.formFactor==='phone'||info.device.formFactor==='tablet';
}
