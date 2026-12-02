import {worldTest,expect} from '@gameengine/test';
import {math} from '@gameengine/runtime';
import {TRAFFIC_SOURCE} from '../../src/content/vehicles/traffic-source.manifest.ts';
import {PLAYER_COLLIDER,TRAFFIC_COLLIDERS,COLLISION_ROAD_UNITS_PER_SOURCE_PIXEL,collisionTrafficHull} from '../../src/sim/collision-metadata.ts';
import {collisionOverlaps} from '../../src/sim/collision-motion.ts';

const q=math.fround;
worldTest('collision.contact.body authored neutral bodies match rendered source scales without using runtime poses',()=>{
  for(const hull of TRAFFIC_COLLIDERS){
    const model=TRAFFIC_SOURCE.models[hull.model-1]!,frame=model.frames[0]!;
    expect(hull.referenceScale).toBe(model.scale);
    expect(hull.sourceWidthPx).toBe(frame.sourceSizePx[0]);
    expect(hull.sourceSha256).toBe(frame.sha256);
    expect(hull.bodyBandSourcePx[0]>=frame.sourceSizePx[1]*.6).toBe(true);
    expect(hull.bodyBandSourcePx[1]<=frame.sourceSizePx[1]).toBe(true);
    const half=hull.bodyWidthSourcePx/2,center=hull.sourceWidthPx/2;
    expect(center-half>=hull.bodySpanSourcePx[0]).toBe(true);
    expect(center+half<=hull.bodySpanSourcePx[1]).toBe(true);
    expect(hull.bodyWidthSourcePx<=hull.sourceWidthPx).toBe(true);
    expect(hull.halfLength).toBe(75);
    expect(Object.isFrozen(hull)&&Object.isFrozen(hull.bodyBandSourcePx)&&Object.isFrozen(hull.bodySpanSourcePx)).toBe(true);
  }
  // Wide sedan is authored at .9; it must not inherit the obsolete global1.2 scale.
  expect(collisionTrafficHull(1).halfWidth<250).toBe(true);
  expect(PLAYER_COLLIDER).toEqual({halfWidth:234.06068420410156,halfLength:75});
});

worldTest('collision.contact.body transparent and mirror-only margins do not act as solid side walls',()=>{
  const hull=collisionTrafficHull(5);
  const canvasHalf=q(q(q(hull.sourceWidthPx*COLLISION_ROAD_UNITS_PER_SOURCE_PIXEL)*q(hull.referenceScale))/2);
  const x=q(PLAYER_COLLIDER.halfWidth+q((hull.halfWidth+canvasHalf)/2));
  const player={x:0,z:1000},other={x,z:1000};
  expect(collisionOverlaps(player,PLAYER_COLLIDER,other,{halfWidth:canvasHalf,halfLength:75})).toBe(true);
  expect(collisionOverlaps(player,PLAYER_COLLIDER,other,hull)).toBe(false);
  expect(collisionOverlaps(player,PLAYER_COLLIDER,{x:q(PLAYER_COLLIDER.halfWidth+hull.halfWidth-1),z:1000},hull)).toBe(true);
});
