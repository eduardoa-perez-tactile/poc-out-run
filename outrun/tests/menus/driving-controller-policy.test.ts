import {worldTest,expect} from '@gameengine/test';
import {touchDrivingControls} from '../../src/ui/driving-controller-policy.ts';

worldTest('controls.policy desktop editor and web use keyboard while mobile builds retain touch',()=>{
  expect(touchDrivingControls({host:'editor',target:null,device:{formFactor:'desktop'}})).toBe(false);
  expect(touchDrivingControls({host:'editor',target:'ios',device:{formFactor:'phone'}})).toBe(false);
  expect(touchDrivingControls({host:'player',target:'macos',device:{formFactor:'desktop'}})).toBe(false);
  expect(touchDrivingControls({host:'player',target:'web',device:{formFactor:'desktop'}})).toBe(false);
  expect(touchDrivingControls({host:'player',target:'web',device:{formFactor:'phone'}})).toBe(true);
  expect(touchDrivingControls({host:'player',target:'ios',device:{formFactor:'phone'}})).toBe(true);
  expect(touchDrivingControls({host:'player',target:'android',device:{formFactor:'tablet'}})).toBe(true);
});
