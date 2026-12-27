#!/usr/bin/env python3
"""Turns recipe collections into the files the page reads.

  python3 build.py --pd DIR [--pd DIR] [--foodcom FILE.csv|.parquet] [--allrecipes FILE.csv] [--max 10000]

Writes ../data/index.json (everything the search needs) and ../data/d/N.json
(ingredient lines and, where the licence allows it, the method).
"""
import argparse, csv, glob, html, json, os, pickle, re, shutil, sys, unicodedata

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from tagger import APPLIANCES, STAPLES, STAPLE_KEYS, appliances, diet, ingredient, minutes, zero_waste

OUT = os.path.join(HERE, "..", "data")
IMG = os.path.join(HERE, "..", "img")
SHARD = 200


def tidy(s):
    s = html.unescape(s or "")
    s = re.sub(r"\[([^\]]*)\]\([^)]*\)", r"\1", s)
    s = re.sub(r"!\[[^\]]*\]\([^)]*\)|[*`]|<[^>]+>|^#+\s*", "", s)
    return re.sub(r"\s+", " ", s).strip()


def public_domain(dirs):
    """Hugo markdown from public-domain-recipes and based.cooking. Both are Unlicensed, photos included."""
    seen = set()
    for d in dirs:
        site = "publicdomainrecipes.com" if "public-domain" in d else "based.cooking"
        for f in sorted(glob.glob(os.path.join(d, "content", "*.md"))):
            slug = re.sub(r"[^a-z0-9]+", "-", os.path.basename(f)[:-3].lower()).strip("-")
            raw = open(f, encoding="utf-8").read()
            m = re.match(r"---\n(.*?)\n---\n(.*)", raw, re.S)
            if not m or slug == "index":
                continue
            head, body = m.groups()
            title = re.search(r'^title:\s*"?(.*?)"?\s*$', head, re.M)
            title = tidy(title.group(1)).strip("'\"") if title else ""
            norm = re.sub(r"\W", "", title.lower())
            if not title or norm in seen:
                continue
            tags = " ".join(re.findall(r"^tags:\s*(.*)$", head, re.M))
            if re.search(r"\b(meat|beef|chicken|pork|fish|seafood|lamb|bacon|turkey)\b", tags, re.I):
                continue
            parts = re.split(r"^#+\s*(.+?)\s*$", body, flags=re.M)
            intro, ings, steps = parts[0], [], []
            sect = None
            for h, t in zip(parts[1::2], parts[2::2]):
                if re.search(r"ingredient", h, re.I):
                    sect = ings
                elif re.search(r"direction|instruction|method|preparation|steps", h, re.I):
                    sect = steps
                elif re.search(r"note|tip|variation|contribut|nutrition|history", h, re.I):
                    sect = None
                if sect is ings:
                    ings += [tidy(x) for x in re.findall(r"^\s*[-*+]\s+(.+)$", t, re.M)]
                elif sect is steps:
                    got = [tidy(x) for x in re.findall(r"^\s*(?:\d+[.)]|[-*+])\s+(.+(?:\n(?!\s*(?:\d+[.)]|[-*+])\s).+)*)", t, re.M)]
                    steps += [x for x in (got or [tidy(p) for p in t.split("\n\n")]) if x]
            if len(ings) < 2 or not steps:
                continue
            prep = re.search(r"prep\w*(?:\s*time)?\s*:\s*(.+)", intro, re.I)
            cook = re.search(r"cook\w*(?:\s*time)?\s*:\s*(.+)", intro, re.I)
            serv = re.search(r"serv\w*\s*:\s*(.+)", intro, re.I)
            img = re.search(r"!\[[^\]]*\]\(/?(pix/[^)\s]+)\)", raw)
            img = os.path.join(d, "static", img.group(1)) if img else None
            who = re.search(r'^author:\s*"?(.*?)"?\s*$', head, re.M)
            seen.add(norm)
            yield dict(id=slug, title=title, ings=ings, steps=steps, prep=minutes(prep.group(1)) if prep else None, cook=minutes(cook.group(1)) if cook else None,
                       serves=tidy(serv.group(1))[:24] if serv else "", imgfile=img if img and os.path.exists(img) else None, by=(who.group(1).replace("-", " ").title() if who else ""),
                       src=site, url="https://%s/%s/" % (site, os.path.basename(f)[:-3]), method=True, score=1e9)


def r_list(v):
    """R's c("a", "b"), a parquet list, or a plain string → list of strings."""
    if v is None:
        return []
    if not isinstance(v, str):
        return [str(x) for x in v if x is not None]
    if v in ("character(0)", "NA", ""):
        return []
    got = re.findall(r'"((?:[^"\\]|\\.)*)"', v)
    return [g.replace('\\"', '"').replace("\\r\\n", " ").replace("\\n", " ") for g in got] if got else [v]


# Food.com files drain cleaner and dog biscuits alongside dinner.
NOT_FOOD = re.compile(r"\b(?:cleaners?|declogger|disinfect\w*|deterg\w*|(?:wood|furniture|floor|silver|brass|shoe) \w*\s?polish|remed(?:y|ies)|cough|medicine|facial|hair (?:mask|condition\w*|rinse)|face mask|(?:sugar|salt|body|foot|exfoliating)\W+(?:\(?or \w+\)? )?scrub|scrub$|"
                      r"dogs? (?:treats?|biscuits?|cookies|food|cake)|for dogs|doggie|doggy|cat (?:treats?|food)|(?:hummingbird|bird) (?:food|feed\w*|nectar|suet)|suet|potpourri|ornaments?|salt dough|play ?-?dough|playdoh|non-?food|not food|non-?edible|inedible|mirrors|hood filters|pots (?:&|and) pans|insects?|mosquito|"
                      r"repellent|soap|shampoo|lotion|air freshener|deodorant|oatmeal bath|bubble bath|bath (?:salts|bombs?)|lip balm|weed killer|ant (?:killer|bait|trap)|finger ?paints?|glue|paste for (?:crafts|kids)|slime\b(?! detox))\b", re.I)
NOT_FOOD_CAT = {"Household Cleaner", "Bath/Beauty", "Homeopathy/Remedies", "Pet Food"}
MEAT_CAT = re.compile(r"chicken|poultry|\bmeat\b|pork|\bham\b|beef|lamb|veal|turkey|duck|bass|oyster|shrimp|crab|lobster|tuna|fish|salmon|tilapia|trout|catfish|halibut|mussels|squid|clam|venison|\belk\b|bear\b|goose|rabbit|liver|moose|deer|gelatin|crawfish|roast beef|steak|orange roughy|perch|whitefish|mahi|scallop|meatball|meatloaf|quail|pheasant|wild game", re.I)


def foodcom(path):
    if path.endswith(".parquet"):
        import pyarrow.parquet as pq
        rows = (r for b in pq.ParquetFile(path).iter_batches(5000) for r in b.to_pylist())
    else:
        csv.field_size_limit(1 << 30)
        rows = csv.DictReader(open(path, encoding="utf-8", newline=""))
    for r in rows:
        imgs = [u for u in r_list(r.get("Images")) if u.startswith("http")]
        if not imgs and not re.search(r"air[- ]?fr|slow[- ]?cook|crock|pressure cook|instant pot|rice cooker|toaster|panini|dehydrat|microwav|waffle|ice cream m|grill", r["Name"] + str(r.get("RecipeInstructions")), re.I):
            continue
        parts = r_list(r.get("RecipeIngredientParts"))
        qty = r.get("RecipeIngredientQuantities")
        qty = len(qty) if isinstance(qty, list) else len(re.findall(r'"(?:[^"\\\\]|\\\\.)*"|\bNA\b', str(qty)))
        if qty > len(parts):
            continue     # the set lost an ingredient's name, and it's often the main one
        cat = str(r.get("RecipeCategory") or "")
        tags = {cat, *r_list(r.get("Keywords"))}
        if tags & NOT_FOOD_CAT or NOT_FOOD.search(html.unescape(r["Name"] or "")):
            continue
        if any(MEAT_CAT.search(t) for t in tags) and not re.search(r"vegan|vegetarian|veggie|tofu|seitan|tempeh|meatless|mock", r["Name"], re.I):
            continue
        if "Beverage" in cat and re.search(r"vodka|\brum\b|tequila|liqueur|gin\b|whisk|bourbon|brandy|schnapps|kahlua|triple sec|vermouth|champagne|amaretto|baileys", " ".join(parts), re.I):
            continue     # cocktails would swamp the no-cook results
        prep, cook, total = minutes(r.get("PrepTime")), minutes(r.get("CookTime")), minutes(r.get("TotalTime"))
        if cook is None and prep is not None and total == prep:
            cook = 0
        if prep is None or cook is None:
            continue
        rid = int(float(r["RecipeId"]))
        name = tidy(r["Name"])
        n = float(r.get("ReviewCount") or 0) if r.get("ReviewCount") not in ("NA", None) else 0
        star = float(r.get("AggregatedRating") or 0) if r.get("AggregatedRating") not in ("NA", None) else 0
        yield dict(id="f%d" % rid, title=name, ings=list(dict.fromkeys(tidy(x) for x in parts)), steps=[tidy(x) for x in r_list(r.get("RecipeInstructions"))],
                   prep=prep, cook=cook, serves=str(int(float(r["RecipeServings"]))) if r.get("RecipeServings") not in (None, "NA", "") else "",
                   img=imgs[0] if imgs else None, by=tidy(r.get("AuthorName")), src="Food.com", url="https://www.food.com/recipe/%s-%d" % (re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-"), rid),
                   method=False, sweet=bool(re.search(r"dessert|cookie|cake|candy|\\bpie|\\bbars?\\b|sweet|bread|scone|muffin|jell|sauce|spread|beverage|frozen|gelatin|tart|pudding|condiment|dressing", cat, re.I)), score=(star - 3.2) * (n ** 0.5) + (1 if n else 0))


def allrecipes(path):
    """The tastyR set has no method, so only recipes that name their appliance in the title are used."""
    named = [(r"\bair[- ]?fr(?:yer|ied)\b", "air-fryer"), (r"\binstant[- ]pot\b|\bpressure cooker\b", "pressure-cooker"), (r"\bslow[- ]cooker\b|\bcrock ?pot\b", "slow-cooker"), (r"\brice cooker\b", "rice-cooker")]
    for r in csv.DictReader(open(path, encoding="utf-8", newline="")):
        need = [[k] for rx, k in named if re.search(rx, r["name"], re.I)]
        num = lambda v: int(float(v)) if v not in ("NA", "", None) else None
        prep, cook, total = num(r["prep_time"]), num(r["cook_time"]), num(r["total_time"])
        if len(need) != 1 or prep is None or not cook:
            continue
        # "1 cup flour, 2 eggs, beaten" → a new ingredient starts at an amount
        ings = [x.strip() for x in re.split(r",\s+(?=[\d¼½¾⅓⅔⅛⅜⅝⅞])", r["ingredients"])]
        rid = re.search(r"/(\d+)/|-(\d+)/?$", r["url"])
        star, n = float(r["avg_rating"]) if r["avg_rating"] not in ("NA", "") else 0, num(r["total_ratings"]) or 0
        yield dict(id="a%s" % (rid.group(1) or rid.group(2)), title=tidy(r["name"]), ings=[tidy(x) for x in ings], steps=[], prep=prep, cook=cook, serves=r["servings"] if r["servings"] != "NA" else "", img=None,
                   by=tidy(r["author"]), src="Allrecipes", url=r["url"], method=False, need=need, score=(star - 3.2) * (n ** 0.5))


RARE = {"air-fryer", "slow-cooker", "pressure-cooker", "rice-cooker", "toaster", "sandwich-press", "dehydrator", "microwave", "waffle-iron", "ice-cream-maker", "grill"}


def classify(r):
    """Adds the labels, or says why the recipe can't be used. → (recipe, None) or (None, reason)"""
    if len(r["ings"]) < 2 or not (r["steps"] or r.get("need")):
        return None, "incomplete"
    d = diet(r["title"], r["ings"], r["steps"], strict=not r["method"])
    if not d:
        return None, "has meat, fish or gelatin"
    need = r.get("need") or appliances(r["title"], r["steps"], r["ings"])
    if need is None:
        return None, "doesn't say what to cook on"
    if not need and (r["cook"] or 0) > 0 and not r["method"]:
        return None, "cook time but no appliance"
    if (r["prep"] or 0) > 4320 or (r["cook"] or 0) > 1440:
        return None, "implausible time"
    if not (r["method"] or r.get("img")) and not any(RARE.issuperset(o) for o in need):
        return None, "no photo"
    if r["cook"] == 0 and any(not {"blender", "food-processor", "mixer", "ice-cream-maker"} & set(o) for o in need):
        r["cook"] = None     # a stove or oven recipe with "0" just wasn't timed
    keys = []
    for line in r["ings"]:
        k, _ = ingredient(line)
        if k and k not in keys:
            keys.append(k)
    if not keys:
        return None, "no ingredients recognised"
    r.update(diet=d, need=need, keys=keys, zero=zero_waste(r["title"], r["ings"], r["steps"], keys))
    if not r["method"]:
        r["steps"] = []
    return r, None


def label(a):
    from multiprocessing import Pool
    rows, dropped = [], {}
    with Pool() as pool:
        for src in (public_domain(a.pd), foodcom(a.foodcom) if a.foodcom else (), allrecipes(a.allrecipes) if a.allrecipes else ()):
            for r, why in pool.imap(classify, src, chunksize=100):
                if r:
                    rows.append(r)
                else:
                    dropped[why] = dropped.get(why, 0) + 1
    return rows, dropped


def ids(name):
    """Ids from a hand-kept list, one per line. Anything after the id is a note."""
    p = os.path.join(HERE, name)
    return {l.split()[0] for l in open(p, encoding="utf-8") if l.strip() and l[0] != "#"} if os.path.exists(p) else set()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--pd", action="append", default=[])
    ap.add_argument("--foodcom")
    ap.add_argument("--allrecipes")
    ap.add_argument("--cache", help="keep the labelled recipes here, to re-pick quickly without re-reading")
    ap.add_argument("--max", type=int, default=10000)
    a = ap.parse_args()

    if a.cache and os.path.exists(a.cache):
        rows, dropped = pickle.load(open(a.cache, "rb"))
    else:
        rows, dropped = label(a)
        if a.cache:
            pickle.dump((rows, dropped), open(a.cache, "wb"))

    hide, nophoto = ids("hide.txt"), ids("hide-photo.txt")
    rows = [r for r in rows if r["id"] not in hide]
    for r in rows:
        if r["id"] in nophoto:
            r["img"] = None
    rows.sort(key=lambda r: -r["score"])
    # Our own full-method recipes always make the cut. Those with a photo are spread through the
    # first few hundred so the opening screen is a mix; those without go last.
    own = [r for r in rows if r["method"]]
    shown, bare = [r for r in own if r.get("imgfile")], [r for r in own if not r.get("imgfile")]
    rest = [r for r in rows if not r["method"]]
    if rest:
        # Rare appliances keep every recipe we have, or an air fryer owner would see almost nothing.
        # Ones with photos all stay; ones without only top an appliance up to 150.
        rare, count = [], {}
        for r in sorted(rest, key=lambda r: not r["img"]):
            mine = [k for o in r["need"] for k in o if k in RARE - {"microwave", "grill"}]
            if mine and (r["img"] or min(count.get(k, 0) for k in mine) < 150):
                rare.append(r)
                for k in mine:
                    count[k] = count.get(k, 0) + 1
        # So does everything that uses up leftovers.
        taken = {r["id"] for r in rare}
        rare += [r for r in rest if r["id"] not in taken and r["img"] and r["zero"] not in (None, "loose")]
        taken = {r["id"] for r in rare}
        # Baking is the most reviewed thing on any recipe site. Hold sweets, breads and sauces to a third.
        pool, room = [r for r in rest if r["id"] not in taken], a.max - len(rare) - len(own)
        meals = [r for r in pool if not r.get("sweet")][:room * 2 // 3]
        rest = sorted(meals + [r for r in pool if r.get("sweet")][:room - len(meals)] + rare, key=lambda r: -r["score"] + (0 if r["img"] else 6))
        lists = [r for r in rest if not r.get("sweet")], [r for r in rest if r.get("sweet")]
        rest = []
        while any(lists):
            rest += lists[0][:2] + lists[1][:1]
            del lists[0][:2], lists[1][:1]
        for n, r in enumerate(shown):
            rest.insert(min(len(rest), 3 + n * 9), r)
        rows = rest
    seen, keep = set(), []
    for r in rows:
        n = re.sub(r"\W", "", unicodedata.normalize("NFKD", r["title"].lower()))
        if n in seen:
            continue
        seen.add(n)
        keep.append(r)
    if rest:
        keep = keep[:a.max - len(bare)] + bare

    vocab, vid = [], {}
    for k in STAPLE_KEYS:
        vid[k] = len(vocab)
        vocab.append(k)
    zlabels, needs, srcs = ["loose"], [], []

    def intern(lst, v):
        if v not in lst:
            lst.append(v)
        return lst.index(v)

    shutil.rmtree(OUT, ignore_errors=True)
    os.makedirs(os.path.join(OUT, "d"))
    os.makedirs(IMG, exist_ok=True)
    index, shard = [], []
    for i, r in enumerate(keep):
        own_ids = []
        for k in r["keys"]:
            if k not in vid:
                vid[k] = len(vocab)
                vocab.append(k)
            own_ids.append(vid[k])
        img = r.get("img") or ""
        if r.get("imgfile"):
            img = r["id"] + ".webp"
            dst = os.path.join(IMG, img)
            if not os.path.exists(dst):
                from PIL import Image
                im = Image.open(r["imgfile"]).convert("RGB")
                im.thumbnail((800, 800))
                im.save(dst, "WEBP", quality=74, method=6)
        else:
            img = re.sub(r"^https?://img\.sndimg\.com/food/image/upload/[^/]+/v1/img/recipes/", "~", img)
        need = [[APPLIANCES.index(x) for x in o] for o in sorted(r["need"], key=lambda o: APPLIANCES.index(o[0]))]
        index.append([r["id"], r["title"], img, r["prep"], r["cook"], intern(needs, need), own_ids, 1 if r["diet"] == "vegan" else 0,
                      intern(zlabels, r["zero"]) + 1 if r["zero"] else 0, intern(srcs, r["src"])])
        lines = []
        for line in r["ings"]:
            k, _ = ingredient(line)
            lines.append([line, vid[k] if k else -1])
        shard.append({"u": r["url"], "b": r["by"], "s": r["serves"], "i": lines, **({"m": r["steps"]} if r["method"] else {})})
        if len(shard) == SHARD or i == len(keep) - 1:
            json.dump(shard, open(os.path.join(OUT, "d", "%d.json" % (i // SHARD)), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
            shard = []
    json.dump({"shard": SHARD, "appliances": APPLIANCES, "staples": STAPLES, "vocab": vocab, "needs": needs, "zero": zlabels, "sources": srcs, "recipes": index},
              open(os.path.join(OUT, "index.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))

    print("kept", len(keep), "of", len(rows), "vegetarian;", "dropped:", dropped)
    print("vegan", sum(r["diet"] == "vegan" for r in keep), "zero-waste", sum(bool(r["zero"]) for r in keep), "with photo", sum(bool(x[2]) for x in index), "vocab", len(vocab))
    for ap_i, name in enumerate(APPLIANCES):
        print("  %-16s %d" % (name, sum(any(ap_i in o for o in needs[x[5]]) for x in index)))
    print("  %-16s %d" % ("nothing", sum(not needs[x[5]] for x in index)))
    print("index.json %.0f KB" % (os.path.getsize(os.path.join(OUT, "index.json")) / 1024))


if __name__ == "__main__":
    main()
