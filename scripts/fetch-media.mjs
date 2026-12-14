import fs from 'node:fs/promises';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

const ROOT = process.cwd();
const PUBLIC_MEDIA = path.join(ROOT, 'public', 'media');
const DATA_DIR = path.join(ROOT, 'src', 'data');
const TMP_DIR = path.join(ROOT, '.tmp-media');

const UA = 'HomeschoolPrintStudio/1.0 (https://github.com/michaelrussell4/homeschool-tool; educational-app)';
const HEADERS = { 'User-Agent': UA };

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function stripHtml(html) {
  return String(html || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
}

async function fetchJson(url) {
  await sleep(180);
  const res = await fetch(url, { headers: HEADERS });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} for ${url}`);
  }
  return res.json();
}

async function downloadFile(url, destPath) {
  await sleep(220);
  const res = await fetch(url, { headers: HEADERS });
  if (!res.ok) {
    throw new Error(`Download HTTP ${res.status} for ${url}`);
  }
  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('text/html')) {
    throw new Error(`Unexpected HTML response instead of media for ${url}`);
  }
  const buf = Buffer.from(await res.arrayBuffer());
  await fs.writeFile(destPath, buf);
  return destPath;
}

function isBadImageTitle(title) {
  return /(map|range|distribution|cladogram|diagram|chart|logo|flag|coat_of_arms|icon|silhouette|stamp|coin|engraving|lithograph|illustration|drawing|botanical|portrait|headshot|buste|man_in|actor|sunspot|soho|eit|aia|sdo|observatory|eclipse|corona|solar_flare|\.svg$)/i.test(
    title
  );
}

async function getCommonsFileInfo(fileTitle) {
  const normalized = fileTitle.startsWith('File:') ? fileTitle : `File:${fileTitle}`;
  const url = `https://commons.wikimedia.org/w/api.php?action=query&titles=${encodeURIComponent(normalized)}&prop=imageinfo&iiprop=url|size|mime|extmetadata&iiurlwidth=800&format=json`;
  const data = await fetchJson(url);
  const page = Object.values(data.query?.pages || {})[0];
  const ii = page?.imageinfo?.[0];
  if (!ii) return null;
  const meta = ii.extmetadata || {};
  const license =
    stripHtml(meta.LicenseShortName?.value) ||
    stripHtml(meta.UsageTerms?.value) ||
    'Wikimedia Commons';
  const credit =
    stripHtml(meta.Artist?.value) ||
    stripHtml(meta.Credit?.value) ||
    'Wikimedia Commons contributor';
  return {
    title: page.title,
    url: ii.url,
    thumbUrl: ii.thumburl || ii.url,
    mime: ii.mime,
    width: ii.width || 0,
    height: ii.height || 0,
    size: ii.size,
    license,
    credit: credit.slice(0, 140),
    sourceUrl: `https://commons.wikimedia.org/wiki/${encodeURIComponent(page.title.replace(/ /g, '_'))}`
  };
}

async function findWikipediaLeadImage(wikiTitle) {
  const url = `https://en.wikipedia.org/w/api.php?action=query&titles=${encodeURIComponent(wikiTitle)}&prop=pageimages|images&piprop=name&imlimit=20&format=json`;
  const data = await fetchJson(url);
  const page = Object.values(data.query?.pages || {})[0];
  const leadName = page?.pageimage;
  if (leadName && !isBadImageTitle(leadName)) {
    const info = await getCommonsFileInfo(`File:${leadName}`);
    if (info && /^image\/(jpeg|png|webp)$/i.test(info.mime)) {
      return info;
    }
  }
  const fallbackImgs = (page?.images || [])
    .map((img) => img.title)
    .filter((t) => /\.(jpe?g|png)$/i.test(t) && !isBadImageTitle(t));
  for (const title of fallbackImgs.slice(0, 5)) {
    const info = await getCommonsFileInfo(title);
    if (info && /^image\/(jpeg|png|webp)$/i.test(info.mime)) {
      return info;
    }
  }
  return null;
}

async function searchCommonsImage(query, preferLandscape = true) {
  const url = `https://commons.wikimedia.org/w/api.php?action=query&list=search&srnamespace=6&srsearch=${encodeURIComponent(query + ' filetype:bitmap')}&srlimit=12&format=json`;
  const data = await fetchJson(url);
  const hits = (data.query?.search || [])
    .map((s) => s.title)
    .filter((t) => /\.(jpe?g|png|webp)$/i.test(t) && !isBadImageTitle(t));
  let fallback = null;
  for (const title of hits) {
    const info = await getCommonsFileInfo(title);
    if (info && /^image\/(jpeg|png|webp)$/i.test(info.mime)) {
      if (!preferLandscape || info.width >= info.height) {
        return info;
      }
      if (!fallback) fallback = info;
    }
  }
  return fallback;
}

async function searchCommonsAudio(queries) {
  for (const query of queries) {
    const url = `https://commons.wikimedia.org/w/api.php?action=query&list=search&srnamespace=6&srsearch=${encodeURIComponent(query)}&srlimit=8&format=json`;
    const data = await fetchJson(url);
    const hits = (data.query?.search || [])
      .map((s) => s.title)
      .filter((t) => /\.(ogg|oga|mp3|wav|flac)$/i.test(t));
    for (const title of hits) {
      const info = await getCommonsFileInfo(title);
      if (info && info.url && info.size < 15_000_000) {
        return info;
      }
    }
  }
  return null;
}

async function transcodeToWebp(srcPath, destPath, width = 560, height = 420) {
  await execFileAsync('ffmpeg', [
    '-y',
    '-i',
    srcPath,
    '-vf',
    `scale=${width}:${height}:force_original_aspect_ratio=increase,crop=${width}:${height}:(iw-ow)/2:(ih-oh)*0.12`,
    '-c:v',
    'libwebp',
    '-q:v',
    '82',
    '-frames:v',
    '1',
    destPath
  ]);
}

async function transcodeAudioToMp3(srcPath, destPath, maxSeconds = 5) {
  // Trim leading silence, cap duration, fade edges, mono 96kbps
  const filter = `silenceremove=start_periods=1:start_duration=0.05:start_threshold=-40dB,atrim=0:${maxSeconds},afade=t=in:st=0:d=0.12,afade=t=out:st=${Math.max(0.5, maxSeconds - 0.35)}:d=0.35,loudnorm=I=-16:TP=-1.5:LRA=11`;
  try {
    await execFileAsync('ffmpeg', [
      '-y',
      '-i',
      srcPath,
      '-vn',
      '-af',
      filter,
      '-ac',
      '1',
      '-ar',
      '44100',
      '-b:a',
      '96k',
      destPath
    ]);
  } catch {
    // Fallback without silenceremove in case clip is very quiet
    await execFileAsync('ffmpeg', [
      '-y',
      '-i',
      srcPath,
      '-vn',
      '-t',
      String(maxSeconds),
      '-ac',
      '1',
      '-ar',
      '44100',
      '-b:a',
      '96k',
      destPath
    ]);
  }
}

async function probeDuration(filePath) {
  const { stdout } = await execFileAsync('ffprobe', [
    '-v',
    'error',
    '-show_entries',
    'format=duration',
    '-of',
    'default=noprint_wrappers=1:nokey=1',
    filePath
  ]);
  return Number.parseFloat(stdout.trim()) || 0;
}

const BIRDS = [
  {
    id: 'american-robin',
    commonName: 'American Robin',
    scientificName: 'Turdus migratorius',
    wikiTitle: 'American_robin',
    mnemonic: '"Cheerily, cheer-up, cheer-up, cheerily"',
    habitat: 'Lawns, gardens, parks, and open woodlands',
    fieldMarks: [
      'Warm brick-red or orange breast',
      'Dark gray back and charcoal head',
      'Broken white ring around each eye and yellow bill'
    ]
  },
  {
    id: 'northern-cardinal',
    commonName: 'Northern Cardinal',
    scientificName: 'Cardinalis cardinalis',
    wikiTitle: 'Northern_cardinal',
    mnemonic: '"Cheer, cheer, cheer! What-cheer, what-cheer!"',
    habitat: 'Backyards, hedgerows, and forest edges',
    fieldMarks: [
      'Tall pointed crest on top of the head',
      'Bright scarlet red male; warm tan-brown female with red accents',
      'Thick cone-shaped orange-red bill and black face mask'
    ]
  },
  {
    id: 'black-capped-chickadee',
    commonName: 'Black-capped Chickadee',
    scientificName: 'Poecile atricapillus',
    wikiTitle: 'Black-capped_chickadee',
    mnemonic: '"Chick-a-dee-dee-dee" or whistled "fee-bee"',
    habitat: 'Deciduous woods, backyards, and bird feeders',
    fieldMarks: [
      'Solid black cap and black bib on throat',
      'Bright white cheeks and buffy sides',
      'Small, round body with a short, lively tail'
    ]
  },
  {
    id: 'blue-jay',
    commonName: 'Blue Jay',
    scientificName: 'Cyanocitta cristata',
    wikiTitle: 'Blue_jay',
    mnemonic: '"Jeer! Jeer!" (bold, brassy calls)',
    habitat: 'Oak forests, suburban yards, and parks',
    fieldMarks: [
      'Bright cobalt blue crest, back, and tail',
      'Black U-shaped necklace across white chest',
      'White wing bars and white corners on tail'
    ]
  },
  {
    id: 'mourning-dove',
    commonName: 'Mourning Dove',
    scientificName: 'Zenaida macroura',
    wikiTitle: 'Mourning_dove',
    mnemonic: 'Soft, gentle "Coo-OO, coo, coo, coo"',
    habitat: 'Open fields, telephone wires, and backyards',
    fieldMarks: [
      'Smooth sandy-gray body with black spots on wings',
      'Small head and long, pointed tail with white outer edges',
      'Whistling wingbeats when taking off'
    ]
  },
  {
    id: 'barred-owl',
    commonName: 'Barred Owl',
    scientificName: 'Strix varia',
    wikiTitle: 'Barred_owl',
    mnemonic: '"Who cooks for you? Who cooks for you-all!"',
    habitat: 'Mature forests, wooded swamps, and riverbanks',
    fieldMarks: [
      'Round, earless head with dark brown eyes',
      'Horizontal dark bars across upper chest',
      'Vertical brown streaks on lower belly'
    ]
  },
  {
    id: 'red-winged-blackbird',
    commonName: 'Red-winged Blackbird',
    scientificName: 'Agelaius phoeniceus',
    wikiTitle: 'Red-winged_blackbird',
    mnemonic: '"Conk-la-ree!" with a ringing trill',
    habitat: 'Marshes, cattail ponds, and wet meadows',
    fieldMarks: [
      'Glossy jet-black male body',
      'Bright scarlet shoulder patches edged in yellow',
      'Pointed black bill ideal for insects and seeds'
    ]
  },
  {
    id: 'bald-eagle',
    commonName: 'Bald Eagle',
    scientificName: 'Haliaeetus leucocephalus',
    wikiTitle: 'Bald_eagle',
    mnemonic: 'High-pitched chattering whistles ("kleek-kik-ik-ik")',
    habitat: 'Large lakes, rivers, coasts, and tall nesting trees',
    fieldMarks: [
      'Snow-white head and white tail on adults',
      'Dark brown body with massive wingspan',
      'Heavy, hooked bright yellow beak'
    ]
  },
  {
    id: 'american-goldfinch',
    commonName: 'American Goldfinch',
    scientificName: 'Spinus tristis',
    wikiTitle: 'American_goldfinch',
    mnemonic: 'Bouncy "po-ta-to-chip" in flight',
    habitat: 'Weedy fields, thistles, gardens, and feeders',
    fieldMarks: [
      'Bright lemon-yellow body in summer males',
      'Neat black forehead cap and black wings with white bars',
      'Short pink-orange conical seed-eating bill'
    ]
  },
  {
    id: 'house-wren',
    commonName: 'House Wren',
    scientificName: 'Troglodytes aedon',
    wikiTitle: 'House_wren',
    mnemonic: 'Bubbling, tumbling cascade of rapid notes',
    habitat: 'Shrubby yards, gardens, and nest boxes',
    fieldMarks: [
      'Tiny plump brown bird with faint barring on wings',
      'Short tail often cocked straight upward',
      'Thin, slightly curved insect-catching bill'
    ]
  },
  {
    id: 'great-horned-owl',
    commonName: 'Great Horned Owl',
    scientificName: 'Bubo virginianus',
    wikiTitle: 'Great_horned_owl',
    mnemonic: 'Deep, rhythmic "Hoo-h\'HOO-hoo-hoo"',
    habitat: 'Forests, deserts, parks, and farmland woodlots',
    fieldMarks: [
      'Prominent ear tufts ("horns") above wide yellow eyes',
      'White throat bib under mottled brown-gray feathers',
      'Large, powerful silent-flight raptor'
    ]
  },
  {
    id: 'eastern-bluebird',
    commonName: 'Eastern Bluebird',
    scientificName: 'Sialia sialis',
    wikiTitle: 'Eastern_bluebird',
    mnemonic: 'Soft, musical warble ("chur-wee")',
    habitat: 'Open meadows, orchards, and nest box trails',
    fieldMarks: [
      'Vivid royal-blue back, wings, and head on males',
      'Warm rusty-orange throat and chest',
      'Clean white lower belly'
    ]
  },
  {
    id: 'red-tailed-hawk',
    commonName: 'Red-tailed Hawk',
    scientificName: 'Buteo jamaicensis',
    wikiTitle: 'Red-tailed_hawk',
    mnemonic: 'Hoarse, descending scream ("kree-eee-ar!")',
    habitat: 'Open fields, highway fenceposts, and wooded hills',
    fieldMarks: [
      'Broad, rounded wings for effortless soaring',
      'Rich cinnamon-red upper tail on adults',
      'Streaked brown "belly band" across pale breast'
    ]
  },
  {
    id: 'barn-swallow',
    commonName: 'Barn Swallow',
    scientificName: 'Hirundo rustica',
    wikiTitle: 'Barn_swallow',
    mnemonic: 'Cheerful twittering chatter with a dry rattle',
    habitat: 'Open fields, barns, bridges, and ponds',
    fieldMarks: [
      'Deeply forked tail with long outer streamers',
      'Iridescent cobalt-blue back and crown',
      'Cinnamon-peach belly and rusty throat'
    ]
  },
  {
    id: 'ruby-throated-hummingbird',
    commonName: 'Ruby-throated Hummingbird',
    scientificName: 'Archilochus colubris',
    wikiTitle: 'Ruby-throated_hummingbird',
    mnemonic: 'Fast, squeaky "tchip-tchip" and wing hum',
    habitat: 'Flower gardens, woodland edges, and nectar feeders',
    fieldMarks: [
      'Iridescent emerald-green back',
      'Brilliant ruby-red throat gorget on adult males',
      'Long needle-like bill for sipping nectar'
    ]
  },
  {
    id: 'mallard',
    commonName: 'Mallard',
    scientificName: 'Anas platyrhynchos',
    wikiTitle: 'Mallard',
    mnemonic: 'Classic resonant "quack-quack-quack" (female)',
    habitat: 'Ponds, lakes, marshes, and city park streams',
    fieldMarks: [
      'Iridescent bottle-green head and white neck ring (male)',
      'Warm brown-speckled body on females for camouflage',
      'Violet-blue wing patch (speculum) bordered in white'
    ]
  }
];

const PLANTS = [
  {
    id: 'sugar-maple',
    commonName: 'Sugar Maple',
    scientificName: 'Acer saccharum',
    category: 'tree',
    wikiTitle: 'Acer_saccharum',
    clues: [
      '5-lobed palmate leaf with smooth U-shaped notches',
      'Opposite paired branches and paired winged seeds (samaras)',
      'Brilliant yellow, orange, and red autumn foliage'
    ],
    funFact: 'Its spring sap is boiled down to make pure maple syrup (about 40 gallons of sap make 1 gallon of syrup!).'
  },
  {
    id: 'white-oak',
    commonName: 'White Oak',
    scientificName: 'Quercus alba',
    category: 'tree',
    wikiTitle: 'Quercus_alba',
    clues: [
      'Deeply lobed leaves with smooth, rounded finger-like tips',
      'Produces oval acorns with bumpy, bowl-shaped caps',
      'Pale gray bark broken into scaly plates and ridges'
    ],
    funFact: 'White oaks can live over 400 years and support hundreds of caterpillar and wildlife species.'
  },
  {
    id: 'paper-birch',
    commonName: 'Paper Birch',
    scientificName: 'Betula papyrifera',
    category: 'tree',
    wikiTitle: 'Betula_papyrifera',
    clues: [
      'Chalky white bark that peels horizontally in thin papery strips',
      'Dark horizontal breathing slits (lenticels) on bark',
      'Oval, doubly toothed leaves with pointed tips'
    ],
    funFact: 'Native peoples crafted lightweight, waterproof canoes from large sheets of paper birch bark.'
  },
  {
    id: 'eastern-white-pine',
    commonName: 'Eastern White Pine',
    scientificName: 'Pinus strobus',
    category: 'tree',
    wikiTitle: 'Pinus_strobus',
    clues: [
      'Soft blue-green needles bundled in clusters of 5 (W-H-I-T-E = 5 letters!)',
      'Long, slender curved cones up to 6–8 inches long',
      'Tall, straight trunk with horizontal tiers of branches'
    ],
    funFact: 'You can always identify a white pine by counting 5 soft needles in each bundle—one for each letter in W-H-I-T-E.'
  },
  {
    id: 'quaking-aspen',
    commonName: 'Quaking Aspen',
    scientificName: 'Populus tremuloides',
    category: 'tree',
    wikiTitle: 'Populus_tremuloides',
    clues: [
      'Smooth greenish-white bark marked with dark horizontal scars',
      'Nearly round leaves with tiny teeth and flattened stems',
      'Leaves shimmer and flutter in even the lightest breeze'
    ],
    funFact: 'Aspen groves often share one giant underground root system, making them among the largest living organisms on Earth.'
  },
  {
    id: 'weeping-willow',
    commonName: 'Weeping Willow',
    scientificName: 'Salix babylonica',
    category: 'tree',
    wikiTitle: 'Salix_babylonica',
    clues: [
      'Graceful, curtain-like branches drooping nearly to the ground',
      'Long, narrow lance-shaped leaves',
      'Thrives beside ponds, creeks, and moist banks'
    ],
    funFact: 'Willow bark contains salicin, a natural compound that inspired modern aspirin.'
  },
  {
    id: 'coast-redwood',
    commonName: 'Coast Redwood',
    scientificName: 'Sequoia sempervirens',
    category: 'tree',
    wikiTitle: 'Sequoia_sempervirens',
    clues: [
      'Towering straight trunks with thick, fibrous reddish-brown bark',
      'Flat, sharp-pointed evergreen needles arranged like feather sprays',
      'Tiny egg-shaped cones only about 1 inch long'
    ],
    funFact: 'Coast redwoods are the tallest trees on Earth, soaring over 350 feet into coastal fog.'
  },
  {
    id: 'dandelion',
    commonName: 'Dandelion',
    scientificName: 'Taraxacum officinale',
    category: 'plant',
    wikiTitle: 'Taraxacum_officinale',
    clues: [
      'Bright sunny-yellow flower head made of dozens of tiny petals',
      'Jagged "lion\'s tooth" leaves growing in a low rosette',
      'Hollow stem holding milky sap and fluffy white seed puffball'
    ],
    funFact: 'The name comes from French "dent-de-lion" ("lion\'s tooth") because of its jagged leaf edges.'
  },
  {
    id: 'white-clover',
    commonName: 'White Clover',
    scientificName: 'Trifolium repens',
    category: 'plant',
    wikiTitle: 'Trifolium_repens',
    clues: [
      'Three rounded leaflets, each often marked with a pale chevron V',
      'Globular white-to-pinkish flower pom-poms',
      'Low creeping stems common in lawns and meadows'
    ],
    funFact: 'Clover roots partner with helpful bacteria to pull nitrogen from the air and naturally enrich the soil.'
  },
  {
    id: 'common-milkweed',
    commonName: 'Common Milkweed',
    scientificName: 'Asclepias syriaca',
    category: 'plant',
    wikiTitle: 'Asclepias_syriaca',
    clues: [
      'Broad, thick opposite leaves with prominent pale central veins',
      'Round clusters of fragrant dusty-pink star-shaped flowers',
      'Bumpy green seedpods filled with silky parachute fluff'
    ],
    funFact: 'Milkweed is the sole host plant where Monarch butterflies lay their eggs and caterpillars feed.'
  },
  {
    id: 'sunflower',
    commonName: 'Sunflower',
    scientificName: 'Helianthus annuus',
    category: 'plant',
    wikiTitle: 'Helianthus_annuus',
    clues: [
      'Large golden-rayed flower disk packed with spiraling seeds',
      'Rough, hairy heart-shaped leaves along a sturdy tall stem',
      'Young flower buds track the sun across the sky'
    ],
    funFact: 'A single giant sunflower head is actually a composite of up to 1,000–2,000 tiny individual flowers.'
  },
  {
    id: 'sword-fern',
    commonName: 'Sword Fern',
    scientificName: 'Polystichum munitum',
    category: 'plant',
    wikiTitle: 'Polystichum_munitum',
    clues: [
      'Arching dark-green fronds emerging from coiled fiddleheads',
      'Each leaflet has a tiny upward "sword hilt" thumb at its base',
      'Reproduces via tiny brown spore dots (sori) under the fronds'
    ],
    funFact: 'Ferns have no flowers or seeds—they have been growing on Earth since long before the dinosaurs.'
  },
  {
    id: 'cattail',
    commonName: 'Broadleaf Cattail',
    scientificName: 'Typha latifolia',
    category: 'plant',
    wikiTitle: 'Typha_latifolia',
    clues: [
      'Tall, flat sword-like leaves rising straight from shallow water',
      'Unmistakable velvety dark-brown cylindrical seed spike',
      'Grows in dense stands around ponds and wetlands'
    ],
    funFact: 'A single cattail spike can burst open in late fall to release more than 200,000 fluffy wind-blown seeds.'
  },
  {
    id: 'poison-ivy',
    commonName: 'Poison Ivy',
    scientificName: 'Toxicodendron radicans',
    category: 'plant',
    wikiTitle: 'Toxicodendron_radicans',
    safetyWarning: 'Safety Alert: "Leaves of three, let it be!" Do not touch—causes an itchy rash.',
    clues: [
      'Compound leaf with 3 leaflets; the middle leaflet sits on a longer stem',
      'Leaf edges may be smooth, notched, or lobed ("mitten-shaped")',
      'Grows as a low shrub or a fuzzy, rootlet-covered climbing vine'
    ],
    funFact: 'Birds eat poison ivy\'s white fall berries without any trouble, though the plant\'s urushiol oil irritates human skin.'
  }
];

const PHONICS = [
  { letter: 'a', word: 'Apple', phoneme: '/ă/ as in apple', wikiTitle: 'Apple', search: 'Red apple fruit', matchPosition: 'start' },
  { letter: 'b', word: 'Bear', phoneme: '/b/ as in bear', wikiTitle: 'Brown_bear', search: 'Brown bear Ursus arctos', matchPosition: 'start' },
  { letter: 'c', word: 'Cat', phoneme: '/k/ as in cat', wikiTitle: 'Cat', search: 'Domestic cat portrait', matchPosition: 'start' },
  { letter: 'd', word: 'Dog', phoneme: '/d/ as in dog', wikiTitle: 'Golden_Retriever', search: 'Golden retriever dog', matchPosition: 'start' },
  { letter: 'e', word: 'Elephant', phoneme: '/ĕ/ as in elephant', wikiTitle: 'African_bush_elephant', search: 'African elephant Loxodonta', matchPosition: 'start' },
  { letter: 'f', word: 'Frog', phoneme: '/f/ as in frog', wikiTitle: 'American_green_tree_frog', search: 'Green tree frog', matchPosition: 'start' },
  { letter: 'g', word: 'Goat', phoneme: '/g/ as in goat', wikiTitle: 'Goat', search: 'Domestic goat Capra', matchPosition: 'start' },
  { letter: 'h', word: 'Hat', phoneme: '/h/ as in hat', wikiTitle: 'Straw_hat', search: 'Straw hat', matchPosition: 'start' },
  { letter: 'i', word: 'Igloo', phoneme: '/ĭ/ as in igloo', wikiTitle: 'Igloo', search: 'Igloo snow', matchPosition: 'start' },
  { letter: 'j', word: 'Jellyfish', phoneme: '/j/ as in jellyfish', wikiTitle: 'Aurelia_aurita', search: 'Moon jellyfish Aurelia', matchPosition: 'start' },
  { letter: 'k', word: 'Kite', phoneme: '/k/ as in kite', wikiTitle: 'Kite', search: 'Kite flying sky', matchPosition: 'start' },
  { letter: 'l', word: 'Lion', phoneme: '/l/ as in lion', wikiTitle: 'Lion', search: 'Male lion Panthera leo', matchPosition: 'start' },
  { letter: 'm', word: 'Moon', phoneme: '/m/ as in moon', wikiTitle: 'Moon', search: 'Full moon astronomy', matchPosition: 'start' },
  { letter: 'n', word: 'Nest', phoneme: '/n/ as in nest', wikiTitle: 'Bird_nest', search: 'Bird nest eggs', matchPosition: 'start' },
  { letter: 'o', word: 'Octopus', phoneme: '/ŏ/ as in octopus', wikiTitle: 'Common_octopus', search: 'Common octopus Octopus vulgaris', matchPosition: 'start' },
  { letter: 'p', word: 'Penguin', phoneme: '/p/ as in penguin', wikiTitle: 'Emperor_penguin', search: 'Emperor penguin', matchPosition: 'start' },
  { letter: 'q', word: 'Quilt', phoneme: '/kw/ as in quilt', wikiTitle: 'Quilting', search: 'Patchwork quilt', matchPosition: 'start' },
  { letter: 'r', word: 'Rabbit', phoneme: '/r/ as in rabbit', wikiTitle: 'European_rabbit', search: 'Rabbit Oryctolagus', matchPosition: 'start' },
  { letter: 's', word: 'Sun', phoneme: '/s/ as in sun', wikiTitle: 'Sun', search: 'Sun blue sky', matchPosition: 'start' },
  { letter: 't', word: 'Turtle', phoneme: '/t/ as in turtle', wikiTitle: 'Painted_turtle', search: 'Painted turtle Chrysemys', matchPosition: 'start' },
  { letter: 'u', word: 'Umbrella', phoneme: '/ŭ/ as in umbrella', wikiTitle: 'Umbrella', search: 'Colorful umbrella', matchPosition: 'start' },
  { letter: 'v', word: 'Violin', phoneme: '/v/ as in violin', wikiTitle: 'Violin', search: 'Violin instrument', matchPosition: 'start' },
  { letter: 'w', word: 'Watermelon', phoneme: '/w/ as in watermelon', wikiTitle: 'Watermelon', search: 'Watermelon slice', matchPosition: 'start' },
  { letter: 'x', word: 'Fox', phoneme: '/ks/ as in fox', wikiTitle: 'Red_fox', search: 'Red fox Vulpes vulpes', matchPosition: 'end' },
  { letter: 'y', word: 'Yarn', phoneme: '/y/ as in yarn', wikiTitle: 'Yarn', search: 'Wool yarn balls', matchPosition: 'start' },
  { letter: 'z', word: 'Zebra', phoneme: '/z/ as in zebra', wikiTitle: 'Plains_zebra', search: 'Plains zebra Equus quagga', matchPosition: 'start' }
];

async function buildUsMap() {
  const dest = path.join(PUBLIC_MEDIA, 'maps', 'us-states.svg');
  const info = await getCommonsFileInfo('File:Blank_US_Map_(states_only).svg');
  const raw = await fetch(info.url, { headers: HEADERS }).then((r) => r.text());
  // Ensure responsive viewBox exists
  let cleaned = raw;
  if (!/viewBox=/i.test(cleaned)) {
    cleaned = cleaned.replace('<svg ', '<svg viewBox="0 0 959 593" ');
  }
  await fs.writeFile(dest, cleaned, 'utf8');
  console.log('Saved us-states.svg');
}

const NORTH_AMERICA_CODES = new Set([
  'us', 'ca', 'mx', 'gl', 'gt', 'bz', 'hn', 'sv', 'ni', 'cr', 'pa',
  'cu', 'jm', 'ht', 'do', 'bs', 'bb', 'tt', 'ag', 'dm', 'gd', 'kn',
  'lc', 'vc', 'pr', 'vi', 'gp', 'mq', 'aw', 'cw', 'sx', 'bq', 'bm',
  'ky', 'tc', 'vg', 'ai', 'ms', 'bl', 'mf', 'pm'
]);

const CONTINENT_BY_COLOR = {
  '#76a9bb': 'north-america',
  '#bae339': 'north-america',
  '#46aa46': 'south-america',
  '#9976bb': 'europe',
  '#ded447': 'africa',
  '#d64c4c': 'asia',
  '#ada874': 'asia',
  '#9f4c62': 'asia',
  '#e79b46': 'australia',
  '#ffffff': 'antarctica'
};

function roundSvgNumbers(d) {
  return d.replace(/(-?\d+\.\d{2,})/g, (m) => Number(m).toFixed(1));
}

async function buildWorldMap() {
  const dest = path.join(PUBLIC_MEDIA, 'maps', 'world-continents.svg');
  const info = await getCommonsFileInfo('File:Continents_colour.svg');
  const raw = await fetch(info.url, { headers: HEADERS }).then((r) => r.text());

  const buckets = {
    'north-america': [],
    'south-america': [],
    europe: [],
    africa: [],
    asia: [],
    australia: [],
    antarctica: []
  };

  function resolveContinentFromAttrs(attrs, fallback) {
    const idMatch = attrs.match(/\bid="([a-z]{2})(?:[-_"]|$)/i);
    const fillMatch = attrs.match(/fill:\s*(#[0-9a-f]{6})/i);
    const code = idMatch?.[1]?.toLowerCase();
    const color = fillMatch?.[1]?.toLowerCase();

    if (code === 'aq') return 'antarctica';
    if (code === 'gf') return 'south-america';
    if (color && CONTINENT_BY_COLOR[color]) return CONTINENT_BY_COLOR[color];
    if (code && NORTH_AMERICA_CODES.has(code)) return 'north-america';
    return fallback;
  }

  const stack = [{ continent: null, transform: null }];
  const tagRegex = /<\/g>|<g\b([^>]*)>|<path\b([^>]*)>/gi;

  for (const match of raw.matchAll(tagRegex)) {
    const full = match[0];
    if (full.startsWith('</g')) {
      if (stack.length > 1) stack.pop();
      continue;
    }

    const parent = stack[stack.length - 1];
    if (full.startsWith('<g')) {
      const attrs = match[1] || '';
      const selfClosing = attrs.trim().endsWith('/');
      const tfMatch = attrs.match(/\btransform="([^"]+)"/);
      const cont = resolveContinentFromAttrs(attrs, parent.continent);
      const tf = tfMatch?.[1] || parent.transform;
      if (!selfClosing) {
        stack.push({ continent: cont, transform: tf });
      }
      continue;
    }

    const attrs = match[2] || '';
    if (attrs.includes('id="ocean"') || attrs.includes('#9dc4e6')) continue;
    const dMatch = attrs.match(/\bd="([^"]+)"/);
    if (!dMatch) continue;

    const cont = resolveContinentFromAttrs(attrs, parent.continent);
    const tfMatch = attrs.match(/\btransform="([^"]+)"/);
    const tf = tfMatch?.[1] || parent.transform;
    if (cont && buckets[cont]) {
      const tfAttr = tf ? ` transform="${tf}"` : '';
      buckets[cont].push(`<path d="${roundSvgNumbers(dMatch[1])}"${tfAttr}/>`);
    }
  }

  const groupXml = Object.entries(buckets)
    .map(
      ([contId, paths]) =>
        `  <g class="continent" id="${contId}" data-continent="${contId}">\n    ${paths.join('\n    ')}\n  </g>`
    )
    .join('\n');

  const outSvg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="82.992 45.607 2528.5721 1428.3294" class="world-map-svg">
  <title>World Continents Blank Map (derived from Wikimedia Commons Continents_colour.svg, CC BY-SA 3.0)</title>
${groupXml}
</svg>
`;
  await fs.writeFile(dest, outSvg, 'utf8');
  console.log('Saved world-continents.svg', Object.fromEntries(Object.entries(buckets).map(([k, v]) => [k, v.length])));
}

async function fetchBirds() {
  const out = [];
  for (const bird of BIRDS) {
    console.log(`Bird: ${bird.commonName}`);
    let imgInfo = await findWikipediaLeadImage(bird.wikiTitle);
    if (!imgInfo) {
      imgInfo = await searchCommonsImage(`${bird.commonName} ${bird.scientificName}`);
    }
    if (!imgInfo) {
      throw new Error(`No photo found for ${bird.commonName}`);
    }

    const rawImg = path.join(TMP_DIR, `bird-${bird.id}.img`);
    const webpPath = path.join(PUBLIC_MEDIA, 'birds', `${bird.id}.webp`);
    await downloadFile(imgInfo.thumbUrl, rawImg);
    await transcodeToWebp(rawImg, webpPath, 560, 420);

    const audioInfo = await searchCommonsAudio([
      `${bird.scientificName} ogg`,
      `${bird.commonName} ogg`,
      `${bird.scientificName} mp3`,
      `${bird.commonName} call`
    ]);
    if (!audioInfo) {
      throw new Error(`No audio found for ${bird.commonName}`);
    }

    const rawAudio = path.join(TMP_DIR, `bird-${bird.id}.aud`);
    const mp3Path = path.join(PUBLIC_MEDIA, 'birds', `${bird.id}.mp3`);
    await downloadFile(audioInfo.url, rawAudio);
    await transcodeAudioToMp3(rawAudio, mp3Path, 5);
    const duration = await probeDuration(mp3Path);

    out.push({
      id: bird.id,
      commonName: bird.commonName,
      scientificName: bird.scientificName,
      image: `media/birds/${bird.id}.webp`,
      audio: `media/birds/${bird.id}.mp3`,
      audioDurationSec: Number(duration.toFixed(2)),
      mnemonic: bird.mnemonic,
      habitat: bird.habitat,
      fieldMarks: bird.fieldMarks,
      imageCredit: imgInfo.credit,
      imageLicense: imgInfo.license,
      imageSource: imgInfo.sourceUrl,
      audioCredit: audioInfo.credit,
      audioLicense: audioInfo.license,
      audioSource: audioInfo.sourceUrl
    });
  }
  await fs.writeFile(path.join(DATA_DIR, 'birds.json'), JSON.stringify(out, null, 2), 'utf8');
}

async function fetchPlants() {
  const out = [];
  for (const plant of PLANTS) {
    console.log(`Plant: ${plant.commonName}`);
    let imgInfo = await findWikipediaLeadImage(plant.wikiTitle);
    if (!imgInfo) {
      imgInfo = await searchCommonsImage(`${plant.commonName} ${plant.scientificName}`);
    }
    if (!imgInfo) {
      throw new Error(`No photo found for ${plant.commonName}`);
    }

    const rawImg = path.join(TMP_DIR, `plant-${plant.id}.img`);
    const webpPath = path.join(PUBLIC_MEDIA, 'plants', `${plant.id}.webp`);
    await downloadFile(imgInfo.thumbUrl, rawImg);
    await transcodeToWebp(rawImg, webpPath, 560, 420);

    out.push({
      id: plant.id,
      commonName: plant.commonName,
      scientificName: plant.scientificName,
      category: plant.category,
      image: `media/plants/${plant.id}.webp`,
      clues: plant.clues,
      funFact: plant.funFact,
      ...(plant.safetyWarning ? { safetyWarning: plant.safetyWarning } : {}),
      imageCredit: imgInfo.credit,
      imageLicense: imgInfo.license,
      imageSource: imgInfo.sourceUrl
    });
  }
  await fs.writeFile(path.join(DATA_DIR, 'plants.json'), JSON.stringify(out, null, 2), 'utf8');
}

async function fetchPhonics() {
  const out = [];
  for (const item of PHONICS) {
    console.log(`Phonics: ${item.letter.toUpperCase()} - ${item.word}`);
    let imgInfo = item.wikiTitle ? await findWikipediaLeadImage(item.wikiTitle) : null;
    if (!imgInfo) {
      imgInfo = await searchCommonsImage(item.search);
    }
    if (!imgInfo) {
      throw new Error(`No photo found for phonics ${item.word}`);
    }

    const rawImg = path.join(TMP_DIR, `phonics-${item.letter}.img`);
    const webpPath = path.join(PUBLIC_MEDIA, 'phonics', `${item.letter}.webp`);
    await downloadFile(imgInfo.thumbUrl, rawImg);
    await transcodeToWebp(rawImg, webpPath, 480, 360);

    let audioRel = null;
    const audioInfo = await searchCommonsAudio([`File:En-us-${item.word.toLowerCase()}.ogg`]);
    if (audioInfo && audioInfo.title.toLowerCase().includes(item.word.toLowerCase())) {
      const rawAudio = path.join(TMP_DIR, `phonics-${item.letter}.aud`);
      const mp3Path = path.join(PUBLIC_MEDIA, 'phonics', `${item.letter}-word.mp3`);
      await downloadFile(audioInfo.url, rawAudio);
      await transcodeAudioToMp3(rawAudio, mp3Path, 2.2);
      audioRel = `media/phonics/${item.letter}-word.mp3`;
    }

    out.push({
      letter: item.letter,
      upper: item.letter.toUpperCase(),
      word: item.word,
      phoneme: item.phoneme,
      matchPosition: item.matchPosition,
      isVowel: ['a', 'e', 'i', 'o', 'u'].includes(item.letter),
      image: `media/phonics/${item.letter}.webp`,
      ...(audioRel ? { wordAudio: audioRel } : {}),
      imageCredit: imgInfo.credit,
      imageLicense: imgInfo.license,
      imageSource: imgInfo.sourceUrl
    });
  }
  await fs.writeFile(path.join(DATA_DIR, 'phonics.json'), JSON.stringify(out, null, 2), 'utf8');
}

async function fixQaItems() {
  const birdFixes = {
    'northern-cardinal': 'File:A Male Northern Cardinal.jpg',
    'red-winged-blackbird': 'File:Agelaius phoeniceus male, Yosemite National Park - Diliff.jpg'
  };
  const birds = JSON.parse(await fs.readFile(path.join(DATA_DIR, 'birds.json'), 'utf8'));
  for (const bird of birds) {
    const fileTitle = birdFixes[bird.id];
    if (!fileTitle) continue;
    console.log(`Fixing bird photo: ${bird.commonName}`);
    const imgInfo = await getCommonsFileInfo(fileTitle);
    if (imgInfo) {
      const rawImg = path.join(TMP_DIR, `fix-bird-${bird.id}.img`);
      await downloadFile(imgInfo.thumbUrl, rawImg);
      await transcodeToWebp(rawImg, path.join(PUBLIC_MEDIA, 'birds', `${bird.id}.webp`), 560, 420);
      bird.imageCredit = imgInfo.credit;
      bird.imageLicense = imgInfo.license;
      bird.imageSource = imgInfo.sourceUrl;
    }
  }
  await fs.writeFile(path.join(DATA_DIR, 'birds.json'), JSON.stringify(birds, null, 2), 'utf8');

  const phonicsFixes = {
    h: 'File:Baseball cap.jpg',
    i: 'File:Igloo.jpg',
    q: 'File:Quilt03.jpg',
    r: 'File:Eastern cotton tail sitting.jpg',
    s: 'File:Golden Sunset Clouds.jpg',
    v: 'File:D800 A4339 viool.jpg'
  };
  const phonics = JSON.parse(await fs.readFile(path.join(DATA_DIR, 'phonics.json'), 'utf8'));
  for (const card of phonics) {
    const fileTitle = phonicsFixes[card.letter];
    if (!fileTitle) continue;
    console.log(`Fixing phonics photo: ${card.upper} - ${card.word}`);
    const imgInfo = await getCommonsFileInfo(fileTitle);
    if (imgInfo) {
      const rawImg = path.join(TMP_DIR, `fix-phonics-${card.letter}.img`);
      await downloadFile(imgInfo.thumbUrl, rawImg);
      await transcodeToWebp(rawImg, path.join(PUBLIC_MEDIA, 'phonics', `${card.letter}.webp`), 480, 360);
      card.imageCredit = imgInfo.credit;
      card.imageLicense = imgInfo.license;
      card.imageSource = imgInfo.sourceUrl;
    }
  }
  await fs.writeFile(path.join(DATA_DIR, 'phonics.json'), JSON.stringify(phonics, null, 2), 'utf8');
}

async function main() {
  await fs.mkdir(path.join(PUBLIC_MEDIA, 'birds'), { recursive: true });
  await fs.mkdir(path.join(PUBLIC_MEDIA, 'plants'), { recursive: true });
  await fs.mkdir(path.join(PUBLIC_MEDIA, 'phonics'), { recursive: true });
  await fs.mkdir(path.join(PUBLIC_MEDIA, 'maps'), { recursive: true });
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.mkdir(TMP_DIR, { recursive: true });

  const fixQa = process.argv.includes('--fix-qa');
  const onlyArg = process.argv.find((a) => a.startsWith('--only='));
  const only = onlyArg ? new Set(onlyArg.slice('--only='.length).split(',')) : null;

  try {
    if (fixQa) {
      await fixQaItems();
    } else {
      if (!only || only.has('maps')) {
        await buildUsMap();
        await buildWorldMap();
      }
      if (!only || only.has('birds')) await fetchBirds();
      if (!only || only.has('plants')) await fetchPlants();
      if (!only || only.has('phonics')) await fetchPhonics();
    }
    console.log('All media fetched and transcoded successfully.');
  } finally {
    await fs.rm(TMP_DIR, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
