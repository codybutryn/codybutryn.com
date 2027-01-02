# codybutryn.com

The portfolio site of Cody Butryn — growth marketer, web designer, and founder,
Milwaukee, Wisconsin.

Hand-coded static pages. No framework, no build step, no dependencies.
Open any `.html` file in a browser and it runs.

| File | What it is |
| --- | --- |
| `index.html` | "I need a website": the offer, results, five projects, process, contact |
| `hiring.html` | "I'm hiring": experience, skills and education for employers |
| `resume.html` | The full résumé. Prints to a clean two-page PDF |
| `gallery.html` | Concepts, brand boards, ad creative and video |
| `projects.html` | Personal projects, linking to the shop and the nine apps below |
| `shop.html` | 3D print files, sold through Etsy. Each set says "Not on sale yet" until its listing is live; the comment beside it holds the button to swap in. The Sports and Smiski sections each have one "not on sale" line for all their designs |
| `site.css` | The styles for those six pages |
| `lastferry/` | Last Ferry, a co-op survival game |
| `recipes/` | Crisper, a vegetarian and vegan recipe finder |
| `cards/` | Deal Me In, twelve card games and an open table for up to 12 people |
| `wild-card/` | Wild Card, the rules to 87 card games. Copied from [codybutryn/Wild-Card](https://github.com/codybutryn/Wild-Card) |
| `ember-oat/` | Ember & Oat, a 3D coffee shop to leave on in the background |
| `supper-club/` | Supper Club, five party games shown on a TV and played from phones |
| `spore-print/` | Spore Print, a mushroom designer that makes 3D print files |
| `first-contact/` | First Contact, an alien designer that makes 3D print files |
| `sports-3d/` | 3D viewer for the sports designs on the shop page |
| `personalize/` | Try your own words on the Caddie Tag or Ace Green in 3D. Preview only |
| `smiski-3d/` | The same viewer for the Smiski houses on the shop page |
| `rewild/` | ReWild, a native-plant yard planner. Copied from [codybutryn/rewild](https://github.com/codybutryn/rewild) |

## The design

"Two doors": a rail on the left stays the same on every page and asks why the
visitor came. The page beside it answers. Details are in [DESIGN.md](DESIGN.md);
audience and facts are in [PRODUCT.md](PRODUCT.md).

## Running it locally

No install needed — open `index.html` directly. To serve it over HTTP instead
(needed if you want to test the print path or check headers):

```bash
npx http-server -p 8317 -c-1
```

## Deployment

Served by Cloudflare as static files from the repo root, with no build command.
`_headers` sets security headers and image caching. `.assetsignore` lists files that
stay in the repo but are not served on the website.

## Editing

Colors, type and layout live in `site.css`. The rail and footer are repeated in each
page, so a change to either goes in all five files.

Images in `assets/` are cached for a year, so give a changed image a new file name.

Keep `resume.html` at the same address with its text inside `<main>`. Another tool
reads it.

To add a piece to the gallery, copy an `<article>` in `gallery.html` and change its
image, title, line of text and `data-cat` (`web`, `branding`, `ads` or `video`).

## Things that change daily

Supper Club, Crisper, Deal Me In, Spore Print, First Contact and Last Ferry each have one new thing a day,
worked out from the date, so there is nothing to update. Saved recipes, streaks, stamps and
records live in the visitor's own browser (`localStorage`) and are never sent anywhere.

## Ember & Oat (`ember-oat/`)

Plain modules with no build step; three.js loads from jsDelivr. Stations and songs are the
`STATIONS` list in `js/audio.js` (file, title, artist, volume), and the Settle in scenes and
camera views are in `js/settle.js`. Songs load whole rather than streaming, because the site's
host doesn't answer range requests and Safari needs those to stream, so keep each one under
about 6 MB. Every song is CC0 or CC BY 4.0; the credits at the bottom of the Radio panel
are required for the CC BY ones, so update them when you change a song.

## Supper Club (`supper-club/`)

One page plays both parts: the TV that hosts and the phones that join. They connect straight
to each other with PeerJS (shared with Deal Me In, in `cards/vendor/`), so there is no server
to run. Prompts are in `js/prompts.js`, Fish Story facts in `js/facts.js`, trivia in
`js/trivia.js`: add a line to add a question. Games are in `js/games.js`.

## Spore Print (`spore-print/`)

Designs become solids in `js/shape.js` using manifold-3d, and `js/files.js` writes STL and 3MF;
both run in the browser. three.js and manifold-3d load from jsDelivr. Sizes and limits are
`RANGES` in `js/shape.js`, set so every piece fits a 180 × 180 mm bed. To stop offering free
files, set `FREE_FILES` to `false` at the top of `js/main.js`; designing and sharing still work.

## Sports designs in 3D (`sports-3d/`)

Opens one design at a time, such as `/sports-3d/#tee-rex`. Names, descriptions and pictures are read from the
sports section of `shop.html`. To add a design, give its card a link to `sports-3d/#name` and add
`models/name.json`, a simplified preview. Never put the print files there: visitors can save anything the page loads.

## Personalize a golf gift (`personalize/`)

Visitors type words and see them on the Caddie Tag or Ace Green. It uses the 3D view in `sports-3d/stage.js`, so a change
there changes all three 3D pages. Letter positions, sizes and limits are in `DESIGNS` in `main.js`, in millimeters, and match
the print designs. Letters are Poppins Bold (`poppins-bold.json`, capitals and signs only; license in `OFL.txt`), the same
font the print designs use. It makes no print files. `models/` holds simplified previews with the sample words removed.

## Smiski houses in 3D (`smiski-3d/`)

Opens one house at a time, such as `/smiski-3d/#shag-pad`. It has its own `index.html` and `models/`, and uses the script
and styles in `sports-3d/`, so a change there changes both. The `data-` values on `<body>` say which section of `shop.html` to read.
Add a house the same way as a sports design, in the `#smiski` section.

## First Contact (`first-contact/`)

Built the same way as Spore Print, with its own `js/shape.js`. Bodies are lists of heights and
widths in `BODIES`, options are in `LISTS`, and sizes are in `RANGES` and `COMMON`. Shapes are
held to about 45 degrees of overhang so they print without supports; keep to that when adding one.
Add new options to the end of a list, because share links store each option by its number.

## Wild Card and ReWild (`wild-card/`, `rewild/`)

These are copies, so they don't update by themselves. To refresh one, copy over it from
its own repository:

- Wild Card: `index.html`, `sw.js`, `manifest.webmanifest` and `icons/`
- ReWild: `index.html` and `assets/`

After updating Wild Card, raise the number in `CACHE` in `wild-card/sw.js`. When it does,
it clears every offline cache on codybutryn.com, not only its own. No other app here uses
one today; if one ever does, limit that step to names starting with `deck-rules-`.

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
