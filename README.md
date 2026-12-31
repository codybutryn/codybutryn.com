# codybutryn.com

The portfolio site of Cody Butryn — growth marketer, web designer, and founder,
Milwaukee, Wisconsin.

Four hand-coded static pages, plus two self-contained apps hosted alongside them.
No framework, no build step, no dependencies. Open any `.html` file in a browser
and it runs.

| File | What it is |
| --- | --- |
| `index.html` | The estimate — positioning, scope of work, five completed work orders, contact |
| `gallery.html` | The flat file — concepts, brand boards, ad creative, video |
| `resume.html` | The résumé — prints straight to PDF via the browser |
| `extras.html` | The schedule of extras — the two apps below, with links into them |
| `wild-card/` | [Wild Card](https://github.com/codybutryn/Wild-Card) — rules for 87 card games |
| `rewild/` | [ReWild](https://github.com/codybutryn/rewild) — native-planting field list |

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
token change must be applied to all four files in the same edit. `DESIGN.md`
documents this as a known maintenance constraint.

To add a piece to the gallery, copy a `.gcard` block in `gallery.html` and set its
image `src`, title, tag, and `data-cat` (`web` | `branding` | `ads` | `video`).

**Put the image in `assets/` — do not hotlink it.** An image loaded from someone
else's CDN is not backed up by this repository and disappears when that link
rots. Save it locally, size it to about 1200px wide and export JPEG at quality
~82; the gallery never displays larger than that, and the lightbox caps at
1000px.

### The hosted apps

`wild-card/` and `rewild/` are **copies**, not links — the files are served from
this domain, so each app works offline and installs to a home screen under
`codybutryn.com`. The trade is that they do not update themselves. When either
upstream repo changes, refresh the copy:

```bash
# Wild Card — only what the browser needs; its tools/ and tests stay upstream
git clone --depth 1 https://github.com/codybutryn/Wild-Card /tmp/wc
cp /tmp/wc/index.html /tmp/wc/sw.js /tmp/wc/manifest.webmanifest wild-card/
cp -r /tmp/wc/icons wild-card/

# ReWild
git clone --depth 1 https://github.com/codybutryn/rewild /tmp/rw
cp /tmp/rw/index.html rewild/
cp -r /tmp/rw/assets rewild/
```

Both apps use only relative paths, which is what lets them sit in a
subdirectory. Wild Card registers a service worker scoped to `./`, so it caches
`/wild-card/` only and never touches the rest of the site. After updating it,
bump `CACHE` in `wild-card/sw.js` or returning visitors keep the old copy.

## License

Code is available for reference. Content, imagery, and the Cody Butryn identity
are not licensed for reuse.
