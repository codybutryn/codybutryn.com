"""Works out diet, appliances, ingredients and zero-waste from a recipe's own words.

Everything here is rules, not guesses about a dish from its name. When the text
doesn't say enough to be sure, the caller drops the recipe instead of mislabelling it.
"""
import re
from functools import lru_cache

I = re.I

# ── Diet ────────────────────────────────────────────────────────────────

# Phrases that contain an animal word but aren't one. Blanked before the checks below.
PLANT_BASED = re.compile(r"""
  (?:vegan|vegetarian|veggie|veg|plant[- ]based|meat(?:less|[- ]free)|soy|soya|tofu|tempeh|seitan|mock|faux|fake|imitation|dairy[- ]free|non[- ]?dairy|
     egg[- ]?free|eggless|quorn|morningstar|boca|gardein|beyond|impossible|smart|tofutti|daiya|lightlife|field\ roast|earth\ balance)
     (?:[- ](?:style|flavou?red|farms?|based|free|italian|ground|crumbled|smoked|breakfast|spicy|cream|sour|cheddar|mozzarella|parmesan|shredded|style))*
     [- ](?:beef|chicken|turkey|duck|bacon|ham|pepperoni|sausages?|chorizo|hot\ ?dogs?|burgers?|hamburgers?|patt(?:y|ies)|mince|meat(?:balls?)?|crumbles?|dogs?|links?|ribs?|tuna|fish(?:\ sauce)?|
        gelatine?|gelatin|marshmallows?|worcestershire(?:\ sauce)?|oyster\ sauce|butter|margarine|milk|cheese|cheddar|mozzarella|parmesan|cream(?:\ cheese)?|sour\ cream|yogh?urt|mayo(?:nnaise)?|mayonaise|
        egg(?:\ replacer|s)?|ice\ cream|chocolate(?:\ chips)?|whipped\ (?:cream|topping)|honey|pesto|stock|broth|bouillon|creamer|half-and-half|half\ and\ half|puff\ pastry|ricotta|feta)
  |(?:chicken|beef|turkey|duck|fish|ham|bacon|sausage)[- ](?:style|flavou?red|less|free)(?:\ (?:seitan|seasoning|veg\w*|tofu|substitute|crumbles|strips|broth|stock|bouillon|bits))?
  |chick'?n|chik'?n|chickenless|beefless|fishless|un-?chicken|not?[- ]chick\w*|fakin'?\ ?bacon|fakon|tofurk[ey]y?|facon
  |(?:chicken|beef|turkey|fish)\ (?:substitutes?|replacements?|alternatives?)
  |egg\ (?:replacer|replacement)s?|ener-g\w*|flax\ eggs?|chia\ eggs?
  |bacon\ (?:salt)|imitation\ bacon\ bits|bac-?o'?s?\b
  |beefsteak\ tomato\w*|beef\ tomato\w*|oyster\ mushrooms?|oyster\ crackers?|chicken\ of\ the\ woods|hen\ of\ the\ woods|lobster\ mushrooms?|duck\ sauce|plum\ sauce|
   goose\ ?berr\w+|cape\ gooseberr\w+|turkey\ red|hamburger\ (?:buns?|rolls?|dill|pickles?|relish)|hot\ ?dog\ (?:buns?|rolls?|relish)|burger\ buns?|sausage\ rolls?\ pastry|
   steak\ (?:fries|tomato\w*|sauce)|cauliflower\ steaks?|cabbage\ steaks?|portobello\ steaks?|mushroom\ steaks?|tofu\ steaks?|fish-shaped|graham|gingerbread\ m[ae]n|rib(?:s)?\ (?:celery|of\ celery)|celery\ ribs?|
   ribs?\ celery|kale\ ribs?|ribs?\ removed|ribs?\ and\ seeds|seeds?\ and\ ribs?|artichoke\ hearts?|hearts?\ of\ (?:palm|romaine|celery)|palm\ hearts?|romaine\ hearts?|celery\ hearts?|wishbone|liver\ friendly|swiss\ steak\ seasoning|montreal\ steak\ (?:seasoning|spice)|steak\ (?:seasoning|spice)|chicken\ fried\ (?:tofu|tempeh|seitan)|poultry\ seasoning|
   kidney\ beans?|red\ kidney|kidneys\ beans|crab\ ?apples?|sea\ salt|sea\ vegetables?|shellfish-free|crabapple\w*
""".replace("\n", ""), I | re.X)

MEAT = re.compile(r"""\b(?:
  meat(?!less|[- ]free)\w*|beef\w*|steaks?|veal|lamb|mutton|goat(?!s?(?:'s)?[- ]*(?:cheese|milk|chevre|feta|s'?\ cheese|s\ milk))|pork\w*|ham|hams|hamburger\w*|bacon\w*|pancetta|prosciutto|proscuitto|prosciutt\w+|salami|salame|pepperoni|sausages?|chorizo|kielbasa|bratwurst\w*|brats|wieners?|weiners?|
  frankfurters?|franks|hot\ ?dogs?|hotdogs?|bologna|mortadella|pastrami|spam|andouille|linguica|capicola|capocollo|soppressata|guanciale|speck|lardons?|lard|suet|tallow|drippings?|cracklings?|chicharr\w+|chicken\w*|hens?|turkey\w*|duck\w*|goose|quail|pheasant|poultry|
  venison|bison|buffalo\ meat|rabbit|hare|elk|moose|livers?|gizzards?|giblets?|kidneys?|tripe|sweetbreads?|oxtails?|tongue|brisket|ribs|spareribs?|short\ ribs?|sirloin|ribeye|rib-eye|chuck\ roast|pot\ roast|roast\ beef|ground\ (?:round|chuck|sirloin|meat)|mince(?!d|\ (?:garlic|onion|pie|the))|mincemeat|foie\ gras|pate|jerky|
  gelatine?|gelatin\w*|jell-?o|jello|marshmallows?|aspic|rennet|bone\ broth|bone\ marrow|consomme|au\ jus|demi-?glace|
  fish(?!less)\w*|anchov\w+|tuna|salmon|cod|codfish|halibut|tilapia|trout|catfish|snapper|haddock|mackerel|sardines?|herring|sole\ fillets?|flounder|grouper|mahi\S*|sea\ ?bass|swordfish|monkfish|perch|pike|walleye|orange\ roughy|whitefish|kippers?|eel|unagi|caviar|roe|tobiko|bonito|dashi|katsuobushi|surimi|lox|
  shrimps?|prawns?|crabs?|crabmeat|lobsters?|crawfish|crayfish|clams?|mussels?|oysters?|scallops|sea\ scallops?|bay\ scallops?|squid|calamari|octopus|shellfish|seafood|escargots?|snails?|frogs?\ legs?|alligator|cuttlefish|langoustines?|krill|
  rump|smelts?|(?:chuck|round|arm|eye|blade|loin|shoulder|crown|rib)\ roasts?|roasts\b|tenderloins?|sirloins?|loins?|shanks?|jowls?|hocks?|fatback|salt\ pork|carnitas|carne|barbacoa|bresaola|\w*wurst\w*|saveloys?|black\ pudding|haggis|pollock|turbot|barramundi|basa|arctic\ char|whiting|skate|sprats?|cockles?|conch|abalone|whelks?|belacan|sea\ urchin|ladyfish|scampi|crawdads?|squab|emu|ostrich|kangaroo|gyro|schmaltz|bovril|oxo|isinglass|fish\ ?cakes?|white\ fish|rib\ tips?|baby\ backs?|back\ ribs?|worcestershire|wor\w*sh(?:ire|ier|ishire)\w*|worcester\w*|tom\ ya?u?m\ kung|bolognese|caesar\ dressing|nam\ pla|nuoc\ (?:mam|cham)|lipton\ onion\ soup|onion\ soup\ mix|cream\ of\ (?:chicken|shrimp)\ soup|ox\ ?tail
)\b""".replace("\n", ""), I | re.X)

DAIRY_EGG_OK = re.compile(r"""
  (?:almond|soy|soya|soymilk|oat|rice|cashew|hemp|coconut|hazelnut|flax|pea|nut|plant|macadamia|sunflower|peanut|apple|pumpkin|sesame|cocoa|cacao|shea|vegan|seed|dairy-free|non-?dairy|earth\ balance|walnut|pecan|pistachio|wowbutter)
     (?:[- ](?:based|free|unsweetened|vanilla|plain|light|lite|whipped))*[- ]?(?:milks?|butters?|creams?|yogh?urts?|creamers?|cheeses?)
  |coconut\ (?:milk|cream)\ powder|cream\ of\ (?:coconut|tartar|wheat)|creme\ de\ \w+|creme\ of\ tartar|cream\ sherry|butter\ ?beans?|butternut\w*|butter\ ?lettuce|butter\ ?cup\ squash|buttercup|butter\ (?:flavou?red|flavou?r|extract|flavoring)\ ?(?:crisco|shortening|cooking\ spray|extract|flavoring)?|butterfly|bread\ and\ butter\ pickles?|
   milk\ ?weed|milk\ thistle|cream(?:ed|\ style|-style|y)\ corn|cream-style\ corn|creamy\ peanut\ butter|eggplants?|egg\ ?plants?|eggless|egg-free|nutritional\ yeast|jelly\ beans|honeydew\w*|honey\ ?crisp\ apples?|honeycrisp\w*|honey\ mushrooms?|cocoa\ butter|curd\ (?:tofu)|tofu\ curd|bean\ curd|creamed\ coconut|coconut\ creamed
""".replace("\n", ""), I | re.X)

DAIRY_EGG = re.compile(r"""\b(?:
  milk\w*|buttermilk|cream|creams|creamer|creme|creamy|butter\w*|ghee|cheese\w*|cheddar|mozzarella|mozarella|parmesan|parmigiano\S*|parmasan|romano|pecorino|asiago|feta|ricotta|gouda|gruyere|emmenthal\w*|brie|camembert|provolone|monterey\ jack|pepper\ ?jack|colby|havarti|fontina|manchego|mascarpone|gorgonzola|roquefort|stilton|chevre|goats?\ cheese|
  paneer|panir|halloumi|haloumi|velveeta|queso|cotija|boursin|neufchatel|quark|fromage|yogh?urts?|yoghourt|kefir|whey|casein|curds?|half-and-half|half\ and\ half|half\ &\ half|custard|pudding\ mix|cool\ whip|whipped\ topping|ice\ cream|gelato|sherbet|frozen\ yogurt|dulce\ de\ leche|caramels?|caramel\ sauce|toffee|butterscotch|
  eggs?|egg\w*|yolks?|mayo|mayonn?aise|miracle\ whip|aioli|hollandaise|meringue|ranch|blue\ cheese|alfredo|pesto|tzatziki|bearnaise|bechamel|nougat|brioche|challah|croissants?|ladyfingers?|lady\ fingers|pound\ cake|angel\ food|cake\ mix|brownie\ mix|yellow\ cake|sponge\ cake|biscuit\ mix|bisquick|pancake\ mix|pastry(?!\ (?:flour|brush|cutter|blender|bag))|pie\ (?:crusts?|shells?|dough)|crescent\ (?:rolls?|dinner)|refrigerated\ \w+|nutella|
  egg\ substitutes?|egg\ beaters|graham\w*|milk\ chocolate|white\ chocolate|chocolate\ bars?|snickers|m\ &\ m\S*|reese\S*|kit\ kat|honey|bee\ pollen|beeswax|royal\ jelly|wonton\ (?:wrappers?|skins?)|egg\ roll\ (?:wrappers?|skins?)|tortellini|ravioli|gnocchi|cream\ of\ \w+(?:\ soup)?|naan|cornbread(?:\ mix)?|jiffy
)\b""".replace("\n", ""), I | re.X)

# "chicken or vegetable broth": the vegetable option keeps it vegetarian.
VEG_OPTION = re.compile(r"\b(?:chicken|beef|fish|turkey|meat)(?:\s+(?:broth|stock|bouillon|cubes?))?\s*(?:\(?\s*(?:or|/)\s*(?:use\s+)?)(?:a\s+)?(?:vegetable|veggie|veg|vegetarian|vegan)\b[\w ]*"
                        r"|\b(?:vegetable|veggie|veg|vegetarian|vegan)\s*(?:broth|stock|bouillon|cubes?)?\s*\(?\s*(?:or|/)\s*(?:chicken|beef|fish|turkey|meat)(?:\s+(?:broth|stock|bouillon|cubes?))?", I)


@lru_cache(200000)
def _has_meat(line):
    return bool(MEAT.search(line) and MEAT.search(VEG_OPTION.sub(" ", PLANT_BASED.sub(" ", line))))


@lru_cache(200000)
def _has_dairy_or_egg(line):
    return bool(DAIRY_EGG.search(line) and DAIRY_EGG.search(DAIRY_EGG_OK.sub(" ", PLANT_BASED.sub(" ", line))))


_HARMLESS = re.compile(r"meat (?:mallet|tenderi[sz]er|grinder|thermometer)|(?:pan|the|any|wax) drippings?|snail[- ]shape\w*|ice[- ]?cream (?:maker|machine|freezer|churn|scoop|attachment)\w*|cream (?:together|the (?:sugar|margarine|shortening|vegan)|margarine|shortening|sugar)|cream(?:y|ed)\b|butter ?knife|butterfl\w+|cheese ?cloth|cheese grater|egg[- ](?:size|sized|shaped|ring|slicer)\w*|eggs?(?:shell)? cartons?|milky|serve (?:with|over|on)[^.]*", I)


def diet(title, ingredients, steps, strict=False):
    """Returns 'vegan', 'vegetarian' or None. strict: any mention in the title or method counts."""
    if strict:
        told = VEG_OPTION.sub(" ", PLANT_BASED.sub(" ", title + " . " + " ".join(steps)))
        if MEAT.search(re.sub(r"meat (?:mallet|tenderi[sz]er|grinder|thermometer)|tofu jerky|snail[- ]shape\w*|\bmince\b", " ", told, flags=I)):
            return None
        if any(re.search(r"\b(?:broth|stock|bouillon)\b", i, I) and not re.search(r"veg|mushroom|onion|miso|tomato|garlic|meatless|no-chicken|imitation", i, I) for i in ingredients):
            return None          # an unnamed broth is usually chicken
        if not re.search(r"\bvegan\b", title, I) and DAIRY_EGG.search(DAIRY_EGG_OK.sub(" ", _HARMLESS.sub(" ", told))):
            return None if any(_has_meat(i) for i in ingredients) else "vegetarian"
    if any(_has_meat(i) for i in ingredients):
        return None
    clean_title = PLANT_BASED.sub(" ", title)
    if MEAT.search(clean_title) and not re.search(r"\b(vegan|vegetarian|veg|veggie|meatless|mock|faux|tofu|tempeh|seitan|lentil|mushroom|no[- ]?meat)\b", title, I):
        return None
    # A method that puts in meat the ingredient list left out. Serving advice doesn't count.
    for s in steps:
        if not MEAT.search(s):
            continue
        s2 = VEG_OPTION.sub(" ", PLANT_BASED.sub(" ", s))
        m = MEAT.search(s2)
        if m and re.search(r"\b(?:add|stir in|brown|cook|place|combine|mix|layer|season|cut|slice|saute|fry)\b[^.]{0,40}\b(?:the |in |up )?(?:ground )?(?:%s)" % re.escape(m.group(0)), s2, I) \
           and not re.search(r"\b(?:serve|optional|if (?:desired|you)|or|instead|also|great|goes|side)\b", s2, I):
            return None
    if any(_has_dairy_or_egg(i) for i in ingredients):
        return "vegetarian"
    vt = DAIRY_EGG_OK.sub(" ", PLANT_BASED.sub(" ", title))
    if re.search(r"\b(cheese|cheesy|buttermilk|eggs?|omelet\w*|frittata|quiche|custard|honey|yogurt)\b", vt, I) and not re.search(r"\bvegan\b", title, I):
        return "vegetarian"
    st = DAIRY_EGG_OK.sub(" ", PLANT_BASED.sub(" ", " ".join(steps)))
    if re.search(r"\b(?:add|beat|whisk|stir in|melt|crack|with|in|the)\s+(?:the\s+|in\s+|melted\s+|some\s+)?(?:eggs?|egg whites?|egg yolks?|butter|milk|cream|cheese|sour cream|yogurt|honey|parmesan)\b", st, I):
        return "vegetarian"
    return "vegan"


# ── Appliances ──────────────────────────────────────────────────────────

APPLIANCES = ["stovetop", "oven", "microwave", "air-fryer", "blender", "food-processor", "grill", "slow-cooker", "pressure-cooker",
              "rice-cooker", "toaster", "mixer", "waffle-iron", "bread-machine", "sandwich-press", "ice-cream-maker", "dehydrator"]

_A = {
    "stovetop": r"stove\w*|skillets?|sauce ?pans?|frying ?pans?|fry(?:ing)? ?pan|saute pans?|sauté pans?|stock ?pots?|dutch oven|woks?|griddles?|grill pan|double boiler|hob|sauteé?s?|saut[eé](?:ed|ing)?|saut[eé]|stir[- ]?fry\w*|pan[- ]?fry\w*|"
                r"(?<!deep )(?<!air )(?<!-)\bfry\b|simmer\w*|(?:bring|brought|comes?|return|heat)[^.;]{0,30}\bboil\b|\bboil(?:ed|ing)?\b(?! ?eggs? pe)|(?:medium|low|high|gentle|moderate)[- ]?(?:low|high)? (?:heat|flame)|heat(?: \w+){0,5} (?:oil|butter|margarine)\b|in a (?:\w+ ){0,3}pot\b|"
                r"\bsteamer\b|popcorn popper",
    "oven": r"(?<!dutch )(?<!toaster )(?<!microwave )(?<!dutch-)\bovens?\b(?! ?(?:mitts?|gloves?))|\bbak(?:e|es|ed|ing)\b(?! ?(?:soda|powder|sheets?|dish\w*|pans?|trays?|paper|parchment|chocolate|potato\w*|apples?|beans?|tofu|chips))|\broast(?:ed|ing)?\b(?! ?(?:red|pepper|garlic|peanut|almond|cashew|nut|chil|tomato|in a (?:dry )?(?:pan|skillet)))|\bbroil(?:er|ed|ing)?\b",
    "microwave": r"microwav\w*",
    "air-fryer": r"air[- ]?fr(?:y|yer|yers|ied|ying)\b",
    "blender": r"(?<!pastry )\bblenders?\b|vitamix|blendtec|nutri-?bullet|\bblitz\w*|hand blender|stick blender",
    "food-processor": r"\bprocessors?\b|cuisinart|\bprocess until\b|\bpulse\b (?:until|the|a few|several|to)",
    "grill": r"(?<!panini )(?<!foreman )(?<!foreman® )(?:\bgrill(?:s|ed|ing)?\b(?! (?:pan|cheese))|\bbarbecue(?! sauce)\b|\bbarbeque(?! sauce)\b|\bbbq(?! sauce)\b|charcoal|hot coals)",
    "slow-cooker": r"slow[- ]?cookers?|crock[- ]?pots?",
    "pressure-cooker": r"pressure[- ]?cook\w*|insta(?:nt)?[- ]?pots?|\bIP\b",
    "rice-cooker": r"rice[- ]?(?:cooker|maker|steamer)s?",
    "toaster": r"\btoasters?\b(?: ovens?)?",
    "mixer": r"(?:electric|stand|hand[- ]?held|hand|standing|power|kitchen ?aid) (?:mixer|beaters?)|\bmixer\b|kitchen ?aid|(?:medium|high|low)[- ]?(?:high|low)? speed",
    "waffle-iron": r"waffle[- ]?(?:iron|maker|baker)s?|waffler",
    "bread-machine": r"bread[- ]?(?:machine|maker)s?|\babm\b",
    "sandwich-press": r"(?:panini|sandwich)[- ]?(?:press|maker|grill|iron|toaster)|(?:george )?foreman",
    "ice-cream-maker": r"ice[- ]?cream (?:maker|machine|freezer|churn)|sorbet maker|gelato maker",
    "dehydrator": r"dehydrat(?:or|ors|e|ed|ing)\b",
}
_ARX = {k: re.compile(v, I) for k, v in _A.items()}
_WEAK_STOVE = re.compile(r"^(?:simmer\w*|.*\bboil(?:ed|ing)?|.*(?:heat|flame)|saut\w*|in a .*pot)$", I)
_NEG = re.compile(r"(?:do not|don't|never|without|instead of|no need (?:to|for)|not) (?:\w+ ){0,3}$", I)
_HOT = re.compile(r"\b(?:cook(?:ed|ing)?|heat|hot|warm|melt|steam|toast(?:ed)?|scald|caramelize|deep[- ]?fr\w+|sear)\b", I)


def appliances(title, steps, ingredients=()):
    """Returns a list of requirements. Each is a set of appliances where any one will do.

    [] means nothing is needed; None means the method mentions cooking but not what with.
    """
    need = []

    def add(opts):
        opts = frozenset(opts)
        for i, o in enumerate(need):
            if o <= opts:          # already need something stricter
                return
            if opts <= o:
                need[i] = opts
                return
        need.append(opts)

    text = " . ".join(steps)
    special = [k for k in ("slow-cooker", "pressure-cooker", "rice-cooker", "bread-machine", "air-fryer", "microwave", "ice-cream-maker") if _ARX[k].search(text) or _ARX[k].search(title)]
    for sent in re.split(r"(?<=[.;!?])\s+|\n", text):
        hits = []
        for k, rx in _ARX.items():
            for m in rx.finditer(sent):
                if _NEG.search(sent[:m.start()]):
                    continue
                if k == "stovetop" and _WEAK_STOVE.match(m.group(0)) and (special or _ARX["grill"].search(sent) or _ARX["oven"].search(sent)):
                    # "simmer" in a slow cooker or "medium heat" on a grill isn't a stove
                    if [x for x in special if x != "microwave"] or _ARX["grill"].search(sent) or _ARX["microwave"].search(sent):
                        continue
                hits.append((m.start(), m.end(), k, m.group(0)))
        if re.search(r"\b(?:oven grill|grill (?:function|setting|element)|(?:under|beneath) (?:a |the )?(?:\w+ )?grill|preheated grill|preheat (?:the |your )?grill to (?:high|hot)|grill in the oven)\b", sent, I):
            hits = [(a, b, "oven" if k == "grill" else k, w) for a, b, k, w in hits]   # a UK grill is a broiler
        if any(h[2] == "blender" for h in hits):
            hits = [h for h in hits if not (h[2] == "mixer" and h[3].lower().endswith("speed"))]
        if re.search(r"\b(?:keep|stay|hold|kept)(?:ing)? (?:\w+ ){0,3}warm\b|\bto reheat\b|\bif (?:you )?(?:don't|do not|desired|using)\b", sent, I):
            hits = [h for h in hits if h[2] not in ("oven", "microwave")]
        if re.search(r"blender|vitamix", text, I):
            hits = [h for h in hits if not (h[2] == "food-processor" and re.match(r"process until|pulse", h[3], I))]
        hits.sort()
        out = [h for h in hits if not any(o is not h and o[0] <= h[0] and h[1] <= o[1] and (o[1] - o[0]) > (h[1] - h[0]) for o in hits)]
        groups = []
        for h in out:
            opts = {h[2]}
            if h[2] == "toaster" and "oven" in h[3].lower():
                opts.add("oven")
            if groups:
                gap = sent[groups[-1][1]:h[0]]
                if h[2] in groups[-1][0] or (re.search(r"\bor\b|/", gap, I) and len(gap) < 60 and not re.search(r"\b(?:minutes?|until|then|hours?)\b", gap, I)):
                    groups[-1] = (groups[-1][0] | opts, h[1])
                    continue
            groups.append((opts, h[1]))
        for opts, _ in groups:
            add(opts)
    for k in ("air-fryer", "slow-cooker", "pressure-cooker", "grill", "microwave", "bread-machine", "waffle-iron", "rice-cooker"):
        if _ARX[k].search(title) and not any(k in o for o in need):
            if k == "grill" and re.search(r"grilled cheese|grilled sandwich", title, I):
                continue
            add({k})
    if re.search(r"\bdeep[- ]?(?:fat )?fr(?:y|ied|yer|ying)\b", text, I) and not any("stovetop" in o or "air-fryer" in o for o in need):
        add({"stovetop"})
    if re.search(r"\bpur[eé]e\b(?! (?:and|the|with|into|to the|mixture))|\bblend until smooth", text, I) and not any(o & {"blender", "food-processor"} for o in need):
        add({"blender", "food-processor"})
    if re.search(r"\bsmoothies?\b", title, I) and not any(o & {"blender", "food-processor"} for o in need):
        add({"blender"})
    if not need and _HOT.search(text):
        return None
    return [sorted(o, key=APPLIANCES.index) for o in need]


# ── Ingredients ─────────────────────────────────────────────────────────

# The kitchen check-list. The first 20 show straight away, the rest behind "more".
STAPLES = [
    ("oil", "Cooking oil", "olive, vegetable, canola, sesame"), ("butter", "Butter", "dairy or vegan"), ("milk", "Plant milk", "almond, oat, soy; or dairy"),
    ("eggs", "Eggs", ""), ("flour", "Flour", "white, bread, whole wheat"), ("sugar", "Sugar", "white, brown, powdered"), ("rice", "Rice", "white, brown, basmati"),
    ("pasta", "Pasta or noodles", "any shape"), ("beans", "Beans", "black, kidney, chickpeas"), ("lentils", "Lentils", "red, green, split peas"),
    ("tomatoes", "Tomatoes", "fresh, canned, paste"), ("onions", "Onions", "any color, scallions, leeks"), ("garlic", "Garlic", ""), ("potatoes", "Potatoes", ""), ("carrots", "Carrots", ""),
    ("citrus", "Lemon or lime", ""), ("spices", "Dried spices", "and dried herbs"), ("broth", "Vegetable broth", "or cubes"), ("cheese", "Cheese", "dairy or vegan"), ("tofu", "Tofu", "or tempeh"),
    ("bread", "Bread", "loaf, rolls, crumbs"), ("oats", "Oats", ""), ("nuts", "Nuts or seeds", "any kind"), ("nut-butter", "Nut butter", "peanut, almond, tahini"), ("vinegar", "Vinegar", "any kind"),
    ("soy-sauce", "Soy sauce", "or tamari"), ("syrup", "Maple syrup", "agave or honey"), ("leavening", "Baking powder", "or baking soda"), ("yeast", "Yeast", ""), ("chocolate", "Chocolate", "or cocoa"),
    ("starch", "Cornstarch", "or other starch"), ("mustard", "Mustard", ""), ("coconut-milk", "Coconut milk", ""), ("yogurt", "Yogurt", "dairy or plant"), ("greens", "Leafy greens", "spinach, kale, lettuce"),
    ("peppers", "Peppers", "sweet or hot"), ("mushrooms", "Mushrooms", ""), ("herbs", "Fresh herbs", "basil, parsley, cilantro"), ("ginger", "Fresh ginger", ""), ("celery", "Celery", ""),
]
STAPLE_KEYS = [s[0] for s in STAPLES]

# First match wins. None = always assumed (salt, pepper, water). A string not in STAPLES = its own ingredient.
RULES = [(re.compile(p, I), k) for p, k in [
    (r"^(?:(?:\w+ )?salt(?: and (?:\w+ )?pepper| & pepper)?|(?:\w+ )?water|ice|ice cubes?|(?:hot|cold|warm|boiling|lukewarm|ice|tap)(?: \w+)? water|salt.*pepper.*|(?:freshly )?(?:ground |cracked |black |white )*pepper(?: to taste)?|black peppercorns?|peppercorns?|(?:non-?stick )?cooking spray|vegetable oil cooking spray|kosher salt.*|sea salt.*|fleur de sel|crushed ice)$", None),
    (r"\b(?<!garlic )(?<!onion )(?<!celery )(?<!seasoned )(?<!season )(?<!seasoning )salt\b|\b(?:thermos|thermometer|marbles|baking paper|parchment|foil|skewers?|toothpicks?|jars?|pans?|patience|cooking powder)\b$|\bsalt and pepper\b|\bwater\b(?!melon| ?chestnut|cress)", None),
    (r"\b(?:black|white|coarse|spoon|rose|szechuan|szechwan) pepper(?:corns?)?\b|cooking spray|(?:baking|parchment|wax) paper|\bice cubes?\b|cubes ice|^(?:oops|each|patience.*)$", None),
    (r"\boleo\b", "butter"), (r"\bpan[ie]e?r\b", "cheese"), (r"soya sauce", "soy-sauce"), (r"\bsavory\b|chervil|(?:chaa?t|chana) masala|amchoor|annatto|bay ?leaf|cinn?amon|harissa powder|sumaq", "spices"), (r"sweet pototoes", "sweet potatoes"), (r"bulgar", "whole grains"), (r"bocconcini|taleggio|\bquark\b", "cheese"), (r"rajma", "beans"),
    (r"tamarind", "tamarind"), (r"swiss chard|rainbow chard", "greens"), (r"water ?chestnuts?", "water chestnuts"), (r"pudding(?: and pie filling)?(?: mix)?$|pudding (?:mix|and)|instant pudding", "pudding mix"),
    (r"pickled? ginger|(?:crystalli[sz]ed|candied) ginger|ginger marmalade", "preserved ginger"), (r"(?:dill|sweet|bread and butter|gherkin) pickles?|pickle relish", "pickles"),
    (r"rice wine(?! vin)|mirin|\bsake\b", "rice wine"), (r"ricotta", "cheese"), (r"self[- ]?rais?ing flour|self[- ]?rising flour", "flour"), (r"chil[ie] sauce", "hot sauce"),
    (r"butternut|butter ?cup squash|buttercup|squash|pumpkin(?! (?:seed|pie spice|spice))", "squash"), (r"egg ?plant|aubergine", "eggplant"), (r"zucchini|courgette", "zucchini"),
    (r"(?:garlic|onion|chill?[ie]|mustard|curry|ginger|celery|dry mustard|coriander|cayenne) (?:powder|salt|seeds?|flakes?)|powdered (?:garlic|ginger)|dry mustard|ground mustard|(?:pepper|chil[ie]|chili) flakes|crushed red pepper|red pepper flakes|cayenne|lemon ?pepper|ground ginger|ground (?:red )?pepper|ground chil\w+|minced onions? flakes|dried (?:minced )?onions?|dried minced garlic|poppy ?seeds?|caraway|fennel seeds?|dill ?(?:seed|weed)|anise|star anise", "spices"),
    (r"coconut (?:milk|cream)|cream of coconut|creamed coconut", "coconut-milk"),
    (r"(?:peanut|almond|cashew|nut|sunflower(?: seed)?|hazelnut|sesame) ?butter|tahini|sesame paste", "nut-butter"),
    (r"butter ?milk", "buttermilk"), (r"(?:condensed|evaporated) milk", "condensed milk"), (r"(?:powdered|dry|dried|instant)(?: \w+)? milk|milk powder", "milk powder"),
    (r"sour cream|creme fraiche|crème fraîche", "sour cream"), (r"ice cream|frozen yogurt|sherbet|sorbet", "ice cream"), (r"yogh?ourt|yogh?urt|kefir", "yogurt"),
    (r"cream of tartar|baking soda|baking powder|bicarb\w*|self[- ]?rising", "leavening"), (r"cream of (?!wheat)\w+", "canned cream soup"), (r"cream ?cheese|neufchatel|mascarpone", "cheese"),
    (r"soy ?milk|(?:almond|oat|rice|cashew|hemp|hazelnut|plant|non-?dairy|dairy-free|vegan|nut) ?milk|\bmilk\b(?! chocolate)", "milk"),
    (r"whipp(?:ed|ing)(?: \w+)? (?:cream|topping)|heavy (?:whipping )?cream|double cream|single cream|light cream|half[- ](?:and|&)[- ]half|cool whip|\bcream\b(?!ed|y| crackers| sherry| style)|creamer", "cream"),
    (r"butter ?beans?", "beans"), (r"butter lettuce", "greens"), (r"apple butter", "apple butter"), (r"cocoa butter", "cocoa butter"),
    (r"\bbutter\b|margarine|\bghee\b|earth balance|shortening|crisco", "butter"),
    (r"tortillas?|taco shells?|tostadas?|wraps?\b", "tortillas"), (r"tortilla chips|corn chips|doritos|fritos", "tortilla chips"),
    (r"wonton|egg ?roll wrap|spring roll wrap|rice paper", "wrappers"),
    (r"noodles?|pasta|spaghetti|macaroni|linguine|fettuc\w+|penne|rigatoni|lasagn[ae]|ziti|vermicelli|orzo|farfalle|bow ?ties?|rotini|fusilli|ravioli|tortellini|angel hair|capellini|shells\b|ramen|soba|udon|gnocchi|tagliatelle|orecchiette|cannelloni|manicotti|elbows?\b|ditalini|cavatappi", "pasta"), (r"couscous", "couscous"),
    (r"\beggs?\b(?! (?:replacer|substitute))|egg (?:whites?|yolks?)|yolks?\b|egg beaters", "eggs"), (r"egg (?:replacer|substitute)|ener-g", "egg replacer"),
    (r"(?:rice|cider|wine|balsamic|sherry|malt|white|distilled) ?(?:\w+ )?vinegar|vinegar|vinegarette", "vinegar"),
    (r"(?:corn|potato|tapioca|arrowroot|rice) ?(?:starch|flour|powder)|cornflour|arrowroot|cornstarch", "starch"),
    (r"(?:almond|coconut|chickpea|gram|besan|garbanzo(?: bean)?|soy|oat|quinoa|buckwheat|spelt|rye|masa)(?: \w+)? ?flour|almond meal|besan|masa harina|masa\b", "specialty flour"),
    (r"flour\b|white wheat", "flour"), (r"cake mix|brownie mix|bisquick|biscuit mix|pancake mix|muffin mix|baking mix|cornbread mix|jiffy", "baking mix"), (r"cornmeal|corn meal|polenta|grits", "cornmeal"),
    (r"sugar snap|snow peas?|snap peas?", "snap peas"), (r"sugar\b|sweetener|splenda|stevia|jaggery|sucanat|\bequal\b", "sugar"),
    (r"maple|agave|honey(?!dew| ?crisp| mustard)|corn syrup|golden syrup|brown rice syrup|\bsyrup\b|date syrup", "syrup"), (r"molasses|treacle", "molasses"),
    (r"green beans?|string beans?|french beans?|haricots? verts?|wax beans?|runner beans?", "green beans"), (r"bean ?sprouts?|\bsprouts\b(?<!brussels sprouts)(?<!brussel sprouts)", "bean sprouts"), (r"brussels?", "brussels sprouts"), (r"vanilla", "spices"), (r"coffee|espresso", "coffee"),
    (r"refried", "beans"), (r"black bean sauce|bean paste|gochujang|miso", "miso or bean paste"), (r"bean ?curd|tofu|tempeh", "tofu"), (r"edamame|soybeans?", "edamame"),
    (r"lentils?|split peas?|\bdh?all?\b|\bmoong\b|\bmung\b|urad|toor", "lentils"), (r"black-?eyed peas?|chick ?peas?|garbanzos?|\bbeans?\b|cannellini|pinto|hummus", "beans"),
    (r"cauliflower rice", "cauliflower"), (r"rice krispies|puffed rice|crisp rice|cereal|corn ?flakes|granola", "cereal"), (r"\brice\b|basmati|jasmine|arborio|risotto", "rice"),
    (r"tomatill", "tomatillos"), (r"ketchup|catsup", "ketchup"), (r"salsa|pico de gallo|enchilada sauce|taco sauce", "salsa"), (r"spaghetti sauce|marinara|pasta sauce|pizza sauce", "tomatoes"), (r"tomato\w*|passata|rotel|ro-tel", "tomatoes"),
    (r"onions?\b|shallots?|scallions?|leeks?|spring onion", "onions"), (r"garlic(?! bread)", "garlic"), (r"sweet ?potato\w*|yams?\b|kumara", "sweet potatoes"), (r"potato(?:es)?(?! chips)|hash ?browns?|tater tots", "potatoes"), (r"potato chips|crisps", "potato chips"), (r"carrots?", "carrots"),
    (r"lemon ?grass", "lemongrass"), (r"lemonade|limeade", "lemonade"), (r"\blemons?\b|\blimes?\b", "citrus"),
    (r"broth|stock\b|bouillon|stock cubes?", "broth"),
    (r"cheese|cheddar|mozz?arell?a|parmesan|parmigiano|romano\b|pecorino|asiago|feta|ricotta|gouda|gruyere|brie|camembert|provolone|monterey|pepper ?jack|colby|havarti|fontina|manchego|gorgonzola|chevre|paneer|halloumi|velveeta|queso|swiss\b|nutritional yeast", "cheese"),
    (r"(?:peanut|almond|walnut|pecan|cashew|pistachio|hazelnut|macadamia|pine ?nut|brazil nut|chestnut)(?! oil| butter)(?: \w+)?|\bnuts?\b(?!meg)|(?:sesame|sunflower|pumpkin|chia|flax|hemp|poppy) ?seeds?|flax ?(?:seed|meal)|pepitas|trail mix", "nuts"),
    (r"soy sauce|tamari|shoyu|liquid aminos|coconut aminos|bragg", "soy-sauce"), (r"\boil\b", "oil"), (r"\byeast\b", "yeast"), (r"nutella", "chocolate spread"), (r"chocolate|cocoa|cacao|carob", "chocolate"),
    (r"mustard greens|collards?|kale|spinach|lettuce|arugula|rocket\b|chard|romaine|salad greens|mixed greens|baby greens|mesclun|watercress|bok choy|pak choi|radicchio|endive|escarole|beet greens|\bgreens\b|frisee|turnip greens", "greens"), (r"honey mustard|mustard|dijon", "mustard"),
    (r"breadfruit", "breadfruit"), (r"gingerbread", "gingerbread"), (r"graham", "graham crackers"), (r"crackers?|matzoh?|matzo", "crackers"), (r"bread ?crumbs?|panko|croutons?|\bbreads?\b|baguettes?|\bbuns?\b|\brolls?\b|pitas?\b|naan|ciabatta|brioche|sourdough|bagels?|english muffins?|stuffing|toast\b|focaccia|challah", "bread"),
    (r"\boat\w*|\boats?\b", "oats"),
    (r"allspice|cinnamon|nutmeg|cloves?\b|cumin|turmeric|paprika|cardamom|saffron|garam masala|curry(?! paste| lea)|\bspices?\b|seasoning|old bay|bay lea\w+|oregano|marjoram|tarragon|\bmace\b|fenugreek|sumac|za'?atar|five[- ]spice|asafoetida|dried (?:\w+ )?(?:herbs?|savory|sage|thyme|rosemary|basil|oregano|marjoram|parsley|mint|peppermint|spearmint|dill|chives|cilantro|coriander|curry|celery flakes|garlic|ancho|cayenne)\b|(?:ground|dried) (?:coriander|sage|thyme|rosemary|basil|parsley|parsely|mint|dill|chives|cilantro)|herbes de provence|italian herbs|mixed herbs|coriander seeds?|liquid smoke|extract|chipotle powder|ancho", "spices"),
    (r"fresh (?:thyme|rosemary|sage|oregano|tarragon)", "herbs"), (r"\bthyme|rosemary|\bsage\b", "spices"), (r"basil|parsley|parsely|cilantro|coriander|\bmint\b|\bdill\b|chives?|fresh herbs?|\bherbs?\b|curry lea\w+", "herbs"),
    (r"ginger ?ale|ginger beer", "ginger ale"), (r"ginger ?snaps?", "gingersnaps"), (r"ginger", "ginger"), (r"celeriac|celery root", "celeriac"), (r"celery", "celery"), (r"mushrooms?|champignons?|portobellos?|portabellas?|shiitakes?|cremini|porcini", "mushrooms"),
    (r"roasted red pepper|bell peppers?|capsicums?|(?:red|green|yellow|orange|sweet) (?:bell )?peppers?|jalape[nñ]os?|chil[ie]s?\b|chillis?\b|chill?ies|jalepe[nñ]os?|chil[ie] peppers?|serranos?|habaneros?|poblanos?|pimientos?|pimentos?|banana peppers?|chipotles?|hot peppers?|\bpeppers\b|peperoncini|pepperoncini|scotch bonnet", "peppers"),
    (r"hot sauce|tabasco|sriracha|chil[ie] sauce|sambal|chili garlic", "hot sauce"), (r"mayo\w*|miracle whip|veganaise|vegenaise|nayonaise", "mayonnaise"), (r"barbecue sauce|bbq sauce|barbeque sauce", "barbecue sauce"), (r"dressing\b", "salad dressing"),
    (r"bananas?|plantains?", "bananas"), (r"apple ?sauce", "applesauce"), (r"pineapple", "pineapple"), (r"apple (?:juice|cider)", "apple juice"), (r"apples?\b", "apples"), (r"orange (?:juice|zest|rind|peel)|oranges?\b|mandarin|clementine|tangerine", "oranges"),
    (r"strawberr\w+|blueberr\w+|raspberr\w+|blackberr\w+|\bberries\b|mixed berr\w+", "berries"), (r"cranberr\w+", "cranberries"), (r"raisins?|sultanas?|currants?|dried fruit", "raisins"), (r"\bdates?\b", "dates"), (r"avocados?|guacamole", "avocado"),
    (r"broccoli\w*|broccolini", "broccoli"), (r"cauliflower", "cauliflower"), (r"cucumbers?", "cucumber"), (r"cabbage|coleslaw|sauerkraut", "cabbage"), (r"\bcorn\b|popcorn|sweetcorn", "corn"), (r"\bpeas?\b", "peas"), (r"olives?\b", "olives"), (r"\bcapers\b", "capers"), (r"asparagus", "asparagus"), (r"beets?\b|beetroots?", "beets"), (r"artichokes?", "artichokes"),
    (r"radish\w*|daikon", "radishes"), (r"fennel", "fennel"), (r"okra", "okra"), (r"parsnips?|turnips?|rutabagas?|swedes?\b", "root vegetables"), (r"pickles?|gherkins?|relish", "pickles"), (r"coconut", "coconut"), (r"quinoa", "quinoa"), (r"bulgur|barley|farro|millet|wheat ?berries|buckwheat|amaranth", "whole grains"), (r"seitan|vital wheat gluten|wheat gluten|gluten flour", "seitan or wheat gluten"), (r"tvp|textured", "TVP"),
    (r"(?:vegetarian|vegan|veggie|meatless|soy|morningstar|boca|quorn)\b.*(?:burger|sausage|crumble|bacon|chick|beef|patt|meat|dog|ground)", "plant-based meat"),
    (r"jam\b|jelly|preserves|marmalade", "jam"), (r"pesto", "pesto"), (r"wine\b|sherry|marsala|mirin|sake\b", "wine"), (r"beer\b|\bale\b|stout|lager", "beer"), (r"\brum\b|vodka|brandy|bourbon|whisk[e]?y|tequila|liqueur|kahlua|amaretto|triple sec|cointreau|\bgin\b|schnapps|baileys", "liquor"),
    (r"pie (?:crust|shell|pastry)|pastry|phyllo|filo", "pastry"), (r"pizza (?:crust|dough|base)", "pizza dough"), (r"wheat germ|\bbran\b", "wheat germ or bran"), (r"tea\b|tea ?bags?|matcha", "tea"), (r"protein powder|xanthan|pectin|agar|citric acid|food colou?ring|sprinkles", None),
    (r"^(?:toppings?|garnish|optional|other|any)\b", None), (r"mang(?:o|oe)s?\b", "mango"), (r"peach\w*|nectarines?", "peaches"), (r"pears?\b", "pears"), (r"cherr(?:y|ies)", "cherries"), (r"grapes?\b", "grapes"), (r"melon", "melon"), (r"rhubarb", "rhubarb"), (r"apricots?", "apricots"), (r"grapefruit", "grapefruit"), (r"pomegranate", "pomegranate"), (r"\bfigs?\b", "figs"), (r"plums?\b|prunes?", "plums"), (r"kiwi", "kiwi"),
]]

# Ingredients you can buy loose, or in glass and paper that gets reused or recycled.
LOOSE = set("oil butter eggs flour sugar rice pasta beans lentils tomatoes onions garlic potatoes carrots citrus spices bread oats nuts vinegar leavening yeast starch greens peppers mushrooms herbs ginger celery syrup soy-sauce mustard nut-butter chocolate".split()) | set(
    ["squash", "eggplant", "zucchini", "green beans", "brussels sprouts", "coffee", "tea", "sweet potatoes", "lemongrass", "bananas", "apples", "oranges", "berries", "raisins", "dates", "avocado", "broccoli", "cauliflower", "cucumber", "cabbage", "corn", "peas", "snap peas", "asparagus", "beets", "radishes", "fennel",
     "okra", "root vegetables", "quinoa", "whole grains", "cornmeal", "mango", "peaches", "pears", "cherries", "grapes", "melon", "rhubarb", "apricots", "grapefruit", "pomegranate", "figs", "plums", "kiwi", "pineapple", "tomatillos", "olives", "capers", "wine", "beer", "jam", "molasses", "wheat germ or bran", "celeriac", "specialty flour"])

_UNITS = r"(?:cups?|c\.|tablespoons?|tbsps?\.?|tbs\.?|teaspoons?|tsps?\.?|ounces?|oz\.?|fl\.?|pounds?|lbs?\.?|grams?|gr?\b\.?|kgs?|kilos?|kilograms?|ml|mls|liters?|litres?|l\b|dl|cl|quarts?|qts?|pints?|pts?|gallons?|pinch(?:es)?|dash(?:es)?|handfuls?|cloves?|cans?|tins?|jars?|packages?|pkgs?\.?|packets?|packs?|boxes|box|bags?|bunch(?:es)?|sticks?|slices?|pieces?|heads?|stalks?|sprigs?|inch(?:es)?|cm|large|medium|small|whole|big|heaping|heaped|level|scant|about|approx\w*|of|a|an|some|few|optional|fresh|freshly|finely|roughly|coarsely|chopped|diced|minced|sliced|grated|shredded|crushed|peeled|ripe|plain|unsalted|salted|softened|melted|packed|extra|half|quarter|one|two|three|four|five|six)"


def clean_line(s):
    s = re.sub(r"\[([^\]]*)\]\([^)]*\)", r"\1", s)
    s = re.sub(r"[*_`]", "", s)
    s = re.sub(r"\([^)]*\)", " ", s)
    s = re.split(r",| - | – |:(?=\s)| \+ ", s)[0]
    s = re.sub(r"[\d¼½¾⅓⅔⅛⅜⅝⅞⁄/.~≈×+%-]+", " ", s)
    prev = None
    while prev != s:
        prev = s
        s = re.sub(r"^\s*" + _UNITS + r"(?=\s|$)", "", s, flags=I)
    s = re.sub(r"\b(?:to taste|for (?:the )?\w+|as needed|optional|or more|if desired)\b.*$", "", s, flags=I)
    return re.sub(r"\s+", " ", s).strip(" .;-").lower()


@lru_cache(200000)
def ingredient(line):
    """Maps a line to (key, label). key is None when it's something everyone has."""
    name = clean_line(line)
    if not name:
        return None, ""
    for rx, k in RULES:
        if rx.search(name):
            return k, name
    return name[:40], name


# ── Zero waste ──────────────────────────────────────────────────────────

SCRAPS = [
    (r"\b(?:stale|day[- ]old|dry|leftover|old)\b(?: \w+){0,3} (?:bread|baguette|rolls?|loaf|croissants?|bagels?|tortillas?|pitas?)\b|\bbread\b[^;]{0,20}\b(?:stale|day[- ]old)\b", "stale bread"),
    (r"\b(?:over-?ripe|very ripe|mushy|browned|brown|spotted|black)\b(?:,? \w+){0,2} bananas?\b|\bbananas?\b[^;]{0,16}\b(?:over-?ripe|very ripe|mushy)\b", "overripe bananas"),
    (r"\b(?:leftover|left-over|left over|day[- ]old|cold cooked|cold,? cooked|previously cooked)\b(?: \w+){0,3} rice\b", "leftover rice"),
    (r"\b(?:leftover|left-over|left over|cold)\b(?: \w+){0,2} (?:mashed )?potato(?:es)?\b(?! salad)", "leftover potatoes"),
    (r"\b(?:leftover|left-over|left over)\b(?: \w+){0,2} (?:pasta|spaghetti|noodles)\b", "leftover pasta"),
    (r"\b(?:leftover|left-over|left over)\b(?: \w+){0,2} (?:veg\w*|veggies)\b", "leftover vegetables"),
    (r"\b(?:leftover|left-over|left over)\b(?! ?(?:marinade|sauce|dressing|oil))", "leftovers"),
    (r"\b(?:carrot|beet|radish|turnip|fennel) (?:tops|greens|fronds)\b", "vegetable tops"),
    (r"\b(?:broccoli|cauliflower|kale|chard|mushroom|cilantro) (?:stems|stalks|leaves)\b(?=[^;]*(?:peeled|sliced|chopped|$|;))(?<!kale leaves)(?<!chard leaves)(?<!cilantro leaves)", "stems and stalks"),
    (r"\b(?:potato|apple|vegetable|carrot|banana|onion) (?:peels?|peelings|skins?|scraps|cores|trimmings)\b|\b(?:watermelon) rinds?\b", "peels and scraps"),
    (r"\baquafaba\b|\bchickpea (?:liquid|brine|water)\b|\bliquid from (?:a |the |1 )?(?:can|tin)[^;]*chickpeas\b", "chickpea water"),
    (r"\bsourdough (?:discard)\b|\bdiscard(?:ed)? (?:sourdough|starter)\b", "sourdough discard"),
    (r"\b(?:okara|juice pulp|almond pulp|juicer pulp|carrot pulp|spent grains?)\b", "leftover pulp"),
    (r"\b(?:sour|soured|spoiled) milk\b(?! chocolate)", "sour milk"),
]
SCRAPS = [(re.compile(p, I), l) for p, l in SCRAPS]
_PACKAGED = re.compile(r"\b(?:cans?|canned|tins?|tinned|jars?|jarred|packages?|pkgs?|packets?|packs?|box(?:es|ed)?|frozen|cartons?|bottled|envelopes?|mix|containers?|tubs?|tubes?|instant|store[- ]?bought|prepared|bag of|ready[- ]?made|refrigerated)\b", I)


def zero_waste(title, ingredients, steps, keys):
    """Returns what the recipe uses up, 'loose' if nothing needs a throwaway pack, or None."""
    blob = title + " ; " + " ; ".join(ingredients)
    for rx, label in SCRAPS:
        if rx.search(blob):
            return label
    text = " ; ".join(ingredients)
    if _PACKAGED.search(text) or re.search(r"\b(?:cans? of|canned|undrained|the cans?|packages?|packets?|thaw\w*|frozen (?:veg|peas|corn|spin|berr))\b|\bdrain(?:ed)?,? (?:and )?rins\w+|\brins\w+ and drain\w*", " ".join(steps), I):
        return None
    ks = [k for k in keys if k]
    if len(ks) >= 3 and all(k in LOOSE for k in ks):
        return "loose"
    return None


def minutes(s):
    """'1 h 20 min', '20-30 min', '1.5 hours', 'PT1H20M' → minutes, else None."""
    if s is None:
        return None
    s = str(s).strip()
    m = re.fullmatch(r"P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?", s)
    if m and s not in ("P", "PT"):
        d, h, mi, _ = (int(x or 0) for x in m.groups())
        return d * 1440 + h * 60 + mi
    s = re.sub(r"(\d+(?:\.\d+)?)\s*(?:-|–|~|to)\s*(?=\d)", "", s.lower().split("(")[0])
    tot, hit = 0, False
    for n, u in re.findall(r"(\d+(?:[.,]\d+)?)\s*(d\b|days?|h\b|hrs?|hours?|m\b|mins?|minutes?)", s):
        hit = True
        tot += float(n.replace(",", ".")) * (1440 if u[0] == "d" else 60 if u[0] == "h" else 1)
    return round(tot) if hit else None
