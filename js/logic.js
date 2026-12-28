// Pure functions with no page or 3D code, so they can be tested in Node.
import { TANKS, OUTLET } from './data.js';

export const FAMILIES = 8;
const byId = Object.fromEntries([...TANKS, OUTLET].map(t => [t.id, t]));
const clamp = v => Math.min(1, Math.max(0, v));

/** Every tank the water visits after leaving `id`, ending at Horiwila. */
export function route(id) {
  const path = [];
  for (let t = byId[byId[id].to]; t; t = byId[t.to]) path.push(t);
  return path;
}

export const feeders = id => TANKS.filter(t => t.to === id);

/** How many tanks lie above this one in its longest line. */
export const depth = id => Math.max(0, ...feeders(id).map(t => 1 + depth(t.id)));

/** How full a tank is (0 to 1) at `time` (0 to 1) of the rain. Upper tanks fill first. */
export function fillAt(id, time) {
  const steps = depth(OUTLET.id) + 1;
  return clamp((time * (steps + 1) - depth(id)) / 2);
}

/**
 * Who gets a crop when only the first `wetRows` rows below the tank can be watered.
 * Each family owns one row. When shared (bethma), the wet rows are divided equally.
 * Returns the number of wet plots for each family.
 */
export function harvest(wetRows, shared) {
  return Array.from({ length: FAMILIES }, (_, family) =>
    shared ? wetRows : family < wetRows ? FAMILIES : 0);
}

/** The family that farms a plot this season, or -1 when the plot stays dry. */
export const farmer = (row, column, wetRows, shared) =>
  row >= wetRows ? -1 : shared ? column : row;
