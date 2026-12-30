// What the two planets do differently, as data: how ground, water, leaves, stones and hides look, which things grow and which animals live there.
import {ID} from './system.js'
import * as eins from './shader.js'
import * as zwei from './zwei/shader.js'
import * as rasen1 from './rasen.js'
import * as rasen2 from './zwei/rasen.js'
import {ARTEN2} from './zwei/arten.js'
const s=ID===1?eins:zwei,r=ID===1?rasen1:rasen2
export const {GROUND,SEA,STROM,BILDER,WIND,HAUT}=s,ROCK=ID===1?eins.ROCK:zwei.FELS,SCHNEEHAUBE=ID===1?undefined:zwei.SCHNEEHAUBE,SCHEIBE=ID===1?eins.SCHEIBE:zwei.WIND,WEHEN2=ID===1?undefined:zwei.WEHEN
export const {RASEN,rasen}=r
export const EIGENE=ID===1?null:ARTEN2
