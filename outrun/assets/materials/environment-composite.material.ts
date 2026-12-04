import {material,unlit,texture2d,uv,uniform,wgsl,fn,vertexColor} from '@gameengine/materials';

const selectedTexel=fn('environment_composite_texel','vec4f',wgsl`
fn environment_composite_texel(page0: texture_2d<f32>, sampler0: sampler,
  page1: texture_2d<f32>, sampler1: sampler,
  traffic: texture_2d<f32>, trafficSampler: sampler,
  coord: vec2f, kind: f32, trafficSize: vec2f) -> vec4f {
  if (kind > 4.5) { return vec4f(0.0); }
  // Snow uses the original SFML nearest sampling, including its alpha cutouts.
  // Sampling texel centres keeps the shared sampler and all other prop families.
  if (kind > 3.5) {
    let size = vec2f(textureDimensions(page1));
    let point = (floor(coord * size) + vec2f(0.5)) / size;
    return textureSampleLevel(page1, sampler1, point, 0.0);
  }
  if (kind > 2.5) {
    let size = vec2f(textureDimensions(page0));
    let point = (floor(coord * size) + vec2f(0.5)) / size;
    return textureSampleLevel(page0, sampler0, point, 0.0);
  }
  if (kind > 1.5) {
    let point = (floor(coord * trafficSize) + vec2f(0.5)) / trafficSize;
    return textureSampleLevel(traffic, trafficSampler, point, 0.0);
  }
  if (kind > 0.5) {
    return textureSampleLevel(page1, sampler1, coord, 0.0);
  }
  return textureSampleLevel(page0, sampler0, coord, 0.0);
}`);

const compositeColor=fn('environment_composite_color','vec4f',wgsl`
fn environment_composite_color(color: vec4f, texel: vec4f, kind: f32) -> vec4f {
  if (kind > 4.5) { return color; }
  return vec4f(mix(color.rgb, texel.rgb, color.a), mix(1.0, texel.a, color.a));
}`);

// UV1.x: 0/1 regular prop pages, 2 traffic, 3/4 nearest snow, 5 translucent guidance.
export default material('DestinationEnvironmentComposite',{
  blend:'blend',cull:'back',fog:false,
  params:{page0:texture2d(),page1:texture2d(),traffic:texture2d(),trafficSize:uniform.vec2([1024,1280])},
  surface:({page0,page1,traffic,trafficSize})=>{
    const texel=selectedTexel(page0,page1,traffic,uv(),uv(1).x,trafficSize);
    // Original atlas/solid-lamp semantics stay exact. Only guidance uses its
    // real RGBA, preserving the visible snow texture beneath its tint.
    const color=compositeColor(vertexColor(),texel,uv(1).x);
    return unlit({color:color.rgb,alpha:color.a});
  },
});
