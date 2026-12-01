import {math} from '@gameengine/runtime';
import {PLAYER_COLLIDER,collisionTrafficHull} from './collision-metadata.ts';
import type {CollisionContact} from './collision-contacts.ts';

const q=math.fround;
/** Severity uses the accepted old-life contact, never a recycled car or sprite pose.
 * Side clips through the outer40% of the combined hull remain controllable. */
export function isMinorCollision(contact:CollisionContact,playerSpeed:number,trafficSpeed=0):boolean {
  if(playerSpeed<=30)return true;
  if(contact.kind!=='traffic')return false;
  if(q(playerSpeed-trafficSpeed)<=35)return true;
  const width=q(PLAYER_COLLIDER.halfWidth+collisionTrafficHull(contact.slot+1).halfWidth);
  return Math.abs(q(contact.witness.a.x-contact.witness.b.x))>=q(width*q(.6));
}
/** Retain control and momentum. Legacy proof callers retain the capped15-unit
 * loss; race bumps scale that loss by actual contact severity. */
export function minorBumpSpeed(speed:number,strength=1):number {
  const loss=q(Math.min(q(speed*q(.15)),15)*q(Math.max(0,Math.min(1,strength))));
  return q(Math.max(0,q(speed-loss)));
}

/** Closing speed, rather than motorway cruising speed, sets the shove. */
export function collisionBumpStrength(playerSpeed:number,trafficSpeed=0):number {
  return q(Math.max(.35,Math.min(.9,q(.35+q(Math.max(0,q(playerSpeed-trafficSpeed))/350)))));
}

/** Heavy traffic impacts shed35–45% of incoming momentum, without locking controls. */
export function heavyImpactStrength(playerSpeed:number,trafficSpeed=0):number {
  return q(Math.max(.85,Math.min(1,q(.8+q(Math.max(0,q(playerSpeed-trafficSpeed))/500)))));
}
export function heavyImpactSpeed(speed:number,strength=1,incomingSpeed=speed):number {
  const severity=q(Math.max(0,Math.min(1,q(q(strength-.85)/.15))));
  return q(Math.max(0,Math.min(speed,q(incomingSpeed*q(.65-q(.1*severity))))));
}
