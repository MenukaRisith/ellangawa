// One village tank in section, from the forest above it to the paddy fields below.
import * as THREE from 'three';
import { land, extent, waterMaterial, stream, scatter, crown, noise, random, smooth, mix, clamp } from './materials.js';

const AREA = { x0: -9, z0: -10, width: 18, deep: 20 };
const HAZE = extent(AREA);
const FULL = .98;                               // height of a full tank
const bundLine = x => 1.55 - x * x * .045;      // the bund curves towards the water
const brook = z => Math.sin(z * 1.3) * .35;     // the stream above the tank
const drain = z => .1 + Math.sin(z * 1.1) * .22; // the old stream below it
const terrace = z => Math.floor((z - 2.9) / .62);

/** The head of a coconut palm: eleven leaves that rise, then hang. */
function fronds() {
  const pos = [];
  for (let n = 0; n < 11; n++) {
    const turn = n / 11 * Math.PI * 2, long = .95 + (n % 3) * .16;
    const at = (k, side) => {
      const r = k * long, w = Math.sin(Math.min(1, k + .12) * Math.PI) * .13 * side;
      return [Math.cos(turn) * r - Math.sin(turn) * w, 3 + Math.sin(k * 2.6) * .34 - k * k * .75 - Math.abs(side) * .05, Math.sin(turn) * r + Math.cos(turn) * w];
    };
    for (let i = 0; i < 5; i++) for (const side of [-1, 1]) {
      const a = i / 5, b = (i + 1) / 5;
      pos.push(...at(a, 0), ...at(b, 0), ...at(a, side), ...at(b, 0), ...at(b, side), ...at(a, side));
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

export function createTank() {
  const inBasin = (x, z) => 1 - (x / 3.7) ** 2 - ((z + .55) / 2.25) ** 2 + (noise(x * 1.3 + 4, z * 1.3) - .5) * .35;
  const inField = (x, z) => z > 2.9 && z < 7.24 && Math.abs(x) < 2.75 - (z - 2.9) * .1;

  function height(x, z) {
    let h = 1.05 + smooth(.5, -6, z) * .75 + Math.min(4.5, Math.abs(x)) * .06 + (noise(x * .9, z * .9) - .5) * .3;
    const below = smooth(bundLine(x) - .1, bundLine(x) + .6, z);
    h = mix(h, .42 + Math.min(1.6, Math.max(0, Math.abs(x) - 2.7)) * .22 + (noise(x, z) - .5) * .08, below);
    const basin = inBasin(x, z);
    if (z < bundLine(x) + .1) h = Math.min(h, mix(h, FULL - .72 * smooth(.02, .8, basin), smooth(-.08, .06, basin)));
    if (z < -1.8) h -= .16 * smooth(.3, .05, Math.abs(x - brook(z)));
    h = mix(h, .75, smooth(.62, .3, Math.hypot(x - brook(-4.2), (z + 4.2) * 1.1)) * .75);   // godawala
    const ridge = smooth(.13, .02, Math.abs(basin + .3)) * smooth(-.6, -1.2, z) * smooth(.35, .55, Math.abs(x - brook(z)));
    h += ridge * .2;                                                                         // iswetiya
    const bund = smooth(.42, .1, Math.abs(z - bundLine(x))) * smooth(4.7, 4.1, Math.abs(x));
    h = Math.max(h, mix(h, FULL + .34, bund));
    if (inField(x, z)) h = .4 - terrace(z) * .055;
    if (z > 1.9) h -= .1 * smooth(.16, .05, Math.abs(x - drain(z)));
    return h;
  }

  const c = name => new THREE.Color(name);
  const paint = (x, y, z, green, dry) => {
    const n = noise(x * 5, z * 5), basin = inBasin(x, z);
    green.set('#6c7852').lerp(c('#525f3a'), n); dry.set('#ad966a').lerp(c('#8d7a50'), n);
    if (basin > .02 && z < bundLine(x) - .2) { green.set('#4c4836'); dry.set('#a08766').lerp(c('#8b7154'), n); }
    const bund = smooth(.42, .24, Math.abs(z - bundLine(x))) * smooth(4.8, 4.4, Math.abs(x));
    green.lerp(c('#756050').lerp(c('#6f7547'), n * .4), bund); dry.lerp(c('#856a54'), bund);
    if (z > 1.95 && z < 2.85 && Math.abs(x) < 3) { green.set('#465a38'); dry.set('#6f6d43'); }
    if (inField(x, z)) {
      const edge = ((z - 2.9) / .62) % 1 < .13 || Math.abs(((x + 5) / .92) % 1) < .07;
      green.set(edge ? '#6b5a40' : '#5f6d3c'); dry.set(edge ? '#7d6647' : '#a68c62');
    }
    if (z < -1.9 && Math.abs(x - brook(z)) < .16) { green.set('#6a6045'); dry.set('#a08c66'); }
  };
  const group = new THREE.Group();
  const { ground, season } = land({ ...AREA, columns: 260, rows: 290, height, paint }, HAZE);
  group.add(ground);

  const rnd = random(5);
  const pick = list => list[Math.floor(rnd() * list.length)];
  /** Try random spots until `count` of them pass the test. */
  function spots(count, test, make) {
    const out = [];
    for (let i = 0; i < count * 40 && out.length < count; i++) {
      const x = AREA.x0 + .2 + rnd() * (AREA.width - .4), z = AREA.z0 + .2 + rnd() * (AREA.deep - .4);
      if (test(x, z)) out.push({ x, z, y: height(x, z), ...make(x, z) });
    }
    return out;
  }
  const foliage = crown().translate(0, 1.8, 0);
  const trunk = new THREE.CylinderGeometry(.14, .22, 1.5, 5).translate(0, .75, 0);
  const wood = (places, colors) => {
    const leaves = scatter(foliage, places.map(p => ({ ...p, color: pick(colors) })), HAZE, { round: true });
    const stems = scatter(trunk, places.map(p => ({ ...p, color: '#5e4c3a' })), HAZE);
    group.add(leaves, stems);
    return value => { leaves.setGrow(value); stems.setGrow(value); };
  };
  const leaves = ['#3a5236', '#465f3c', '#586b41', '#6b7646'];

  // Upland forest never goes away; the tree belt round the water can be removed
  wood(spots(210, (x, z) => (z < -3.4 || (Math.abs(x) > 5.4 && noise(x, z * .8) > .42)) && Math.abs(x - brook(z)) > .9 && inBasin(x, z) < -.7, () => ({ scale: .22 + rnd() * .16 })), leaves);
  const setBelt = wood(spots(74, (x, z) => { const b = inBasin(x, z); return b < 0 && b > -.62 && z < .8 && Math.abs(x - brook(z)) > .4; }, () => ({ scale: .19 + rnd() * .1 })), ['#2f4a35', '#3a563c', '#4a6442']);
  const setStripTrees = wood(spots(15, (x, z) => z > 2.1 && z < 2.7 && Math.abs(x) < 3 && Math.abs(x - drain(z)) > .3, () => ({ scale: .1 + rnd() * .05 })), ['#3f5c3f', '#586f45']);

  const blade = new THREE.ConeGeometry(.35, 1, 3).translate(0, .5, 0);
  const reeds = scatter(blade, spots(460, (x, z) => { const b = inBasin(x, z); return b > -.06 && b < .16 && z < -.9 && Math.abs(x) < 3.2; }, () => ({ scale: .1, tall: 1.7 + rnd(), color: pick(['#8a9552', '#9da563', '#6f7f45']) })), HAZE);
  const strip = scatter(blade, spots(260, (x, z) => z > 1.98 && z < 2.8 && Math.abs(x) < 3 && Math.abs(x - drain(z)) > .15, () => ({ scale: .09, tall: 1.5 + rnd(), color: pick(['#56704a', '#75854d', '#42603f']) })), HAZE);
  const near = [], far = [];
  for (const p of spots(5200, (x, z) => inField(x, z) && ((z - 2.9) / .62) % 1 > .2 && Math.abs(x - drain(z)) > .16, () => ({ scale: .1, tall: 2 + rnd() * .6, color: '#ffffff' }))) (terrace(p.z) < 2 ? near : far).push(p);
  const paddy = [scatter(blade, near, HAZE), scatter(blade, far, HAZE)];
  group.add(reeds, strip, ...paddy);

  // Hamlet beside the tank: clay houses and coconut palms
  const houses = [[-3.6, 3.1], [-4.2, 3.9], [-3.5, 4.5], [-4.3, 5.2], [3.8, 3.4], [4.2, 4.4]].map(([x, z], i) => ({ x, z, y: height(x, z) + .12, scale: .26, turn: i * .9, color: '#d8cab2' }));
  group.add(scatter(new THREE.BoxGeometry(1.7, 1, 1.2), houses, HAZE), scatter(new THREE.ConeGeometry(1.35, .85, 4).rotateY(Math.PI / 4), houses.map(h => ({ ...h, y: h.y + .23, color: '#7a4637' })), HAZE));
  const palms = spots(17, (x, z) => z > 2.6 && Math.abs(x) > 3.25 && houses.every(h => Math.hypot(h.x - x, h.z - z) > .42), () => ({ scale: .3 + rnd() * .1 }));
  const stem = new THREE.CylinderGeometry(.05, .09, 3, 6).translate(0, 1.5, 0);
  group.add(scatter(stem, palms.map(p => ({ ...p, color: '#7a6852' })), HAZE), scatter(fronds(), palms.map(p => ({ ...p, color: '#5f7440' })), HAZE, { side: THREE.DoubleSide }));

  // Water, cut along the bund
  const shape = new THREE.Shape();
  for (let i = 0; i <= 64; i++) {
    const a = i / 64 * Math.PI * 2, x = Math.cos(a) * 4.3, z = Math.min(bundLine(x), -.55 + Math.sin(a) * 2.7);
    i ? shape.lineTo(x, -z) : shape.moveTo(x, -z);
  }
  const water = new THREE.Mesh(new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2), waterMaterial(HAZE));
  const pit = new THREE.Mesh(new THREE.CircleGeometry(.5, 24).rotateX(-Math.PI / 2), waterMaterial(HAZE));
  pit.position.set(brook(-4.2), .93, -4.2);
  const line = (from, to, bend, width) => {
    const points = [];
    for (let i = 0; i <= 80; i++) { const z = mix(from, to, i / 80), x = bend(z); points.push({ x, z, y: height(x, z) + .03 }); }
    return stream(points, width, HAZE);
  };
  const upper = line(-9.5, -2.2, brook, .2), lower = line(2, 9.5, drain, .16);
  group.add(water, pit, upper, lower);

  const young = c('#8ba14c'), ripe = c('#c9a653'), rust = c('#8f6547'), tint = c('#fff');
  return {
    group,
    /** Every value runs from 0 to 1. trees, reeds, ridge and interceptor are the four guards. */
    update({ water: full, dry, crop, trees, reeds: meadow, ridge, interceptor }) {
      const silt = clamp((1 - meadow) * .5 + (1 - ridge) * .5), loss = (1 - trees) * .16;
      season.value = dry;
      setBelt(trees); setStripTrees(interceptor); strip.setGrow(interceptor); reeds.setGrow(meadow);
      water.position.y = FULL - .66 * (1 - clamp(full - loss)) + silt * .02;
      water.visible = full > .03;
      for (const m of [water, pit]) m.material.uniforms.silt.value = silt * .85;
      water.material.uniforms.wind.value = 1 - trees;
      pit.visible = ridge > .5;
      for (const s of [upper, lower]) s.material.uniforms.progress.value = clamp(1.25 - dry * 1.25);
      paddy.forEach((mesh, i) => {
        const hurt = i ? (1 - interceptor) * .25 : 1 - interceptor;
        mesh.setGrow(crop * (1 - hurt * .55));
        mesh.material.color.copy(tint.copy(young).lerp(ripe, smooth(.8, 1, crop)).lerp(rust, hurt * .9));
      });
    },
  };
}
