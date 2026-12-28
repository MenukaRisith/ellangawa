// The one 3D canvas behind the page: two models, a set of camera positions, and one long move between them.
import * as THREE from 'three';
import { createValley } from './valley.js';
import { createTank } from './tank.js';
import { clock, mix } from './materials.js';

// Where the camera stands and what it looks at. `on` names the model.
const SHOTS = {
  hero: { on: 'valley', from: [-9.4, 10.2, 13], to: [-.6, 0, .5] },
  forest: { on: 'valley', from: [7.6, 4.6, 10.4], to: [1.3, .9, 1.2] },
  fields: { on: 'valley', from: [5.4, 5.6, 7.6], to: [.7, .7, -.7] },
  gather: { on: 'valley', from: [-4.6, 5.6, 8.2], to: [-1.4, .4, -.2] },
  outlet: { on: 'valley', from: [-13.2, 5.2, 6.6], to: [-4, .2, 0] },
  map: { on: 'valley', from: [-.7, 24, 12], to: [-1, 0, -.75] },
  tank: { on: 'tank', from: [9.4, 7.6, 14.6], to: [0, .5, .4] },
  trees: { on: 'tank', from: [8.4, 5.6, 9.4], to: [0, .7, -.7] },
  ridge: { on: 'tank', from: [7.4, 5.6, 5.4], to: [0, .8, -2.2] },
  interceptor: { on: 'tank', from: [6.4, 4.2, 10.4], to: [0, .5, 2.2] },
  season: { on: 'tank', from: [-8.6, 6.6, 15], to: [0, .3, 1] },
};

export function createStage(canvas, calm) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.18;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.autoUpdate = false;

  const models = { valley: createValley(), tank: createTank() };
  const scene = new THREE.Scene();
  // Early light: a low warm sun behind the hills, cool light from the open sky
  scene.add(models.valley.group, models.tank.group, new THREE.HemisphereLight('#dfeaf2', '#6a6250', 2.3));
  const sun = new THREE.DirectionalLight('#ffe2bd', 4.3);
  sun.position.set(-14.4, 10.4, -9.2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 11, bottom: -11, near: 1, far: 42 });
  sun.shadow.bias = -.0008; sun.shadow.normalBias = .035;
  scene.add(sun);

  const camera = new THREE.PerspectiveCamera(27, 1, .5, 90);
  const from = new THREE.Vector3(), to = new THREE.Vector3(), goal = new THREE.Vector3(), look = new THREE.Vector3(), other = new THREE.Vector3();
  const pointer = { x: 0, y: 0 }, sway = { x: 0, y: 0 };
  let a = SHOTS.hero, b = SHOTS.hero, part = 0, model = 'valley', fade = 0, width = 0, high = 0, shadowKey = '';
  // What the models show now, and what they are moving towards
  const target = { rain: 0, falling: 0, water: 1, dry: 0, crop: .75, trees: 1, reeds: 1, ridge: 1, interceptor: 1 };
  const now = { ...target };

  const wanted = () => (part < .5 ? a : b).on;
  /** Work out where the camera should be: between two shots, or at the nearer one when the model changes. */
  function plan() {
    const start = a.on === model ? a : b, end = b.on === model ? b : a, k = a.on === b.on ? part : 0;
    look.set(...start.to).lerp(other.set(...end.to), k);
    goal.set(...start.from).lerp(other.set(...end.from), k);
    goal.sub(look).multiplyScalar(Math.max(1, Math.min(1.9, .9 / camera.aspect + .2))).add(look);
  }

  function resize() {
    width = canvas.clientWidth; high = canvas.clientHeight;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    renderer.setSize(width, high, false);
    camera.aspect = width / high;
    // Leave room for the words: beside the model on wide screens, below it on narrow ones
    if (width >= 900) camera.setViewOffset(width, high, -width * .2, 0, width, high);
    else camera.setViewOffset(width, high, 0, high * .23, width, high);
  }

  /** Move everything one step on. Returns false once nothing changes. */
  function step(seconds) {
    const ease = rate => calm.matches ? 1 : 1 - Math.exp(-rate * seconds);
    if (!calm.matches) clock.value += seconds;
    let moving = !calm.matches;
    for (const key in target) {
      let next = mix(now[key], target[key], ease(2.4));
      // Rain takes its time, so each tank can be seen filling
      if (key === 'rain' && !calm.matches) next = now.rain + Math.max(-.4 * seconds, Math.min(.2 * seconds, next - now.rain));
      if (Math.abs(next - now[key]) > 1e-4) moving = true;
      now[key] = next;
    }
    if (wanted() !== model) {                // cross from one model to the other through the haze
      fade -= calm.matches ? 1 : seconds * 2.6;
      if (fade <= 0) { model = wanted(); arrive(1.22); }
      moving = true;
    } else if (fade < 1) { fade = calm.matches ? 1 : Math.min(1, fade + seconds * 1.1); moving = true; }
    if (wanted() === model) {
      plan();
      if (from.distanceTo(goal) > .001) moving = true;
      from.lerp(goal, ease(2.6)); to.lerp(look, ease(2.9));
    }
    sway.x = mix(sway.x, pointer.x, ease(1.5)); sway.y = mix(sway.y, pointer.y, ease(1.5));
    camera.position.copy(from);
    if (!calm.matches) {                      // a slow breath, and a slight lean towards the pointer
      const reach = from.distanceTo(to) * .02;
      camera.position.x += (Math.sin(clock.value * .13) + sway.x) * reach;
      camera.position.y += sway.y * reach * .6;
    }
    camera.lookAt(to); camera.updateMatrixWorld();
    return moving;
  }

  /** Start a little further back, so the camera glides in. */
  function arrive(distance) {
    plan();
    to.copy(look); from.copy(goal).sub(look).multiplyScalar(calm.matches ? 1 : distance).add(look);
  }

  function draw() {
    canvas.style.opacity = Math.max(0, fade);
    models.valley.group.visible = model === 'valley';
    models.tank.group.visible = model === 'tank';
    if (model === 'valley') models.valley.update(now.rain, calm.matches ? 0 : now.falling);
    else models.tank.update(now);
    const key = model + ['trees', 'interceptor', 'reeds'].map(k => now[k] > .5).join();
    if (key !== shadowKey) { shadowKey = key; renderer.shadowMap.needsUpdate = true; }
    renderer.render(scene, camera);
  }

  const point = new THREE.Vector3();
  return {
    target, now, pointer, resize, step, draw, arrive,
    /** Look from between two named shots. `k` runs from 0 (first) to 1 (second). */
    aim(first, second, k) { a = SHOTS[first]; b = SHOTS[second]; part = k; },
    choose: id => models.valley.choose(id),
    /** Screen position of a tank, for its label. */
    locate(id) {
      const s = models.valley.spots[id];
      point.set(s.x, s.level + .1, s.z).project(camera);
      return { x: (point.x + 1) / 2 * width, y: (1 - point.y) / 2 * high };
    },
  };
}
