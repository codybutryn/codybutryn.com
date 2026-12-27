# codybutryn.com

The portfolio site of Cody Butryn — growth marketer, web designer, and founder,
Milwaukee, Wisconsin.

Hand-coded static pages. No framework, no build step, no dependencies.
Open any `.html` file in a browser and it runs.

| File | What it is |
| --- | --- |
| `index.html` | The estimate — positioning, scope of work, five completed work orders, contact |
| `gallery.html` | The flat file — concepts, brand boards, ad creative, video |
| `resume.html` | The résumé — prints straight to PDF via the browser |
| `projects.html` | Extras: personal projects, linked from the Extras tab |
| `lastferry/` | Last Ferry, a co-op survival game |
| `recipes/` | Crisper, a vegetarian and vegan recipe finder |
| `cards/` | Deal Me In, twelve card games and an open table for up to 12 people |

## The design

The site is built as a contractor's carbonless estimate form: printed carbon-blue
rules and caps labels, typed Courier fill-ins, one red stamp ink carrying every
state. Proof arrives as line items and stamped totals rather than as a case-study
scroll — the argument being that the audience already signs this piece of paper.

The full system — tokens, type ramp, elevation rules, component grammar — is
recorded in [DESIGN.md](DESIGN.md), derived from the shipped code rather than from
intentions. Product truth lives in [PRODUCT.md](PRODUCT.md).

Both were produced with [Impeccable](https://github.com/pbakaus/impeccable).

## Running it locally

No install needed — open `index.html` directly. To serve it over HTTP instead
(needed if you want to test the print path or check headers):

```bash
npx http-server -p 8317 -c-1
```

## Deployment

Deployed on Cloudflare Pages, built from this repository's default branch.
There is no build command and no output directory — Pages serves the repo root
as-is. `_headers` sets security headers and asset caching.

## Editing

Each page carries its own `<style>` block; there is no shared stylesheet, so a
token change must be applied to all three files in the same edit. `DESIGN.md`
documents this as a known maintenance constraint.

To add a piece to the gallery, copy a `.gcard` block in `gallery.html` and set its
image `src`, title, tag, and `data-cat` (`web` | `branding` | `ads` | `video`).

## Deal Me In (`cards/`)

There's no game server. The host's browser runs the table: it shuffles, checks
every move, plays the empty seats, and sends each person only the cards they're
allowed to see. Browsers connect to each other over WebRTC, introduced by
PeerJS's free public service (the library is in `cards/vendor/`). The list of open
tables is kept by whichever visitor got there first and passes along when they leave.

| Path | What it does |
| --- | --- |
| `cards/js/games/` | One file per game: the rules, what each seat can see, and how the house plays it |
| `cards/js/room.js` | Seats, turn clock, house players, reconnecting |
| `cards/js/net.js` | Connections and the open-table list |
| `cards/js/app.js` | Everything on screen |

To add a game, copy one of the files in `cards/js/games/` and list it in
`index.js`. Then run the simulator, which plays every game at every table size:

```bash
node cards/test.mjs 4
```

## Crisper (`recipes/`)

The search runs entirely in the browser over `recipes/data/index.json`. Ingredients
(and methods, where the licence allows) load from `recipes/data/d/` when a recipe is
opened. There is no server and no API key.

| Source | What's used |
| --- | --- |
| [Food.com dataset](https://www.kaggle.com/datasets/irkaal/foodcom-recipes-and-reviews) | Names, times, ingredient names and photo links. Amounts and steps stay on Food.com, which each recipe links to |
| [public-domain-recipes](https://github.com/ronaldl29/public-domain-recipes), [based.cooking](https://github.com/LukeSmithxyz/based.cooking) | Whole recipes and photos (public domain) |
| [tastyR Allrecipes set](https://github.com/rfordatascience/tidytuesday/tree/main/data/2025/2025-09-16) | Air fryer, pressure cooker, slow cooker and rice cooker recipes, linked to Allrecipes |

`recipes/tools/tagger.py` works out diet, appliances, ingredients and zero-waste from
each recipe's own text. `recipes/tools/build.py` picks the recipes and writes the data.
To hide one recipe or one photo, add its id (the part after `#` in its link) to
`recipes/tools/hide.txt` or `recipes/tools/hide-photo.txt` and rebuild:

```bash
pip install pyarrow pillow
python3 recipes/tools/build.py --pd public-domain-recipes --pd based.cooking --foodcom recipes.parquet --allrecipes all_recipes.csv
```

## License

Code is available for reference. Content, imagery, and the Cody Butryn identity
are not licensed for reuse.
