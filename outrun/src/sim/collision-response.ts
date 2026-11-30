import {math} from '@gameengine/runtime';
import {PLAYER_COLLIDER,collisionTrafficHull} from './collision-metadata.ts';
import type {CollisionContact} from './collision-contacts.ts';

const q=math.fround;
/** Severity uses the accepted old-life contact, never a recycled car or sprite pose. */
export function isMinorCollision(contact:CollisionContact,playerSpeed:number,trafficSpeed=0):boolean {
  if(playerSpeed<=30)return true;
  if(contact.kind!=='traffic')return false;
  if(Math.abs(q(playerSpeed-trafficSpeed))<=35)return true;
  const width=q(PLAYER_COLLIDER.halfWidth+collisionTrafficHull(contact.slot+1).halfWidth);
  return Math.abs(q(contact.witness.a.x-contact.witness.b.x))>=q(width*q(.8));
}
/** Retain control and momentum: lose 15%, with at most 15 legacy speed units lost. */
export function minorBumpSpeed(speed:number):number {
  return q(Math.max(0,q(speed-Math.min(q(speed*q(.15)),15))));
}
