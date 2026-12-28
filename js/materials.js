// Small building blocks shared by both 3D models.
import * as THREE from 'three';

export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const mix = (a, b, t) => a + (b - a) * t;

/** Repeatable random numbers, so the landscape is the same on every visit. */
export function random(seed) {
  return () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
/** Soft value noise, 0 to 1. */
export function noise(x, y) {
  const ix = Math.floor(x), iy = Math.floor(y);
  const u = smooth(0, 1, x - ix), v = smooth(0, 1, y - iy);
  return mix(mix(hash(ix, iy), hash(ix + 1, iy), u), mix(hash(ix, iy + 1), hash(ix + 1, iy + 1), u), v);
}

/** Shared by every material: the clock for cloud shadows and water. */
export const clock = { value: 0 };

const GLSL_NOISE = `
  float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
    return mix(mix(h2(i), h2(i+vec2(1,0)), f.x), mix(h2(i+vec2(0,1)), h2(i+vec2(1,1)), f.x), f.y); }`;
// 1 in the middle of the model, 0 at its rim, so the land dissolves into the haze behind the canvas
const GLSL_FADE = `
  uniform vec4 area;
  float haze(vec3 w){ vec2 q = abs(w.xz - area.xy) / area.zw; q *= q; return 1. - smoothstep(.62, 1., sqrt(sqrt(dot(q, q)))); }`;

/** Lambert material with cloud shadows, fine grain, a soft rim, and optional growth and dry-season colour. */
function natural(area, { grow, season, round, ...options }) {
  const material = new THREE.MeshLambertMaterial(options);
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, { area, clock, grow: grow ?? { value: 1 }, season: season ?? { value: 0 } });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        uniform float grow, season; varying vec3 vWorld; varying float vShade; ${season ? 'attribute vec3 dryColor;' : ''}`)
      .replace('#include <color_vertex>', `#include <color_vertex>
        ${season ? 'vColor.rgb = mix(color, dryColor, season);' : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        transformed *= grow;
        vShade = ${round ? 'mix(.42, 1.12, smoothstep(-.7, .9, normal.y))' : '1.'};
        vec4 spot = vec4(transformed, 1.);
        #ifdef USE_INSTANCING
          spot = instanceMatrix * spot;
        #endif
        vWorld = (modelMatrix * spot).xyz;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform float clock; varying vec3 vWorld; varying float vShade; ${GLSL_NOISE} ${GLSL_FADE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float grain = vn(vWorld.xz * 23.) * .5 + vn(vWorld.xz * 61.) * .5;
        float cloud = smoothstep(.42, .72, vn(vWorld.xz * .23 + vec2(clock * .035, clock * .012)));
        diffuseColor.rgb *= (.86 + grain * .28) * vShade * (1. - cloud * .34);`)
      .replace('#include <dithering_fragment>', `#include <dithering_fragment>
        float seen = haze(vWorld);
        if (seen < .004) discard;
        gl_FragColor = vec4(gl_FragColor.rgb * seen, seen);`);
  };
  material.customProgramCacheKey = () => `${!!season}-${!!round}`;
  return material;
}

/** Where a model starts to dissolve: the middle and half size of its ground, for the shaders. */
export const extent = ({ x0, z0, width, deep }) => ({ value: new THREE.Vector4(x0 + width / 2, z0 + deep / 2, width / 2, deep / 2) });

/** Turn a height function into ground with two sets of colours: green season and dry season. */
export function land({ width, deep, x0, z0, columns, rows, height, paint }, area) {
  const shape = new THREE.PlaneGeometry(width, deep, columns, rows).rotateX(-Math.PI / 2).translate(x0 + width / 2, 0, z0 + deep / 2);
  const p = shape.attributes.position, green = [], dry = [], a = new THREE.Color(), b = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), y = height(x, z);
    p.setY(i, y);
    paint(x, y, z, a, b);
    green.push(a.r, a.g, a.b); dry.push(b.r, b.g, b.b);
  }
  shape.computeVertexNormals();
  shape.setAttribute('color', new THREE.Float32BufferAttribute(green, 3));
  shape.setAttribute('dryColor', new THREE.Float32BufferAttribute(dry, 3));
  const season = { value: 1 };
  const ground = new THREE.Mesh(shape, natural(area, { vertexColors: true, season }));
  ground.receiveShadow = ground.castShadow = true;
  return { ground, season };
}

/** Still water that mirrors the pale sky. `silt` turns it brown, `wind` roughens it. */
export function waterMaterial(area) {
  return new THREE.ShaderMaterial({
    transparent: true,
    uniforms: { area, clock, silt: { value: 0 }, wind: { value: 0 }, glow: { value: 0 } },
    vertexShader: 'varying vec3 w; void main(){ vec4 p = modelMatrix * vec4(position,1.); w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
    fragmentShader: `
      varying vec3 w; uniform float clock, silt, wind, glow; ${GLSL_NOISE} ${GLSL_FADE}
      float swell(vec2 p){ return vn(p*vec2(5.,9.) + clock*vec2(.22,.1)) + vn(p*vec2(13.,21.) - clock*vec2(.16,.3))*.5; }
      void main(){
        float e = .03, a = swell(w.xz), rough = (.02 + wind*.05) * smoothstep(34., 9., distance(cameraPosition, w));
        vec3 n = normalize(vec3((a - swell(w.xz + vec2(e,0.)))/e*rough*.25, 1., (a - swell(w.xz + vec2(0.,e)))/e*rough*.25));
        vec3 view = normalize(cameraPosition - w);
        float rim = pow(1. - max(dot(view, n), 0.), 3.);
        float sun = pow(max(dot(reflect(-normalize(vec3(-.72,.52,-.46)), n), view), 0.), 90.);
        float cloud = smoothstep(.42, .72, vn(w.xz * .23 + vec2(clock * .035, clock * .012)));
        vec3 deep = mix(vec3(.075,.215,.225), vec3(.37,.28,.19), silt), sky = mix(vec3(.74,.82,.82), vec3(.80,.74,.63), silt);
        vec3 c = mix(deep, sky, clamp(.16 + rim*1.35, 0., 1.)) * (1. - cloud*.14) + sun*vec3(1.,.95,.86)*.55*(1. - silt*.75) + glow*vec3(.03,.13,.14);
        gl_FragColor = vec4(c, .96 * haze(w));
      }`,
  });
}

/** A flat ribbon of running water along `points`. `progress` reveals it from the top down. */
export function stream(points, width, area) {
  const pos = [], along = [], index = [];
  let length = 0;
  points.forEach((p, i) => {
    const before = points[Math.max(0, i - 1)], after = points[Math.min(points.length - 1, i + 1)];
    if (i) length += Math.hypot(p.x - before.x, p.z - before.z);
    const dx = after.x - before.x, dz = after.z - before.z, l = Math.hypot(dx, dz) || 1, w = width / 2;
    pos.push(p.x - dz / l * w, p.y, p.z + dx / l * w, p.x + dz / l * w, p.y, p.z - dx / l * w);
    along.push(length, 0, length, 1);
    if (i) index.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i, 2 * i - 1, 2 * i + 1);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('along', new THREE.Float32BufferAttribute(along, 2));
  g.setIndex(index);
  const material = new THREE.ShaderMaterial({
    transparent: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
    uniforms: { area, clock, progress: { value: 0 }, hot: { value: 0 }, total: { value: length } },
    vertexShader: 'attribute vec2 along; varying vec2 v; varying vec3 w; void main(){ v = along; w = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: `
      varying vec2 v; varying vec3 w; uniform float clock, progress, hot, total; ${GLSL_FADE}
      void main(){
        if (v.x > progress * total) discard;
        float pulse = smoothstep(.35, 1., sin(v.x*6. - clock*2.4)*.5 + .5);
        vec3 c = mix(vec3(.16,.33,.34), vec3(.62,.75,.75), pulse*.5);
        c = mix(c, mix(vec3(.93,.98,.97), vec3(.45,.80,.82), pulse), hot);
        gl_FragColor = vec4(c, smoothstep(0.,.3,v.y)*smoothstep(1.,.7,v.y) * haze(w));
      }`,
  });
  const mesh = new THREE.Mesh(g, material);
  mesh.renderOrder = 2;
  return mesh;
}

/** Many copies of one shape. `places` holds { x, y, z, scale, tall, color }. Set `grow` (0 to 1) to size them all. */
export function scatter(geometry, places, area, options = {}) {
  const grow = { value: 1 };
  const mesh = new THREE.InstancedMesh(geometry, natural(area, { grow, ...options }), places.length);
  mesh.setGrow = value => { grow.value = value; mesh.visible = value > .02; mesh.castShadow = value > .5; };
  const o = new THREE.Object3D(), c = new THREE.Color();
  places.forEach((p, i) => {
    o.position.set(p.x, p.y, p.z);
    o.rotation.set(0, p.turn ?? i * 2.4, 0);
    o.scale.set(p.scale, p.scale * (p.tall ?? 1), p.scale);
    o.updateMatrix(); mesh.setMatrixAt(i, o.matrix);
    mesh.setColorAt(i, c.set(p.color));
  });
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

/** A tree crown: a sphere pushed in and out so that it looks like foliage. */
export function crown() {
  const g = new THREE.IcosahedronGeometry(1, 2), p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    v.multiplyScalar(.8 + noise(v.x * 2.6 + 5, v.y * 2.6 + v.z * 3.1 + 9) * .42);
    p.setXYZ(i, v.x, v.y * .8, v.z);
    v.normalize(); g.attributes.normal.setXYZ(i, v.x, v.y, v.z);   // round shading, no flat faces
  }
  return g;
}
