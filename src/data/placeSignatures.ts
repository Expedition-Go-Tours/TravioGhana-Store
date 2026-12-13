/**
 * The single line that sits under a place's name on its card — the green
 * icon line in the places card design:
 *
 *     [icon] Rainforest canopy walk
 *
 * It is *editorial*, not generated. Nothing in the catalogue can produce it:
 * `category` describes a family of places ("Nature & Wildlife"), and the
 * `chips` the API derives from `about` famously mislabel places (Accra Mall
 * shipped with "Wildlife viewing"). So each phrase is written by hand, one
 * per slug, and the card hides the line when a place has no entry — a card
 * with no signature still looks finished.
 *
 * Rules (enforced by `npm run signatures:audit`, which also runs in prebuild):
 *   - at most 26 characters, because the line is one row of a 295px card
 *   - sentence case, no trailing full stop, no quotes
 *   - a fact about the place, never a sales line ("Best day ever")
 *   - physical or historical where possible: what you see, stand in, or walk
 *
 * An empty phrase is simply *pending*: write the phrase between the quotes and
 * that place is done. `npm run signatures:list` prints the same rows in page
 * order from the live payload, so anything it emits pastes straight in here.
 */
export const PLACE_SIGNATURES: Readonly<Record<string, string>> = {
  // ── Signatures, in the order the cards appear on the places index ────────
  // 107 places from the 231-place catalogue (19 rails × 10 cards, one
  // signature per place no matter how many rails it leads). The number is the
  // writing order: the top of this list is seen the most.

  'kakum-national-park': '', //   1 Kakum National Park · Cape Coast · 4 rails
  'aburi-botanical-gardens': '', //   2 Aburi Botanical Gardens · Aburi · 5 rails
  'cape-coast-castle': '', //   3 Cape Coast Castle · Cape Coast · 4 rails
  'asenema-waterfalls': '', //   4 Asenema Waterfalls · Asenema · 3 rails
  'mole-national-park': '', //   5 Mole National Park · Larabanga · 4 rails
  'okomfo-anokye-sword-site': '', //   6 Okomfo Anokye Sword Site · Kumasi · 4 rails
  'prempeh-ii-museum': '', //   7 Prempeh II Museum · Kumasi · 4 rails
  'shai-hills-resource-reserve': '', //   8 Shai Hills Resource Reserve · Afienya · 4 rails
  'kwame-nkrumah-memorial-park': '', //   9 Kwame Nkrumah Memorial Park · Accra · 4 rails
  'larabanga-mosque': '', //  10 Larabanga Mosque · Larabanga · 4 rails
  'elmina-castle': '', //  11 Elmina Castle · Elmina · 4 rails
  'kejetia-market': '', //  12 Kejetia Market · Kumasi · 5 rails
  'ada-foah-beach-and-estuary': '', //  13 Ada Foah Beach and estuary · Ada Foah · 3 rails
  'ankobra-beach': '', //  14 Ankobra Beach · Axim · 2 rails
  'anomabo-beach': '', //  15 Anomabo Beach · Anomabo · 2 rails
  'bojo-beach': '', //  16 Bojo Beach · Bortianor
  'brenu-beach': '', //  17 Brenu Beach · Brenu Akyinim · 2 rails
  'busua-beach': '', //  18 Busua Beach · Busua · 2 rails
  'dodi-island': '', //  19 Dodi Island · Lake Volta
  'emancipation-beach-camp': '', //  20 Emancipation Beach Camp · Keta
  'abetifi-stone-age-park': '', //  21 Abetifi Stone Age Park · Abetifi · 2 rails
  'asante-traditional-buildings': '', //  22 Asante Traditional Buildings · Multiple villages near Kumasi
  'brazil-house': '', //  23 Brazil House · Jamestown
  'fort-apollonia': '', //  24 Fort Apollonia · Beyin
  'fort-batenstein': '', //  25 Fort Batenstein · Butre
  'umbrella-rock': '', //  26 Umbrella Rock · Koforidua · 4 rails
  'accra-zoo': '', //  27 Accra Zoo · Accra
  'afadjato-mount-afadjato': '', //  28 Afadjato (Mount Afadjato) · Liati Wote · 3 rails
  'amedzofe': '', //  29 Amedzofe · Amedzofe · 2 rails
  'ankasa-conservation-area': '', //  30 Ankasa Conservation Area · Ankasa area
  'bia-national-park': '', //  31 Bia National Park · Sefwi Adabokrom · 3 rails
  'boabeng-fiema-monkey-sanctuary': '', //  32 Boabeng Fiema Monkey Sanctuary · Nkoranza · 2 rails
  'aflabo-waterfall': '', //  33 Aflabo Waterfall · Leklebi Agbesia · 3 rails
  'boti-falls': '', //  34 Boti Falls · Boti
  'canopy-walkway-ote-waterfalls': '', //  35 Canopy Walkway Ote Waterfalls · Amedzofe
  'fuller-falls': '', //  36 Fuller Falls · Kintampo
  'keta-lagoon': '', //  37 Keta Lagoon · Keta
  'kintampo-falls': '', //  38 Kintampo Falls · Kintampo
  'lake-bosumtwi': '', //  39 Lake Bosumtwi · Abono and surrounding lakeshore villages · 2 rails
  'mim-lake': '', //  40 Mim Lake · Mim
  'tagbo-falls': '', //  41 Tagbo Falls · Liati Wote
  'tsenku-falls-chenku-waterfall': '', //  42 Tsenku Falls (Chenku Waterfall) · Dodowa
  'adanwomase-kente-village': '', //  43 Adanwomase Kente Village · Adanwomase · 3 rails
  'ahanta-waves-surf-school-and-camp': '', //  44 Ahanta Waves Surf School and Camp · Busua · 2 rails
  'bui-national-park': '', //  45 Bui National Park · Bui area
  'we-ape-mega-zipline-adventure-park': '', //  46 We-Ape Mega Zipline & Adventure Park · Aburi · 2 rails
  'a1-raceway': '', //  47 A1 Raceway · Tema · 2 rails
  'accra-escape-room-games': '', //  48 Accra Escape Room Games · Accra
  'atv-aburi': '', //  49 ATV Aburi · Aburi
  'justice-s-brothers-surf-school-and-camp': '', //  50 Justice’s Brothers Surf School and Camp · Busua
  'accra-sports-stadium': '', //  51 Accra Sports Stadium · Osu
  'aqua-safari-resort': '', //  52 Aqua Safari Resort · Ada Foah
  'bridgeview-lakeside': '', //  53 BridgeView LakeSide · Akosombo area
  'gomoa-wonderland': '', //  54 Gomoa Wonderland · Gomoa Eduafo
  'holy-trinity-spa-and-health-farm': '', //  55 Holy Trinity Spa and Health Farm · Sogakope
  'omni-event-and-play-center': '', //  56 Omni Event and Play Center · Old Estate
  'sogakope-beach-resort-spa': '', //  57 Sogakope Beach Resort & Spa · Sogakope · 2 rails
  'the-magnolia-tamale': '', //  58 The Magnolia Tamale · Tamale
  'his-majesty-place-farm-agro-tourism-centre': '', //  59 His Majesty Place Farm & Agro-Tourism Centre · Takoradi area
  'national-museum-of-ghana': '', //  60 National Museum of Ghana · Accra · 2 rails
  'accra-art-district': '', //  61 Accra Art District · Accra
  'bisa-aberwa-museum': '', //  62 Bisa Aberwa Museum · Sekondi-Takoradi
  'centre-for-national-culture-tamale': '', //  63 Centre for National Culture, Tamale · Tamale
  'dagbe-cultural-institute-arts-centre': '', //  64 Dagbe Cultural Institute & Arts Centre · Kopeyia
  'kumasi-fort-ghana-armed-forces-museum': '', //  65 Kumasi Fort - Ghana Armed Forces Museum · Kumasi
  'red-clay-studio': '', //  66 Red Clay Studio · Janna Kpeŋpeŋ
  'upper-east-regional-museum': '', //  67 Upper East Regional Museum · Bolgatanga
  'volta-regional-museum': '', //  68 Volta Regional Museum · Ho
  'makola-market': '', //  69 Makola Market · Accra · 5 rails
  'aburi-crafts-village': '', //  70 Aburi Crafts Village · Aburi · 4 rails
  'agotime-kente-weaving': '', //  71 Agotime Kente Weaving · Kpetoe · 2 rails
  'bolgatanga-craft-village': '', //  72 Bolgatanga Craft Village · Bolgatanga · 3 rails
  'cedi-bead-factory': '', //  73 Cedi Bead Factory · Odumase Krobo · 2 rails
  'daboya-weaving-and-dyeing': '', //  74 Daboya Weaving and Dyeing · Daboya
  'faith-pottery-by-annette': '', //  75 Faith Pottery by Annette · Adenta
  'kotokuraba-market': '', //  76 Kotokuraba Market · Cape Coast
  'adomi-bridge-viewpoint': '', //  77 Adomi Bridge Viewpoint · Atimpoku · 3 rails
  'cape-st-paul-lighthouse': '', //  78 Cape St Paul Lighthouse · Woe
  'knust-botanical-garden': '', //  79 KNUST Botanical Garden · Kumasi
  'lower-volta-bridge': '', //  80 Lower Volta Bridge · Sogakope
  'bunso-eco-park-bunso-arboretum': '', //  81 Bunso Eco Park (Bunso Arboretum) · Bunso
  'hendy-farms': '', //  82 Hendy Farms · Ayenya No. 2
  'praise-city-eco-park-resort': '', //  83 Praise City Eco Park & Resort · Ho–Kpetoe road
  'rufus-green-parks': '', //  84 Rufus Green Parks · Katamanso
  'rattray-park': '', //  85 Rattray Park · Kumasi
  'silverbird-cinemas-accra-mall': '', //  86 Silverbird Cinemas Accra Mall · Accra Mall
  'the-national-theatre': '', //  87 The National Theatre · Accra
  'alliance-francaise-d-accra': '', //  88 Alliance Française d’Accra · Airport Residential Area
  'cypher-zone-labone': '', //  89 Cypher Zone, Labone · Labone
  'lemon-arcades-vr-centre': '', //  90 Lemon Arcades VR Centre · Elmina
  'watch-and-dine-cinema': '', //  91 Watch and Dine Cinema · Kumasi
  'the-cave-gaming-lounge': '', //  92 The Cave Gaming Lounge · Community 18
  'cheeky-monkey-club': '', //  93 Cheeky Monkey Club · Accra
  'turbo-gamez': '', //  94 Turbo Gamez · Asokwa
  'wine-and-art-studio': '', //  95 Wine and Art Studio · East Legon
  'cape-three-points': '', //  96 Cape Three Points · Akwidaa
  'wli-waterfalls': '', //  97 Wli Waterfalls · Afegame
  'nzulezu-stilt-village': '', //  98 Nzulezu Stilt Village · Beyin
  'the-royal-senchi': '', //  99 The Royal Senchi · Senchi
  'independence-square': '', // 100 Independence Square · Accra
  'osu-night-market': '', // 101 Osu Night Market · Accra
  'koforidua-beads-and-craft-market': '', // 102 Koforidua Beads and Craft Market · Galloway
  'artists-alliance-gallery': '', // 103 Artists Alliance Gallery · Accra
  'gallery-1957': '', // 104 Gallery 1957 · Accra
  'nubuke-foundation': '', // 105 Nubuke Foundation · Accra
  'bobiri-forest-reserve': '', // 106 Bobiri Forest Reserve · Kubease area
  'butre-beach': '', // 107 Butre Beach · Butre
}

/** Longest signature the card can render without wrapping to a second row. */
export const SIGNATURE_MAX_LENGTH = 26

/**
 * The signature for a place, or null when it has none. Trims so a stray space
 * in the map can never render an empty line under the title.
 */
export function placeSignature(slug: string | null | undefined): string | null {
  if (!slug) return null
  const phrase = PLACE_SIGNATURES[slug]?.trim()
  return phrase ? phrase : null
}
