// The whole cascade: eleven tanks placed by their surveyed coordinates, draining west to Horiwila.
import * as THREE from 'three';
import { TANKS, OUTLET } from './data.js';
import { route, fillAt, depth } from './logic.js';
import { land, extent, waterMaterial, stream, scatter, crown, clock, noise, random, smooth, mix, clamp } from './materials.js';

const ALL = [...TANKS, OUTLET];
const place = t => ({ x: (t.east - 35) / 16, z: (200 - t.north) / 16 });
const AREA = { x0: -13.5, z0: -12, width: 24, deep: 23 };
const HAZE = extent(AREA);

export function createValley() {
  const spots = Object.fromEntries(ALL.map(t => [t.id, { ...t, ...place(t) }]));
  for (const s of Object.values(spots)) {
    const next = spots[s.to];
    const dx = next ? next.x - s.x : -1, dz = next ? next.z - s.z : 0, l = Math.hypot(dx, dz);
    s.dx = dx / l; s.dz = dz / l;           // the way the water leaves
  }
  const list = Object.values(spots);

  // Streams bend a little on the way down; the land is carved around them
  const lines = TANKS.map((t, n) => {
    const a = spots[t.id], b = spots[t.to], points = [];
    for (let i = 0; i <= 14; i++) {
      const k = i / 14, bend = Math.sin(k * Math.PI) * Math.sin(k * 7 + n) * .16;
      points.push({ x: mix(a.x, b.x, k) - a.dz * bend, z: mix(a.z, b.z, k) + a.dx * bend, level: mix(a.level, b.level, k) });
    }
    return { from: t.id, to: t.to, points };
  });

  /** Height and distance of the nearest valley floor. */
  function valleyFloor(x, z) {
    let near = 9, sum = 0, weight = 0;
    for (const line of lines) for (let i = 1; i < line.points.length; i++) {
      const a = line.points[i - 1], b = line.points[i], ux = b.x - a.x, uz = b.z - a.z;
      const k = clamp(((x - a.x) * ux + (z - a.z) * uz) / (ux * ux + uz * uz));
      const d = Math.hypot(x - a.x - ux * k, z - a.z - uz * k), w = 1 / (d * d * d + .002);
      near = Math.min(near, d); sum += mix(a.level, b.level, k) * w; weight += w;
    }
    return [sum / weight, near];
  }
  /** Position measured from a tank: u follows the water out, v runs along the bund. */
  const local = (s, x, z) => {
    const px = x - s.x, pz = z - s.z;
    return [(px * s.dx + pz * s.dz) / s.size, (-px * s.dz + pz * s.dx) / s.size];
  };
  const deepness = s => .1 + s.size * .16;

  function height(x, z) {
    const [level, d] = valleyFloor(x, z);
    let h = level - .05 + .62 * (1 - Math.exp(-d * d * .55)) + (noise(x * 1.1 + 9, z * 1.1) - .4) * .42 * smooth(.3, 1.6, d) + (noise(x * 4, z * 4) - .5) * .05 * smooth(.1, .5, d);
    for (const s of list) {
      const [u, v] = local(s, x, z), r = Math.hypot(u, v);
      if (r > 2.2) continue;
      h = mix(h, s.level + .05 + Math.max(0, -u) * .03, smooth(1.55, 1, r) * smooth(.95, .7, u));
      const inside = 1 - ((u + .25) / 1.02) ** 2 - (v / 1.12) ** 2 + (noise(v * 3 + s.x * 5, u * 3) - .5) * .5;
      if (inside > 0 && u < .72) h = Math.min(h, s.level + .03 - deepness(s) * smooth(0, .55, inside));
      const bund = smooth(.17, .05, Math.abs(u - .74 + v * v * .09)) * smooth(1.32, 1.05, Math.abs(v));
      h = Math.max(h, mix(h, s.level + .035 + s.size * .1, bund));
    }
    return h;
  }

  /** 0 to 1 where a paddy field lies below a tank. */
  function field(x, z) {
    let most = 0;
    for (const s of list) {
      if (!s.paddy) continue;
      const [u, v] = local(s, x, z), reach = 1.1 + s.paddy / 38;
      most = Math.max(most, smooth(.95, 1.05, u) * smooth(reach + 1, reach + .85, u) * smooth(.92, .8, Math.abs(v) + (noise(x * 3, z * 3) - .5) * .3));
    }
    return most;
  }

  const c = name => new THREE.Color(name);
  const GREEN = { forest: c('#26382a'), scrub: c('#59693c'), grass: c('#76805a'), field: c('#7c9150'), bed: c('#4d4a38'), bund: c('#7a6352') };
  const DRY = { forest: c('#4d4a30'), scrub: c('#8f7c52'), grass: c('#b19a6c'), field: c('#b99f63'), bed: c('#9c8260'), bund: c('#896a52') };
  const paint = (x, y, z, green, dry) => {
    const [level, d] = valleyFloor(x, z), wood = smooth(.75, 1.25, d + (noise(x * 1.6, z * 1.6) - .5) * .9), n = noise(x * 6, z * 6);
    for (const [out, set] of [[green, GREEN], [dry, DRY]]) {
      out.copy(set.grass).lerp(set.scrub, n * .7).lerp(set.forest, wood);
      const f = field(x, z);
      if (f > .01) out.lerp(set.field, f).multiplyScalar(1 - f * .16 * (Math.sin(x * 34) > .8 || Math.sin(z * 34) > .8 ? 1 : 0));
      for (const s of list) {
        const [u, v] = local(s, x, z);
        out.lerp(set.bund, .9 * smooth(.26, .1, Math.abs(u - .74 + v * v * .09)) * smooth(1.4, 1.2, Math.abs(v)));
        if (u < .7 && Math.hypot(u + .25, v / 1.1) < 1 && y < s.level + .01) out.lerp(set.bed, .9);
      }
    }
  };

  const group = new THREE.Group();
  const { ground, season } = land({ ...AREA, columns: 290, rows: 280, height, paint }, HAZE);
  group.add(ground);

  // Forest on the ridges, thinner near water
  const rnd = random(11), trees = [], shades = ['#3a5236', '#465f3c', '#586b41', '#2f4631', '#6b7646'];
  for (let i = 0; i < 26000 && trees.length < 6500; i++) {
    const x = AREA.x0 + .12 + rnd() * (AREA.width - .24), z = AREA.z0 + .12 + rnd() * (AREA.deep - .24), d = valleyFloor(x, z)[1];
    if (rnd() > smooth(.55, 1.5, d + (noise(x * 1.6, z * 1.6) - .5) * .9) * .95 + .015 || field(x, z) > 0) continue;
    if (list.some(s => { const [u, v] = local(s, x, z); return Math.hypot(u, v) < 1.3; })) continue;
    const scale = .065 + rnd() * .075;
    trees.push({ x, z, y: height(x, z) + scale * .6, scale, tall: 1 + rnd() * .45, color: shades[Math.floor(rnd() * shades.length)] });
  }
  const forest = scatter(crown(), trees, HAZE, { round: true });
  group.add(forest);

  // Small houses beside the three village tanks
  const homes = [];
  for (const id of ['palugaswewa', 'udakadawala', 'horiwila']) {
    const s = spots[id];
    for (let i = 0; i < 9; i++) {
      const side = i % 2 ? 1 : -1, u = .9 + rnd() * .9, v = side * (1.15 + rnd() * .45), k = Math.min(s.size, .8);
      const x = s.x + (s.dx * u - s.dz * v) * k, z = s.z + (s.dz * u + s.dx * v) * k;
      homes.push({ x, z, y: height(x, z) + .035, scale: .055, color: '#d9cbb4', turn: rnd() * 3 });
    }
  }
  group.add(scatter(new THREE.BoxGeometry(1.5, 1.2, 1.1), homes, HAZE));
  group.add(scatter(new THREE.ConeGeometry(1.25, .9, 4).rotateY(Math.PI / 4), homes.map(h => ({ ...h, y: h.y + .055, color: '#7a4637' })), HAZE));

  // Water in each tank, cut straight along the bund
  const waters = {};
  for (const s of list) {
    const shape = new THREE.Shape();
    for (let i = 0; i <= 48; i++) {
      const a = i / 48 * Math.PI * 2, u = Math.min(.74 - (Math.sin(a) * 1.25) ** 2 * .09, Math.cos(a) * 1.4 - .1), v = Math.sin(a) * 1.25;
      const x = (s.dx * u - s.dz * v) * s.size, z = (s.dz * u + s.dx * v) * s.size;
      i ? shape.lineTo(x, -z) : shape.moveTo(x, -z);
    }
    const mesh = new THREE.Mesh(new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2), waterMaterial(HAZE));
    mesh.position.set(s.x, 0, s.z);
    waters[s.id] = mesh; group.add(mesh);
  }

  const streams = lines.map(line => {
    const a = spots[line.from], b = spots[line.to];
    const outside = line.points.filter(p => local(a, p.x, p.z)[0] > .7 && Math.hypot(...local(b, p.x, p.z)) > .75);
    const curve = new THREE.CatmullRomCurve3(outside.map(p => new THREE.Vector3(p.x, 0, p.z)));
    const points = curve.getPoints(44).map(p => ({ x: p.x, z: p.z, y: height(p.x, p.z) + .018 }));
    const mesh = stream(points, .09, HAZE);
    group.add(mesh);
    return { ...line, mesh };
  });

  // Rain, drawn as short falling lines
  const drops = [], RAIN = 1500;
  for (let i = 0; i < RAIN; i++) {
    const x = -8 + rnd() * 14, z = -7 + rnd() * 14, start = rnd();
    drops.push(x, start, z, 0, x, start, z, 1);
  }
  const rainShape = new THREE.BufferGeometry();
  rainShape.setAttribute('position', new THREE.Float32BufferAttribute(drops.filter((_, i) => i % 4 !== 3), 3));
  rainShape.setAttribute('end', new THREE.Float32BufferAttribute(drops.filter((_, i) => i % 4 === 3), 1));
  const rain = new THREE.LineSegments(rainShape, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { clock, strength: { value: 0 } },
    vertexShader: 'attribute float end; uniform float clock; varying float a; void main(){ float y = fract(position.y - clock*.8); a = end; gl_Position = projectionMatrix * modelViewMatrix * vec4(position.x + y*.25, .7 + y*5. + end*.34, position.z, 1.); }',
    fragmentShader: 'uniform float strength; varying float a; void main(){ gl_FragColor = vec4(.93,.97,.97, strength*(1.-a)*.55); }',
  }));
  rain.frustumCulled = false; group.add(rain);

  const leaf = new THREE.Color();
  return {
    group,
    spots,
    choose(id) {
      const path = id ? [id, ...route(id).map(t => t.id)] : [];
      for (const s of streams) s.mesh.material.uniforms.hot.value = path.includes(s.from) ? 1 : 0;
      for (const [key, mesh] of Object.entries(waters)) mesh.material.uniforms.glow.value = path.includes(key) ? 1 : 0;
    },
    /** rainTime 0 to 1 fills the chain from the top; falling 0 to 1 shows the rain itself. */
    update(rainTime, falling) {
      for (const s of list) {
        const fill = s.id === 'horiwila' ? smooth(.8, 1, rainTime) : fillAt(s.id, rainTime), mesh = waters[s.id];
        mesh.position.y = s.level + .012 - deepness(s) * (1 - fill) * 1.05;
        mesh.visible = fill > .02;
      }
      for (const s of streams) {
        const top = depth(OUTLET.id) + 2;
        s.mesh.material.uniforms.progress.value = clamp(rainTime * top - depth(s.from) - .8);
      }
      const wet = smooth(.05, .75, rainTime);
      season.value = 1 - wet;
      forest.material.color.copy(leaf.setRGB(mix(1.4, 1, wet), mix(1.12, 1, wet), mix(.85, 1, wet)));
      rain.material.uniforms.strength.value = falling;
      rain.visible = falling > .01;
    },
  };
}
