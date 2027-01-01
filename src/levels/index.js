import suburbs from './suburbs.js';
import precinct from './precinct.js';
import canal from './canal.js';
import downtown from './downtown.js';
import highway from './highway.js';

export const LEVELS = [suburbs, precinct, canal, downtown, highway];

/** A fresh copy of a district, so hint and gust state never leaks between runs. */
export const loadLevel = (i) => structuredClone(LEVELS[i]);
