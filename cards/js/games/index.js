import blackjack from './blackjack.js';
import holdem from './holdem.js';
import hearts from './hearts.js';
import crazy8 from './crazy8.js';
import president from './president.js';
import bs from './bs.js';
import rummy from './rummy.js';
import gofish from './gofish.js';
import golf from './golf.js';
import ohhell from './ohhell.js';
import scat from './scat.js';
import ninetynine from './ninetynine.js';
import open from './open.js';

export const GAMES = [blackjack, holdem, hearts, crazy8, president, bs, rummy, gofish, golf, ohhell, scat, ninetynine, open];
export const gameById = id => GAMES.find(g => g.id === id);
