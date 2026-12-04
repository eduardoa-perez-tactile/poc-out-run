import {math} from '@gameengine/runtime';
import type {PreRaceSelectionValue} from '../schema.gen.ts';

export interface VehicleHandlingProfile {
  readonly id:'balanced'|'agile'|'powerful';readonly label:string;
  readonly acceleration:number;readonly steeringStep:number;readonly steeringReturn:number;
  readonly slideLoadTicks:number;readonly slideRecovery:number;
}
// Deliberate gameplay archetypes for the original cosmetic car slots, not
// claimed real-world specifications. All retain the source 100/200 gear caps.
export const BALANCED_HANDLING:VehicleHandlingProfile=Object.freeze({id:'balanced',label:'BALANCED',
  acceleration:math.fround(100/6.5),steeringStep:.3,steeringReturn:.1,slideLoadTicks:18,slideRecovery:1});
export const AGILE_HANDLING:VehicleHandlingProfile=Object.freeze({id:'agile',label:'AGILE',
  acceleration:math.fround(100/7.1),steeringStep:.42,steeringReturn:.14,slideLoadTicks:22,slideRecovery:1.3});
export const POWERFUL_HANDLING:VehicleHandlingProfile=Object.freeze({id:'powerful',label:'POWERFUL',
  acceleration:math.fround(100/5.8),steeringStep:.22,steeringReturn:.075,slideLoadTicks:15,slideRecovery:.8});
const CAR_HANDLING:readonly VehicleHandlingProfile[]=[BALANCED_HANDLING,AGILE_HANDLING,POWERFUL_HANDLING,
  BALANCED_HANDLING,AGILE_HANDLING,POWERFUL_HANDLING,BALANCED_HANDLING,AGILE_HANDLING,POWERFUL_HANDLING,
  BALANCED_HANDLING,AGILE_HANDLING,POWERFUL_HANDLING,BALANCED_HANDLING,POWERFUL_HANDLING];
export function getVehicleHandlingProfile(car:number):VehicleHandlingProfile {
  return CAR_HANDLING[car]??BALANCED_HANDLING;
}
/** launch freezes the recorded car choice until Home leaves the race scene.
 * Proof/direct race scenes have no launched selection and keep source handling. */
export function selectedVehicleHandling(selection:Pick<PreRaceSelectionValue,'launch'|'car'>):VehicleHandlingProfile {
  return selection.launch?getVehicleHandlingProfile(selection.car):BALANCED_HANDLING;
}
