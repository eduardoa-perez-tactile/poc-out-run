import {math} from '@gameengine/runtime';
import type {ReadonlySourceBiomeData} from '../schema.gen.ts';

const f=math.fround;
export const COLLISION_SOURCE_COMMIT='6882721c99bc79365f815f68d389bf5078129e68';
/** Authored road-space conversion; source projection scale and viewport cancel. */
export const COLLISION_ROAD_UNITS_PER_SOURCE_PIXEL=math.fround(9.035294117647059);
// Historical source-wide reference; active traffic hulls below use each authored model scale.
export const COLLISION_TRAFFIC_REFERENCE_SCALE=math.fround(1.2);
export const COLLISION_ROAD_WIDTH=1600;
export const COLLISION_SEGMENT_LENGTH=150;
export interface CollisionHull {readonly halfWidth:number;readonly halfLength:number}
export interface CollisionTrafficHull extends CollisionHull {
  readonly model:number;readonly sourceWidthPx:number;readonly sourcePath:string;readonly sourceSha256:string;
  readonly bodyWidthSourcePx:number;readonly referenceScale:number;
  /** Neutral lower-body alpha bounds: Y and X half-open pixel intervals. */
  readonly bodyBandSourcePx:readonly[number,number];readonly bodySpanSourcePx:readonly[number,number];
}
export interface CollisionRoadsideHull {
  readonly mapId:number;readonly placementId:number;readonly slot:number;readonly objectId:number;
  readonly centerX:number;readonly halfWidth:number;readonly minZ:number;readonly maxZ:number;
}
export type CollisionPlacement=ReadonlySourceBiomeData['placements'][number];
// The existing 77px player reference matches the solid neutral rear body at
// x8..84, y20..25 of the 94x44 source canvas; mirrors/effects stay outside it.
export const PLAYER_COLLIDER:CollisionHull=Object.freeze({halfWidth:math.fround(234.06068588082016),halfLength:75});
export const COLLISION_AUTHORING_REFERENCE=Object.freeze({width:1280,playerDepth:702,fovDegrees:120,playerWidthSourcePx:77,playerCollisionScale:3.2,centerBiasRoad:0});

/** Static authoring from pinned neutral c1 sprites and their original SCALE.
 * Measure the opaque lower-body band floor(.65H)..floor(.9H), excluding roof
 * mirrors and the bottom shadow fringe. Inscribe a centered symmetric body in
 * that measured span, so asymmetric transparent margins never become a wall.
 * These fixed records never read art, pose, viewport or GPU state at runtime. */
function authoredTrafficHull(model:number,sourceWidthPx:number,referenceScale:number,
  bodyBandSourcePx:readonly[number,number],bodySpanSourcePx:readonly[number,number],sourceSha256:string):CollisionTrafficHull {
  const bodyWidthSourcePx=2*Math.min(sourceWidthPx/2-bodySpanSourcePx[0],bodySpanSourcePx[1]-sourceWidthPx/2);
  return Object.freeze({model,halfWidth:f(f(f(bodyWidthSourcePx*COLLISION_ROAD_UNITS_PER_SOURCE_PIXEL)*f(referenceScale))/2),
    halfLength:75,sourceWidthPx,sourcePath:`Resources/Vehicles/TrafficCars/Car${model}/c1.png`,sourceSha256,
    bodyWidthSourcePx,referenceScale,bodyBandSourcePx:Object.freeze(bodyBandSourcePx),bodySpanSourcePx:Object.freeze(bodySpanSourcePx)});
}
export const TRAFFIC_COLLIDERS:readonly CollisionTrafficHull[]=Object.freeze([
  authoredTrafficHull(1,58,0.9,[27,38],[0,58],'ce9405bf8dd7629b68d90f7d72e780d8673052b0cb7c287f2fb15216bf4159cf'),
  authoredTrafficHull(2,40,1.3,[22,31],[0,39],'c4dfcd4791b1ba8a14324ee18f97ae9a770f18f583c4b5ee5c79db0b4a29649b'),
  authoredTrafficHull(3,40,1.3,[20,27],[0,40],'0dc463067af81586e7508e9d198fd915912b042f8b34e876512ecb81b88efe3b'),
  authoredTrafficHull(4,44,1.3,[20,28],[1,44],'7acda79e7f2cf75be3713e7bd95054c024a93c813dcf4c168f9d1c71e5969391'),
  authoredTrafficHull(5,44,1.3,[23,32],[3,42],'12b1abd45b7a0cb19f1ea06f3d9c8ad0f9646a3edb40c1a4e37f69b614e4aecc'),
  authoredTrafficHull(6,44,1.3,[35,49],[1,43],'3a45575010e780675b135a3bd385816e821f53624635f4faa9431b7fea55f315'),
  authoredTrafficHull(7,58,0.9,[27,38],[0,58],'012bf57f4184ee65b1ecf206c97fb5b64ddc8aa4d8e0243c08aff865a995295f'),
  authoredTrafficHull(8,40,1.3,[22,31],[0,39],'40d0d7d2eaf45582a674e3c2faf5bb74894f504fb6740d5bba703b195e177e72'),
  authoredTrafficHull(9,40,1.3,[20,27],[0,40],'9519bce2e70c817a6937e0762d675244590221279cf86af27c2fafca9020f4eb'),
  authoredTrafficHull(10,44,1.3,[20,28],[1,44],'90968be384c211506302dbace066e28f0033348c15deae7ca1a4f1042e2e6c7c'),
  authoredTrafficHull(11,44,1.3,[23,32],[3,42],'4b37ea9ff4f61b18d1fee32530c143df6b9ffadaa3bf689404557752687aa344'),
  authoredTrafficHull(12,44,1.3,[35,49],[1,43],'293bbcc1ab8e09e480f5eb427a017d674aee46a473d57db12b7d94fd4fcc713f'),
  authoredTrafficHull(13,58,0.9,[27,38],[0,58],'ba8313b04ab03f5976e44d406f2879ded52480508fb329ac4782a6c22eba4fa3'),
  authoredTrafficHull(14,40,1.3,[22,31],[0,39],'66dea1579b95df408778cc7f0d79de784639c4354a5f0c7039264f773987d619'),
  authoredTrafficHull(15,40,1.3,[20,27],[0,40],'09deb261c02ed73f894633d71a9587e8c1bfb3b1e8181760fa354ee831966e43'),
  authoredTrafficHull(16,44,1.3,[20,28],[1,44],'3a2f519e005f02f23fb32ab23b2ef0cb69c2610cd1040addd15944e30bf5a2ca'),
  authoredTrafficHull(17,44,1.3,[23,32],[3,42],'2e7afc1a7a6e137282c06487d74d97eb592950bea3c792731be739f416686666'),
  authoredTrafficHull(18,44,1.3,[35,49],[1,43],'1cc6d6168e1a7d9ef93e2ddda79b7190f5df711fbafbca10ed1dfd59d5ac72c7'),
  authoredTrafficHull(19,58,0.9,[27,38],[0,58],'8d37af012d8bc344731ddf71cd97fef115a9cf0c1dd42be7a576bf390863759b'),
  authoredTrafficHull(20,40,1.3,[22,31],[0,39],'43b21ce77bb4d2ade7b1d906b69d2cf7d8e447a8f729972cc88ff224df3cf474'),
  authoredTrafficHull(21,40,1.3,[20,27],[0,40],'baaf2b0d477d335aa038af02ad76acfcaf5b23ad9594f6c5deac2d4567e653d6'),
  authoredTrafficHull(22,44,1.3,[20,28],[1,44],'41495d9f30381abb504fd0e2dfe6bb7504e7a13d0653343c794bd0301dc405eb'),
  authoredTrafficHull(23,44,1.3,[23,32],[3,42],'e3f8f212807ade8ab18129ccfcdf341a7edb280796cbec395bcd2c63cc8f719b'),
  authoredTrafficHull(24,44,1.3,[35,49],[1,43],'58a87eac7588ef28c0f2f9763d2fcbc5fa43a866f613da18888655c6666546e6'),
  authoredTrafficHull(25,58,0.9,[27,38],[0,58],'087ba114032a94080bee9ecff1fc3f8a5d5fa52d86a3b3ac10bd138b72ddfb4e'),
  authoredTrafficHull(26,40,1.3,[22,31],[0,39],'222587aa6c699e55b049b373925aeb8348fa085f7f66bf8f59b3d86af2420f8c'),
  authoredTrafficHull(27,40,1.3,[20,27],[0,40],'f987f0bd0d4af6ba00feee208a70efc6c4a7d5c77cf64ee631701ca178e17b6d'),
  authoredTrafficHull(28,44,1.3,[20,28],[1,44],'ab91b267d2272da524b4255d23dfdab1d8de5e8d97081d0628d94643e03c1c92'),
  authoredTrafficHull(29,44,1.3,[23,32],[3,42],'a3b788a95be45c2945d0d3c2b382339a862c4dfbf54d6ae458daea9286142974'),
  authoredTrafficHull(30,44,1.3,[35,49],[1,43],'004552bf8f6c22941b94d869ee7291d829a3679d21d920e3b263caae3070a4e1'),
  authoredTrafficHull(31,44,1.3,[23,32],[3,42],'37533f0ef458187428ac8637407a946a8ecf134f313e4b54a79b096bab4437fc'),
  authoredTrafficHull(32,44,1.3,[35,49],[1,43],'e5ce053804fb5bc982520f90db389033769a029d8d6c2a75c54aa5695f46ce30'),
]);
export function collisionTrafficHull(model:number):CollisionTrafficHull {
  if(!Number.isInteger(model)||model<1||model>TRAFFIC_COLLIDERS.length)throw new Error(`Unknown collision traffic model ${model}`);
  return TRAFFIC_COLLIDERS[model-1]!;
}

/** Only preserved original source physics records participate; no image/frame IO. */
export function collisionRoadsideHull(data:ReadonlySourceBiomeData,placement:CollisionPlacement,route=false):CollisionRoadsideHull|null {
  const supported=route?Number.isInteger(data.id)&&data.id>=1&&data.id<=16:data.id===1;
  if(!supported||data.sourceCommit!==COLLISION_SOURCE_COMMIT||data.segmentLength!==COLLISION_SEGMENT_LENGTH)throw new Error('Unsupported collision source biome');
  if(!Number.isInteger(placement.segment)||placement.segment<0||placement.segment>=data.segments.length||!Number.isInteger(placement.slot)||placement.slot<0||placement.slot>4||placement.id!==placement.segment*5+placement.slot)throw new Error('Invalid collision placement identity');
  const definition=data.definitions[placement.definition];
  if(!definition||definition.id!==placement.definition)throw new Error('Missing collision placement definition');
  const object=data.objects[definition.objectId-1];
  if(!object||object.id!==definition.objectId)throw new Error('Missing collision source object');
  if(!object.collision)return null;
  const width=object.sourceSizePx[0],pivot=definition.offsetX>=0?object.collisionPivotRight[0]:object.collisionPivotLeft[0];
  if(width===undefined||pivot===undefined||![width,pivot,object.scale,object.collisionWidthSourcePx,definition.offsetX].every(Number.isFinite)||width<=0||object.scale<=0||object.collisionWidthSourcePx<0||pivot<0||pivot>1)throw new Error('Invalid collision source dimensions/pivot');
  const k=COLLISION_ROAD_UNITS_PER_SOURCE_PIXEL;
  const sourceWidth=f(f(width*k)*object.scale);
  const shift=f(sourceWidth*(definition.offsetX>=0?pivot:f(-(1-pivot))));
  const arm=definition.side?data.segments[placement.segment]!.gap:0;
  const centerX=f(f(arm+f(definition.offsetX*COLLISION_ROAD_WIDTH))+shift);
  const halfWidth=f(f(f(object.collisionWidthSourcePx*k)*object.scale)/2);
  const minZ=f(placement.segment*COLLISION_SEGMENT_LENGTH),maxZ=f((placement.segment+1)*COLLISION_SEGMENT_LENGTH);
  if(!Number.isFinite(centerX)||!Number.isFinite(halfWidth))throw new Error('Non-finite collision source hull');
  return {mapId:data.id,placementId:placement.id,slot:placement.slot,objectId:object.id,centerX,halfWidth,minZ,maxZ};
}
