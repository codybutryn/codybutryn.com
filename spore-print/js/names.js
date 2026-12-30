// Field-guide names, worked out from the design itself. Same mushroom, same name.
const GENUS = ['Bottonia', 'Parasolla', 'Campanella', 'Pileomaga', 'Pulvinula'], KIND = { buddy: 'minuta', planter: 'hortensis', tower: 'aleatoria' };
const FIRST = ['Dapper', 'Drowsy', 'Speckled', 'Lanky', 'Portly', 'Northwoods', 'Backyard', 'Midnight', 'Buttered', 'Crooked', 'Humble', 'Velvet', 'Rusty', 'Mossy', 'Thrifty', 'Bashful', 'Gallant', 'Rainy-day', 'Smoky', 'Sunday'];
const LAST = [['button', 'dumpling', 'thimble', 'pebble'], ['parasol', 'umbrella', 'dinner plate', 'sunhat'], ['bell', 'bonnet', 'lampshade', 'ladle'], ['witch hat', 'wizard', 'steeple', 'nightcap'], ['cushion', 'ottoman', 'pancake', 'drum']];
export function nameOf(d) {
  const h = [d.cap, d.capW, d.capH, d.stemW, d.stemH, d.spots, d.seed, d.face].reduce((a, v) => (a * 31 + v * 7) >>> 0, 7);
  const first = d.capH > d.capW * 0.8 ? 'Lanky' : d.belly > 20 ? 'Portly' : d.face === 2 ? 'Drowsy' : d.spots > 14 ? 'Speckled' : FIRST[h % FIRST.length];
  return { name: `${first} ${LAST[d.cap][(h >>> 5) % 4]}`, latin: `${GENUS[d.cap]} ${KIND[d.kind]}` };
}
