// ---------- Fusion engine: any two creatures fuse, and the child can fuse again, up to rank 4 (Epic).
// The first parent is the Line (body and name carry on). The second is grafted into the next free slot: head, wings, tail, arms. When no slot fits it gives pattern and glow only.
const FX={},FX_RANK=['Basic','Fusion','Greater Fusion','Super Fusion','Epic Fusion'],FX_SLOTS=[['head',/^(head|jaw)/],['wings',/^(wing|fin)/],['tail',/^tail/],['arms',/^(arm|claw)/]];
// attack recipes for the creatures in the lab: delivery, shape, timing, element, rider
const FX_AB={hat:['Pulse','cone','at once','Fire','spreads on death'],wyv:['Bolt','line','at once','Fire','pierces'],gol:['Plant','zone','on a timer','Earth','taunts'],lynx:['Dash','one target','after a wind-up','Ice','hunts elites'],rime:['Pulse','ring','at once','Ice','splits in three'],
  firefly:['Beam','line','held','Light','heals you on kills'],shade:['Bite','one target','at once','Dark','jumps on death'],newt:['Lob','chain','on a timer','Lightning','marks targets'],familiar:['Bite','one target','at once','Lightning','sets off marks'],mole:['Drop','zone','after a wind-up','Earth','staggers'],
  toad:['Lob','zone','on a timer','Poison','leaves a puddle'],hedgehog:['Dash','line','when you are hurt','Poison','fires spines'],ferret:['Dash','chain','at once','Wind','bounces between enemies'],ray:['Beam','line','held','Wind','pulls enemies in'],imp:['Bite','one target','at once','Fire','costs 1 LP, hits 40% harder'],
  bonepup:['Bite','one target','at once','Dark','bites harder at low LP'],crab:['Bite','one target','at once','Earth','kills can drop a coin'],kit:['Bolt','chain','on a timer','Light','grows with coins held']};
/*FXAB2*/const FX_AB2={"cinder-hatchling":["Lob","zone","on a timer","Fire",[]],
  "kiln-snail":["Plant","zone","on a timer","Fire",["taunts"]],
  "ember-wyvern":["Bolt","line","at once","Fire",["pierces"]],
  "wick-moth":["Beam","line","held","Fire",[]],
  "smolder-imp":["Bite","one target","at once","Fire",["costs 1 LP, hits harder"]],
  "ash-fledgling":["Mark","chain","at once","Fire",["marks targets"]],
  "volt-beetle":["Dash","chain","at once","Lightning",["chains to 2 more"]],
  "static-puff":["Pulse","ring","at once","Lightning",[]],
  "rune-newt":["Mark","chain","at once","Lightning",["marks targets"]],
  "coil-eel":["Bite","one target","at once","Lightning",[]],
  "sigil-familiar":["Seeker","one target","at once","Lightning",[]],
  "thunder-cub":["Pulse","chain","at once","Lightning",["chains to 2 more"]],
  "rime-sprite":["Pulse","ring","at once","Ice",["splits in three"]],
  "snowshoe-hare":["Dash","line","at once","Ice",[]],
  "frost-lynx":["Dash","line","at once","Ice",["hunts elites"]],
  "tusk-pup":["Plant","zone","on a timer","Ice",["taunts"]],
  "hail-owl":["Lob","zone","on a timer","Ice",[]],
  "aurora-fawn":["Drop","zone","after a wind-up","Ice",[]],
  "sun-gecko":["Bite","one target","at once","Light",[]],
  "halo-dove":["Plant","zone","on a timer","Light",[]],
  "lantern-firefly":["Beam","line","held","Light",["heals you on kills"]],
  "prism-snail":["Beam","line","held","Light",["splits in three"]],
  "lucky-kit":["Bolt","chain","at once","Light",["chains to 2 more","grows with coins held"]],
  "dawn-cub":["Plant","zone","on a timer","Light",["taunts"]],
  "bone-pup":["Bite","one target","at once","Dark",["bites harder at low LP"]],
  "ink-bat":["Lob","zone","on a timer","Dark",[]],
  "hollow-shade":["Bite","one target","at once","Dark",["jumps on death"]],
  "grave-pangolin":["Plant","zone","on a timer","Dark",[]],
  "mirror-cat":["Beam","line","held","Dark",[]],
  "eclipse-raven":["Mark","chain","at once","Dark",["marks targets"]],
  "pebble-golemling":["Plant","zone","on a timer","Earth",["taunts"]],
  "coin-crab":["Bite","one target","at once","Earth",["kills can drop a coin"]],
  "burrow-mole":["Drop","zone","after a wind-up","Earth",[]],
  "geode-armadillo":["Plant","chain","on a timer","Earth",["chains to 2 more"]],
  "amber-mantis":["Bite","one target","at once","Earth",[]],
  "menhir-calf":["Plant","zone","on a timer","Earth",[]],
  "bog-toad":["Lob","zone","on a timer","Poison",["leaves a puddle"]],
  "spore-cap":["Pulse","ring","at once","Poison",[]],
  "thornback-hedgehog":["Dash","line","when you are hurt","Poison",["fires spines"]],
  "vine-serpent":["Bite","one target","at once","Poison",["hunts elites"]],
  "nectar-wasp":["Bolt","line","at once","Poison",["pierces"]],
  "orchid-chameleon":["Beam","line","held","Poison",[]],
  "puff-sparrow":["Bolt","line","at once","Wind",["pierces"]],
  "dust-bunny":["Mark","chain","at once","Wind",["splits in three"]],
  "gale-ferret":["Dash","chain","at once","Wind",["chains to 2 more"]],
  "zephyr-jelly":["Beam","line","held","Wind",["jumps on death"]],
  "kite-ray":["Beam","line","held","Wind",["pulls enemies in"]],
  "cyclone-crane":["Plant","zone","on a timer","Wind",[]],
  "lava-skink":["Bite","one target","at once","Fire",["leaves a puddle"]],
  "comet-koi":["Lob","zone","on a timer","Fire",[]],
  "spark-mouse":["Mark","chain","at once","Lightning",["chains to 2 more"]],
  "storm-heron":["Drop","zone","after a wind-up","Lightning",[]],
  "slide-penguin":["Bite","one target","at once","Ice",[]],
  "crystal-moth":["Bolt","chain","at once","Ice",["chains to 2 more"]],
  "sunbeam-finch":["Bolt","line","at once","Light",["pierces"]],
  "star-axolotl":["Beam","line","held","Light",[]],
  "dusk-moth":["Mark","chain","at once","Dark",["marks targets"]],
  "hex-spider":["Pulse","ring","at once","Dark",[]],
  "sling-meerkat":["Bolt","line","at once","Earth",["pierces"]],
  "fossil-raptor":["Bite","one target","at once","Earth",[]],
  "gourd-beetle":["Pulse","cone","at once","Poison",["taunts"]],
  "pitcher-hound":["Lob","zone","on a timer","Poison",[]],
  "leaf-glider":["Lob","zone","on a timer","Wind",[]],
  "echo-bat":["Beam","line","held","Wind",[]],
  "bellows-toad":["Beam","line","held","Fire",[]],
  "anvil-crab":["Plant","zone","on a timer","Fire",["taunts"]],
  "spark-hound":["Bite","one target","at once","Fire",[]],
  "tongs-mantis":["Mark","chain","at once","Fire",["marks targets"]],
  "slag-slug":["Pulse","ring","at once","Fire",[]],
  "rivet-woodpecker":["Bolt","line","at once","Fire",["pierces"]],
  "crucible-tortoise":["Plant","zone","on a timer","Fire",["taunts"]],
  "hammer-ram":["Bite","one target","at once","Fire",[]],
  "magma-pup":["Bite","one target","at once","Fire",["leaves a puddle"]],
  "vent-shrimp":["Bolt","line","at once","Fire",["pierces"]],
  "cinder-vole":["Mark","chain","at once","Fire",["marks targets"]],
  "pumice-ibex":["Plant","zone","on a timer","Fire",["taunts"]],
  "geyser-frog":["Lob","zone","on a timer","Fire",[]],
  "obsidian-shrike":["Bolt","line","at once","Fire",["pierces"]],
  "caldera-boar":["Dash","line","at once","Fire",[]],
  "pyroclast-condor":["Lob","zone","on a timer","Fire",[]],
  "tallow-mouse":["Beam","line","held","Fire",[]],
  "wax-beetle":["Plant","zone","on a timer","Fire",[]],
  "flicker-bat":["Lob","zone","on a timer","Fire",[]],
  "lamp-lizard":["Drop","zone","after a wind-up","Fire",[]],
  "soot-sparrow":["Pulse","ring","at once","Fire",[]],
  "lantern-carp":["Beam","line","held","Fire",[]],
  "taper-stoat":["Bite","one target","at once","Fire",[]],
  "votive-stag":["Bolt","line","at once","Fire",["pierces"]],
  "sand-fennec":["Mark","chain","at once","Fire",["marks targets"]],
  "scorch-scorpion":["Bolt","line","at once","Fire",["pierces"]],
  "heat-lark":["Beam","line","held","Fire",[]],
  "dune-tortoise":["Plant","zone","on a timer","Fire",[]],
  "mirage-jackrabbit":["Mark","chain","at once","Fire",["marks targets"]],
  "solar-cobra":["Lob","zone","on a timer","Fire",[]],
  "noon-vulture":["Pulse","ring","at once","Fire",[]],
  "zenith-lion":["Beam","line","held","Fire",[]],
  "drizzle-duck":["Beam","chain","held","Lightning",["chains to 2 more"]],
  "nimbus-sheep":["Plant","zone","on a timer","Lightning",[]],
  "bolt-swallow":["Bolt","line","at once","Lightning",["pierces"]],
  "squall-otter":["Bite","one target","at once","Lightning",[]],
  "rumble-toad":["Pulse","ring","at once","Lightning",[]],
  "fork-stork":["Bolt","line","at once","Lightning",["pierces"]],
  "anvil-cloud-ram":["Dash","line","at once","Lightning",[]],
  "tempest-ox":["Pulse","ring","at once","Lightning",[]],
  "lode-snail":["Bolt","line","at once","Lightning",["pierces"]],
  "filing-hedgehog":["Bolt","line","when you are hurt","Lightning",["fires spines"]],
  "copper-mink":["Dash","line","at once","Lightning",[]],
  "dynamo-hamster":["Beam","line","held","Lightning",[]],
  "relay-pigeon":["Mark","chain","at once","Lightning",["marks targets"]],
  "solenoid-python":["Mark","chain","at once","Lightning",["hunts elites"]],
  "capacitor-clam":["Dash","line","at once","Lightning",[]],
  "railspike-narwhal":["Drop","zone","after a wind-up","Lightning",[]],
  "lure-angler":["Mark","chain","at once","Lightning",["pulls enemies in"]],
  "glow-squid":["Bolt","line","at once","Lightning",["pierces"]],
  "jelly-lantern":["Bolt","line","at once","Lightning",["pierces"]],
  "flash-shrimp":["Pulse","ring","at once","Lightning",[]],
  "volt-ray":["Dash","line","at once","Lightning",[]],
  "signal-cuttle":["Beam","line","held","Lightning",[]],
  "abyss-eel":["Bite","one target","at once","Lightning",[]],
  "beacon-whale":["Pulse","ring","at once","Lightning",["heals you on kills"]],
  "drum-beetle":["Pulse","ring","at once","Lightning",[]],
  "clap-seal":["Bite","one target","at once","Lightning",[]],
  "tap-finch":["Bolt","line","at once","Lightning",["pierces"]],
  "gong-tortoise":["Pulse","ring","at once","Lightning",[]],
  "rattle-viper":["Drop","zone","after a wind-up","Lightning",[]],
  "bass-bullfrog":["Plant","zone","on a timer","Lightning",[]],
  "cymbal-crane":["Beam","line","held","Lightning",[]],
  "thunder-gorilla":["Dash","chain","at once","Lightning",["chains to 2 more"]],
  "floe-seal":["Bite","one target","at once","Ice",[]],
  "calf-mammoth":["Lob","zone","on a timer","Ice",[]],
  "icicle-bat":["Drop","zone","after a wind-up","Ice",[]],
  "crevasse-mole":["Plant","zone","on a timer","Ice",[]],
  "serac-goat":["Pulse","ring","at once","Ice",[]],
  "moraine-bear":["Plant","zone","on a timer","Ice",[]],
  "berg-narwhal":["Bolt","line","at once","Ice",["pierces"]],
  "glacier-auroch":["Pulse","ring","at once","Ice",[]],
  "flurry-wren":["Bolt","line","at once","Ice",["pierces"]],
  "snowball-pika":["Mark","chain","at once","Ice",["marks targets"]],
  "drift-fox":["Dash","line","at once","Ice",[]],
  "powder-ptarmigan":["Pulse","ring","at once","Ice",[]],
  "mitten-lemur":["Beam","line","held","Ice",[]],
  "blizzard-ermine":["Bite","one target","at once","Ice",[]],
  "yule-reindeer":["Drop","zone","after a wind-up","Ice",[]],
  "whiteout-wolf":["Pulse","ring","at once","Ice",[]],
  "brine-krill":["Seeker","one target","at once","Ice",[]],
  "ice-crab":["Bite","one target","at once","Ice",[]],
  "harpoon-gull":["Bolt","line","at once","Ice",["pierces"]],
  "floe-otter":["Mark","chain","at once","Ice",["kills can drop a coin"]],
  "frost-urchin":["Bolt","line","when you are hurt","Ice",["fires spines"]],
  "pack-ice-orca":["Bite","one target","at once","Ice",[]],
  "polar-squid":["Mark","chain","at once","Ice",["marks targets"]],
  "kraken-calf":["Plant","zone","on a timer","Ice",[]],
  "shard-gecko":["Bite","one target","at once","Ice",[]],
  "prism-mite":["Beam","line","held","Ice",[]],
  "stalactite-sloth":["Drop","zone","after a wind-up","Ice",[]],
  "quartz-hermit":["Bolt","line","at once","Ice",["splits in three"]],
  "echo-salamander":["Bolt","chain","at once","Ice",["chains to 2 more"]],
  "geode-dormouse":["Mark","chain","at once","Ice",["marks targets"]],
  "facet-mantis":["Bite","one target","at once","Ice",["splits in three"]],
  "diamond-stag-beetle":["Plant","zone","on a timer","Ice",[]],
  "rooster-chick":["Beam","line","held","Light",[]],
  "dew-spider":["Mark","chain","at once","Light",["marks targets"]],
  "morning-lark":["Bolt","line","at once","Light",["pierces"]],
  "sunrise-koi":["Dash","line","at once","Light",[]],
  "daybreak-deer":["Bite","one target","at once","Light",[]],
  "glory-finch":["Beam","line","held","Light",[]],
  "aubade-swan":["Beam","line","held","Light",["heals you on kills"]],
  "first-light-horse":["Bite","one target","at once","Light",[]],
  "comet-tadpole":["Bolt","line","at once","Light",["pierces"]],
  "twinkle-mole":["Mark","chain","at once","Light",["marks targets"]],
  "nova-puffer":["Pulse","ring","at once","Light",[]],
  "orbit-hummingbird":["Bite","one target","at once","Light",[]],
  "meteor-pangolin":["Drop","zone","after a wind-up","Light",[]],
  "constellation-stag":["Beam","line","held","Light",[]],
  "pulsar-owl":["Beam","line","held","Light",[]],
  "galaxy-carp":["Mark","chain","at once","Light",["marks targets"]],
  "glass-frog":["Beam","line","held","Light",["splits in three"]],
  "mosaic-beetle":["Plant","zone","on a timer","Light",[]],
  "lens-dragonfly":["Bolt","line","at once","Light",["pierces"]],
  "rosette-butterfly":["Pulse","ring","at once","Light",[]],
  "tracery-spider":["Bolt","line","at once","Light",["pierces"]],
  "kaleido-peacock":["Pulse","cone","at once","Light",[]],
  "lead-line-lizard":["Bite","one target","at once","Light",[]],
  "cathedral-tortoise":["Beam","line","held","Light",[]],
  "chime-sparrow":["Pulse","chain","at once","Light",["chains to 2 more"]],
  "brass-snail":["Plant","zone","on a timer","Light",[]],
  "incense-moth":["Beam","line","held","Light",["heals you on kills"]],
  "offering-monkey":["Pulse","ring","at once","Light",["hunts elites","kills can drop a coin"]],
  "gilded-carp":["Bite","one target","at once","Light",["kills can drop a coin"]],
  "bell-crane":["Pulse","ring","at once","Light",[]],
  "guardian-lion-dog":["Plant","zone","on a timer","Light",[]],
  "jade-tortoise":["Beam","line","held","Light",[]],
  "worm-hatchling":["Mark","chain","at once","Dark",["marks targets"]],
  "tomb-rat":["Bite","one target","at once","Dark",[]],
  "candle-skull-crab":["Plant","zone","on a timer","Dark",["taunts"]],
  "carrion-crow":["Bolt","line","at once","Dark",["pierces"]],
  "coffin-mimic-snail":["Mark","chain","at once","Dark",["marks targets"]],
  "barrow-hound":["Bite","one target","at once","Dark",["hunts elites"]],
  "ossuary-vulture":["Lob","zone","on a timer","Dark",[]],
  "catacomb-serpent":["Plant","zone","on a timer","Dark",[]],
  "shade-mouse":["Mark","chain","at once","Dark",["marks targets"]],
  "gloom-toad":["Pulse","ring","at once","Dark",["pulls enemies in"]],
  "umbra-swift":["Bolt","line","at once","Dark",["pierces"]],
  "silhouette-cat":["Bite","one target","at once","Dark",[]],
  "eclipse-moth":["Beam","line","held","Dark",[]],
  "penumbra-panther":["Bite","one target","at once","Dark",[]],
  "dark-lantern-fish":["Mark","chain","at once","Dark",["marks targets"]],
  "midnight-elk":["Beam","line","held","Dark",[]],
  "crescent-hare":["Bite","one target","at once","Dark",[]],
  "tide-crab":["Plant","zone","on a timer","Dark",["pulls enemies in"]],
  "moth-of-the-new-moon":["Beam","line","held","Dark",[]],
  "howl-pup":["Pulse","ring","at once","Dark",[]],
  "lunar-jelly":["Drop","zone","after a wind-up","Dark",[]],
  "gibbous-owl":["Plant","zone","on a timer","Dark",[]],
  "selene-serpent":["Plant","zone","on a timer","Dark",[]],
  "full-moon-bear":["Bite","one target","at once","Dark",[]],
  "jitter-spider":["Drop","zone","after a wind-up","Dark",[]],
  "bad-dream-sheep":["Beam","line","held","Dark",[]],
  "closet-bat":["Bite","one target","at once","Dark",[]],
  "under-bed-gator":["Plant","zone","on a timer","Dark",[]],
  "fever-newt":["Pulse","ring","at once","Dark",["leaves a puddle"]],
  "sleep-paralysis-sloth":["Mark","chain","at once","Dark",["hunts elites"]],
  "night-mare":["Dash","line","at once","Dark",[]],
  "dreameater-tapir":["Beam","line","held","Dark",[]],
  "scree-marmot":["Beam","line","held","Earth",[]],
  "crag-goat":["Bite","one target","at once","Earth",[]],
  "boulder-pillbug":["Mark","chain","at once","Earth",["marks targets"]],
  "ridge-eagle":["Drop","zone","after a wind-up","Earth",[]],
  "cairn-tortoise":["Plant","zone","on a timer","Earth",[]],
  "landslide-bear":["Bite","one target","at once","Earth",[]],
  "summit-yak":["Dash","line","at once","Earth",[]],
  "peak-condor":["Bolt","line","at once","Earth",["pierces"]],
  "garnet-ant":["Bite","one target","at once","Earth",[]],
  "opal-skink":["Mark","chain","at once","Earth",["marks targets"]],
  "jade-cricket":["Beam","line","held","Earth",[]],
  "topaz-wasp":["Bolt","line","at once","Earth",["pierces"]],
  "ruby-tarantula":["Pulse","cone","at once","Earth",[]],
  "sapphire-kingfisher":["Bolt","line","at once","Earth",["kills can drop a coin"]],
  "emerald-tree-boa":["Plant","zone","on a timer","Earth",[]],
  "diamondback-rattler":["Bite","one target","at once","Earth",[]],
  "trilobite":["Plant","zone","on a timer","Earth",[]],
  "ammonite-snail":["Bolt","line","at once","Earth",["pierces"]],
  "amber-gnat":["Mark","chain","at once","Earth",["marks targets"]],
  "bone-digger-terrier":["Beam","line","held","Earth",[]],
  "tar-pit-toad":["Pulse","ring","at once","Earth",["leaves a puddle"]],
  "sabre-kitten":["Bite","one target","at once","Earth",["hunts elites"]],
  "thunder-lizard-hatchling":["Pulse","ring","at once","Earth",[]],
  "mammoth-skull-hermit":["Plant","zone","on a timer","Earth",[]],
  "sand-flea":["Bite","one target","at once","Earth",[]],
  "antlion-grub":["Mark","chain","at once","Earth",["marks targets"]],
  "dust-lark":["Bolt","line","at once","Earth",["pierces"]],
  "sidewinder":["Bite","one target","at once","Earth",[]],
  "camel-calf":["Beam","line","held","Earth",["heals you on kills"]],
  "sandstorm-hawk":["Pulse","ring","at once","Earth",[]],
  "sinkhole-worm":["Lob","zone","on a timer","Earth",[]],
  "dune-whale":["Pulse","ring","at once","Earth",[]],
  "mud-skipper":["Bite","one target","at once","Poison",[]],
  "reed-heron":["Bolt","line","at once","Poison",["pierces"]],
  "leech-cluster":["Beam","line","held","Poison",["hunts elites"]],
  "bog-lantern-bug":["Mark","chain","at once","Poison",["leaves a puddle"]],
  "mire-turtle":["Plant","zone","on a timer","Poison",[]],
  "fen-crocodile":["Bite","one target","at once","Poison",[]],
  "marsh-gas-puffer":["Bite","one target","at once","Poison",[]],
  "mangrove-crab-king":["Plant","zone","on a timer","Poison",[]],
  "puffball-mouse":["Pulse","ring","at once","Poison",[]],
  "mold-mite":["Mark","chain","at once","Poison",["jumps on death"]],
  "bracket-snail":["Plant","zone","on a timer","Poison",[]],
  "truffle-hog":["Beam","line","held","Poison",[]],
  "cordy-ant":["Mark","chain","at once","Poison",["marks targets"]],
  "inkcap-bat":["Bolt","line","at once","Poison",["pierces"]],
  "mycelium-mole":["Pulse","ring","at once","Poison",[]],
  "fairy-ring-elk":["Pulse","ring","at once","Poison",[]],
  "aphid-herd":["Bite","one target","at once","Poison",[]],
  "pollen-bee":["Beam","line","held","Poison",[]],
  "thistle-finch":["Lob","zone","on a timer","Poison",[]],
  "foxglove-fox":["Bite","one target","at once","Poison",[]],
  "nightshade-moth":["Pulse","ring","at once","Poison",[]],
  "oleander-mantis":["Bite","one target","at once","Poison",[]],
  "wolfsbane-wolf":["Bite","one target","at once","Poison",["hunts elites"]],
  "lotus-koi":["Lob","zone","on a timer","Poison",[]],
  "dart-frog":["Bolt","line","at once","Poison",["pierces"]],
  "centipede":["Bite","one target","at once","Poison",[]],
  "stink-beetle":["Beam","line","held","Poison",[]],
  "fang-bat":["Bite","one target","at once","Poison",["heals you on kills"]],
  "spitting-gecko":["Bolt","line","at once","Poison",["pierces"]],
  "coral-cobra":["Mark","chain","at once","Poison",["jumps on death"]],
  "komodo-whelp":["Drop","zone","after a wind-up","Poison",[]],
  "hydra-sprout":["Mark","chain","at once","Poison",["hunts elites"]],
  "chatter-starling":["Bolt","line","at once","Wind",["pierces"]],
  "gust-gosling":["Plant","zone","on a timer","Wind",[]],
  "swift-swift":["Bite","one target","at once","Wind",[]],
  "murmur-wren":["Beam","line","held","Wind",[]],
  "vee-goose":["Pulse","ring","at once","Wind",["splits in three"]],
  "scout-kestrel":["Mark","chain","at once","Wind",["hunts elites"]],
  "albatross":["Bolt","line","at once","Wind",["pierces"]],
  "thousand-wings":["Pulse","ring","at once","Wind",[]],
  "whirl-shrew":["Bite","one target","at once","Wind",[]],
  "dervish-beetle":["Bolt","line","at once","Wind",["pierces"]],
  "breeze-newt":["Pulse","cone","at once","Wind",[]],
  "spiral-snail":["Pulse","ring","at once","Wind",[]],
  "updraft-toad":["Mark","chain","at once","Wind",["marks targets"]],
  "funnel-spider":["Pulse","ring","at once","Wind",[]],
  "cyclone-hound":["Pulse","ring","at once","Wind",[]],
  "eye-of-the-storm-owl":["Plant","zone","on a timer","Wind",[]],
  "dandelion-mouse":["Bolt","line","at once","Wind",["pierces"]],
  "maple-bat":["Bite","one target","at once","Wind",[]],
  "thistledown-chick":["Mark","chain","at once","Wind",["marks targets"]],
  "pollen-drifter":["Beam","line","held","Wind",[]],
  "burr-hare":["Plant","zone","on a timer","Wind",[]],
  "kite-spider":["Drop","zone","after a wind-up","Wind",[]],
  "samara-mantis":["Bite","one target","at once","Wind",[]],
  "tumbleweed-ox":["Pulse","ring","at once","Wind",[]],
  "whistle-marmot":["Beam","line","held","Wind",[]],
  "reed-warbler":["Bolt","line","at once","Wind",["pierces"]],
  "hum-bee":["Pulse","ring","at once","Wind",[]],
  "pan-kid":["Mark","chain","at once","Wind",["marks targets"]],
  "flute-crane":["Beam","line","held","Wind",[]],
  "chorus-frog":["Pulse","ring","at once","Wind",["splits in three"]],
  "lyre-lizard":["Beam","line","held","Wind",[]],
  "aria-swan":["Mark","chain","at once","Wind",["marks targets"]]};/*END FXAB2*/
const FX_NAMED={tyrant:['hat','wyv'],strix:['newt','familiar'],colossus:['rime','lynx'],gloam:['firefly','shade'],tortoise:['gol','mole'],hydra:['toad','hedgehog'],roc:['ferret','ray'],manticore:['imp','bonepup'],hoard:['crab','kit']};
const FX_BIG={'one target':'line',line:'cone',cone:'ring',ring:'zone',zone:'wide zone','wide zone':'huge zone',chain:'long chain','long chain':'endless chain'};
const FX_REACT={'Fire+Ice':'Steam','Fire+Lightning':'Overload','Fire+Poison':'Blast','Fire+Wind':'Firestorm','Earth+Fire':'Magma','Ice+Lightning':'Shatter','Ice+Poison':'Preserve','Ice+Wind':'Blizzard','Earth+Ice':'Permafrost','Lightning+Poison':'Conduct','Lightning+Wind':'Thunderhead','Earth+Lightning':'Magnetise','Poison+Wind':'Miasma','Earth+Poison':'Overgrowth','Earth+Wind':'Sandstorm','Dark+Light':'Eclipse'};
const fxReact=(a,b)=>{const k=[a,b].sort().join('+');return FX_REACT[k]||(a==='Light'||b==='Light'?'Prism':a==='Dark'||b==='Dark'?'Hex':null)};
const fxSpecies=id=>{const m=/^hm-(.+)-\d$/.exec(id);return m?m[1]:id.replace(/\d$/,'')};
function fxMix(A,B){const els=[...new Set([...A.els,...B.els])].slice(0,3),riders=[...new Set([...B.riders,...A.riders])].slice(0,4);return{delivery:A.delivery,shape:FX_BIG[B.shape]||B.shape,timing:A.timing,els,riders}}
function fxAb(id){const sp=fxSpecies(id);if(FX_AB[sp]){const q=FX_AB[sp];return{delivery:q[0],shape:q[1],timing:q[2],els:[q[3]],riders:[q[4]].filter(Boolean)}}if(FX_AB2[sp]){const q=FX_AB2[sp];return{delivery:q[0],shape:q[1],timing:q[2],els:[q[3]],riders:q[4].slice()}}if(FX_NAMED[id]){const n=FX_NAMED[id];return fxMix(fxAb(n[0]),fxAb(n[1]))}return{delivery:'Bite',shape:'one target',timing:'at once',els:[],riders:[]}}
function fxOf(id){if(FX[id])return FX[id];const named=FX_NAMED[id];return FX[id]={line:id,rank:named?1:0,slots:{},anc:named?named.slice():[fxSpecies(id)],ab:fxAb(id),pts:named?550:250}}
function fxSentence(ab){const r=[];for(let i=0;i<ab.els.length;i++)for(let j=i+1;j<ab.els.length;j++){const x=fxReact(ab.els[i],ab.els[j]);if(x&&!r.includes(x))r.push(x)}return{parts:[['Delivery',ab.delivery],['Shape',ab.shape],['Timing',ab.timing],['Element',ab.els.join(' + ')||'none'],['Riders',ab.riders.join(', ')||'none']],react:r}}
function fxClean(v){v.each((x,y,z)=>v.get(x+1,y,z)||v.get(x-1,y,z)||v.get(x,y+1,z)||v.get(x,y-1,z)||v.get(x,y,z+1)||v.get(x,y,z-1)?null:0)}
// which slots would b fill on a? Up to two free ones per fusion, in the order head, wings, tail, arms. (none = hide, growths and glow only)
function fxSlots(a,b,A,B){const fa=fxOf(a),has=(M,re)=>M.parts.some(p=>re.test(p.name)||re.test(p.parent||'')),out=[];for(const[s,re]of FX_SLOTS){if(fa.slots[s]||!has(B,re))continue;if(s==='head'&&!(A.parts.some(p=>p.name==='head')&&B.parts.some(p=>p.name==='head')))continue;out.push(s);if(out.length>=2)break}return out}
function fxSlot(a,b,A,B){return fxSlots(a,b,A,B)[0]||null}
const fxH=s=>{let h=7;for(let i=0;i<s.length;i++)h=(h*31+s.charCodeAt(i))>>>0;return h},FX_CREST=/^(tower|wisp|ring|frill|crest|horn|shell|spike|mane|crown)/,FX_HIDE=['saddle','haunch','stripes','patches'],FX_GROW=['mantle','rump','none'];
const FX_ELS=['Fire','Ice','Lightning','Poison','Wind','Earth','Light','Dark'],FX_SECRET=['split','puddle','chain','pull','heal','jump','coin'];
function fuse(a,b,rng=Math.random){const fa=fxOf(a),fb=fxOf(b),rank=Math.max(fa.rank,fb.rank)+1;if(rank>4||a===b)return null;const id='fx_'+a+'__'+b;if(DEFS[id])return id;
  const slots=fxSlots(a,b,chiBuild(a),chiBuild(b)),slot=slots[0]||null,reOf=s=>FX_SLOTS.find(x=>x[0]===s)[1],inS=(p,s)=>{const re=reOf(s);return re.test(p.name)||re.test(p.parent||'')},h0=fxH(id),hide=FX_HIDE[h0%4],grow=FX_GROW[(h0>>>3)%3];
  // name: the newest two graft words, the Line's own last word, and a title at the top two ranks, so a fusion of fusions never repeats its parent's name
  const core=fa.core||chiName(a).split(' ').pop(),gw=(fb.words&&fb.words[0])||chiName(b).split(' ')[0],words=[...new Set([gw,...(fa.words||[])])].filter(w=>w!==core).slice(0,3),name=words.slice(0,2).join('-')+' '+core+(rank===3?' Prime':rank===4?' Apex':'');
  // mutation roll: 80% standard, 15% Twin-Core, 5% Prismatic. The game passes the run's seeded dice as rng.
  const ab=fxMix(fa.ab,fb.ab),m=rng();let mut=null;if(m<.05){const el=FX_ELS.filter(x=>!ab.els.includes(x)),rd=FX_SECRET;mut={k:'prism',el:el[rng()*el.length|0],rider:rd[rng()*rd.length|0]}}else if(m<.2)mut={k:'twin'};
  FX[id]={line:fa.line,rank,slots:{...fa.slots,...Object.fromEntries(slots.map(s=>[s,b]))},anc:[...fa.anc,...fb.anc],ab,pts:Math.round((fa.pts+fb.pts)*1.1),slot,newSlots:slots,from:[a,b],mut,core,words,inf:{},hide,grow};
  def(id,name,'chimera',M=>{const A=chiBuild(a),B=chiBuild(b),bod=M2=>{const q=M2.parts.filter(p=>p.name==='body');return chiBox(q.length?q:M2.parts.filter(p=>!/^(head|jaw)/.test(p.name)))},ba=bod(A),bb=bod(B);
    // a small graft never replaces a grand limb: when the Line's own limb is clearly the bigger one for its body, the Line keeps it and it takes the graft's colours instead
    const plan=slots.map(s=>{const graft=B.parts.filter(p=>inS(p,s)),gA=A.parts.filter(p=>inS(p,s));return{s,graft,gA,infuse:s!=='head'&&gA.length>0&&chiBox(graft).dim/bb.dim<.7*chiBox(gA).dim/ba.dim}}),gone=new Set();for(const q of plan)if(!q.infuse)q.gA.forEach(p=>gone.add(p));
    const keep=A.parts.filter(p=>!gone.has(p)),ca=chiCols(keep,false),cb=chiCols(B.parts,false),gb=chiCols(B.parts,true)[0],hb=B.halos[0];
    // three colours: the Line's main colour, the graft's main colour as the second, one glow
    const am=new Map();if(ca[1]!=null&&cb[0]!=null&&cb[0]!==ca[0])am.set(ca[1],cb[0]);const bm=new Map();if(cb[1]!=null&&ca[0]!=null&&cb[1]!==cb[0])bm.set(cb[1],ca[0]);
    const rc=m=>c=>(c&0x1000000)?(gb||c):(m.has(c)?m.get(c):c),f=rc(bm);
    for(const p of keep){const g=rc(am);p.v.each((x,y,z,c)=>{const n=g(c);return n===c?null:n});M.parts.push(p)}
    // ---- one of a kind body. The graft's own body is laid over the Line's at the same size, and two things come across from it.
    // HIDE: part of the Line's body wears the graft's real surface, block for block (saddle, haunch, stripes or patches, fixed by the pair).
    // GROWTH: what the graft's body has that the Line's lacks grows out of the Line there (mantle = along the back, rump = the hind end), so shells, spines, mushrooms and humps carry over.
    {const AB=keep.filter(p=>p.name==='body'),BB=B.parts.filter(p=>p.name==='body');if(AB.length&&BB.length){const kb=Math.max(.3,Math.min(2.6,ba.dim/bb.dim*.92)),W=[0,1,2].map(i=>ba.mx[i]-ba.mn[i]||1),to=[ba.c[0],ba.mn[1],ba.c[2]],from=[bb.c[0],bb.mn[1],bb.c[2]];
      const sB=(x,y,z)=>{for(const p of BB){const c=p.v.get(Math.round(from[0]+(x-to[0])/kb),Math.round(from[1]+(y-to[1])/kb),Math.round(from[2]+(z-to[2])/kb));if(c)return c}return 0},eye=c=>c===INK||c===WHITE||(c&0x1000000);
      const uvw=(x,y,z)=>[(x-ba.mn[0])/W[0],(y-ba.mn[1])/W[1],(z-ba.mn[2])/W[2]],edge=(x,y,z)=>(hash3(R(x/3),R(y/3),R(z/3))-.5)*.16;
      const inHide=(x,y,z)=>{const[u,v,w]=uvw(x,y,z),e=edge(x,y,z);return hide==='saddle'?v+e>.56&&w<.8:hide==='haunch'?w+e<.46:hide==='stripes'?v>.2&&((w*6.5+e*2)|0)%2===0:hash3(R(x/5)+h0%97,R(y/5),R(z/5))>.52};
      const inGrow=(x,y,z)=>{const[u,v,w]=uvw(x,y,z);return grow==='mantle'?v>.5&&w<.72&&w>.05:grow==='rump'?w<.42&&v>.18:false};
      const own=new Set();for(const p of AB)p.v.each((x,y,z)=>{own.add(K(x,y,z));return null});
      for(const p of AB)p.v.each((x,y,z,c)=>{if(eye(c)||!inHide(x,y,z))return null;let n=sB(x,y,z);if(!n)n=sB(Math.round(x*.6),y,z)||sB(0,y,z)||cb[0];return n&&!(n===INK||n===WHITE)?f(n):null});
      if(grow!=='none'){const oth=new Set();for(const p of keep)if(p.name!=='body')p.v.each((x,y,z)=>{oth.add(K(x,y,z));return null});const v=AB[0].v,px=Math.ceil(W[0]*.2),py=Math.ceil(W[1]*.45);
        for(let x=ba.mn[0]-px;x<=ba.mx[0]+px;x++)for(let y=ba.mn[1]+1;y<=ba.mx[1]+py;y++)for(let z=ba.mn[2];z<=ba.mx[2];z++){const k=K(x,y,z);if(own.has(k)||oth.has(k)||!inGrow(x,Math.min(y,ba.mx[1]),z))continue;const c=sB(x,y,z);if(c)v.m.set(k,f(c))}fxClean(v)}}}
    const key=(x,y,z)=>((x+256)<<20)|((y+256)<<10)|(z+256),BS=new Set(),OS=new Set(),SX=new Map(),sd=p=>/R$/.test(p.name||p.part)?-1:/L$/.test(p.name||p.part)?1:0;
    for(const p of keep){const body=p.name==='body';p.v.each((x,y,z)=>{(body?BS:OS).add(key(x,y,z));if(body){const q=y*1024+z,ax=Math.abs(x);if(!(SX.get(q)>=ax))SX.set(q,ax)}return null})}
    const gn=[],inf={};
    for(const Q of plan){const slot=Q.s,re=reOf(slot),graft=Q.graft,gA=Q.gA;
      if(Q.infuse){const cg=chiCols(gA,false),cl=chiCols(graft,false),lm=new Map();if(cg[0]!=null&&cl[0]!=null)lm.set(cg[0],cl[0]);if(cg[1]!=null&&(cl[1]||cl[0])!=null)lm.set(cg[1],cl[1]||cl[0]);for(const p of gA)p.v.each((x,y,z,c)=>lm.has(c)?lm.get(c):null);inf[slot]=1;continue}
      let k,place;
      if(slot==='head'){const aH=A.parts.find(p=>p.name==='head'),bH=B.parts.find(p=>p.name==='head');const vol=L=>{let n=0;for(const p of L)p.v.each(()=>{n++;return null});return n||1};k=Math.max(0.3,Math.min(2.6,Math.min(chiBox(gA).dim/chiBox(graft).dim,Math.cbrt(vol(gA)/vol(graft))*1.15)));place=(p,pos)=>[0,1,2].map(i=>aH.pv[i]+(pos[i]-bH.pv[i])*k)}
      else if(gA.length){
        // the Line already has this limb: the graft takes its place joint for joint and takes over its size, so a small wing never floats where a big wing's middle used to be
        k=Math.max(0.3,Math.min(2.6,chiBox(gA).dim/chiBox(graft).dim*.9));const root=(L,s)=>L.find(p=>sd(p)===s&&re.test(p.name))||L.find(p=>sd(p)===s),an={};
        for(const s of[1,-1,0]){const g=root(graft,s);if(!g)continue;const l=root(gA,s)||root(gA,-s)||root(gA,0)||gA[0],m=root(gA,s)?1:(s&&sd(l)===-s?-1:1);an[s]={from:g.pv,to:[l.pv[0]*m*(s||sd(l)?1:0),l.pv[1],l.pv[2]]}}
        place=(p,pos)=>{const q=an[sd(p)]||an[1]||an[0]||an[-1];return[0,1,2].map(i=>q.to[i]+(pos[i]-q.from[i])*k)}}
      else{
        // the Line has no such limb: find the spot on its hide where the graft sits best. Try every joint height and length along the body, press the joint onto the surface there, and keep the spot that cuts through the least of what is already there.
        k=ba.dim/bb.dim;const lim={wings:1.5,tail:1,arms:.55}[slot]*ba.dim,gd=chiBox(graft).dim;if(gd*k>lim)k=lim/gd;k=Math.max(0.3,Math.min(2.6,k));
        const base=(p,pos)=>[0,1,2].map(i=>Math.round(ba.c[i]+(pos[i]-bb.c[i])*k)),pts=graft.map(p=>{const pv=base(p,p.pv),a=[];let n=0;chiScale(p.v,p.pv,pv,k).each((x,y,z)=>{if(n++%3===0)a.push(x,y,z);return null});return{s:sd(p)||(pv[0]<-1?-1:pv[0]>1?1:0),pv,a}});
        const R0=pts.find(q=>re.test(graft[pts.indexOf(q)].name))||pts[0],py=R0.pv[1],pz=R0.pv[2],px=Math.abs(R0.pv[0]),H=ba.mx[1]-ba.mn[1],Lz=ba.mx[2]-ba.mn[2],pref={arms:Lz>H*1.2?[.8,.8]:[.6,.6],wings:[.9,.55],tail:[.55,0]}[slot],wy=ba.mn[1]+H*pref[0],wz=ba.mn[2]+Lz*pref[1];
        const surf=(y,z)=>{let m=-1;for(let j=-2;j<=2;j++)for(let i=-2;i<=2;i++){const v=SX.get((y+j)*1024+z+i);if(v>m)m=v}return m};let best=null;
        const score=(ox,oy,oz)=>{let n=0;for(const q of pts){const a=q.a,dx=q.s*ox;for(let i=0;i<a.length;i+=3){const x=a[i]+dx,y=a[i+1]+oy,z=a[i+2]+oz;if(y<0)n+=4;const kk=key(x,y,z);if(OS.has(kk))n+=3;else if(BS.has(kk))n+=1}}return n},tot=pts.reduce((n,q)=>n+q.a.length/3,0)||1;
        if(slot==='tail'){for(let ty=ba.mn[1]+1;ty<=ba.mx[1];ty+=2){let zs=1e9;for(let z=ba.mn[2];z<=ba.mx[2];z++)if(surf(ty,z)>=0){zs=z;break}if(zs>1e8)continue;const oy=ty-py,oz=zs+1-pz,sc=score(0,oy,oz)/tot+Math.abs(ty-wy)/H*.5;if(!best||sc<best.sc)best={sc,o:[0,oy,oz]}}}
        else for(let ty=ba.mn[1]+2;ty<=ba.mx[1];ty+=2)for(let tz=ba.mn[2]+2;tz<=ba.mx[2]-1;tz+=2){const xs=surf(ty,tz);if(xs<0)continue;const ox=xs-1-px,oy=ty-py,oz=tz-pz,sc=score(ox,oy,oz)/tot+Math.abs(ty-wy)/H*.5+Math.abs(tz-wz)/Lz*.5;if(!best||sc<best.sc)best={sc,o:[ox,oy,oz]}}
        const o=best?best.o:[0,0,0];place=(p,pos)=>{const q=base(p,pos),i=graft.indexOf(graft.find(g=>g.name===(p.name||p.part))),s=i<0?0:pts[i].s;return[q[0]+s*o[0],q[1]+o[1],q[2]+o[2]]}}
      for(const p of graft){const pv=place(p,p.pv),v=chiScale(p.v,p.pv,pv,k,f);
        // nothing of the graft stays inside what is already there, so two surfaces never flicker through each other
        if(slot!=='head')v.each((x,y,z)=>BS.has(key(x,y,z))||OS.has(key(x,y,z))?0:null);fxClean(v);v.each((x,y,z)=>{OS.add(key(x,y,z));return null});M.parts.push({name:p.name,pv,v,parent:slot==='head'?p.parent:undefined});gn.push(p.name)}
      for(const h of B.halos)if(re.test(h.part))M.halos.push({part:h.part,pos:place({name:h.part},h.pos),color:h.color,size:h.size*k})}
    // CREST: a tower, frill, ring or wisp the graft carries and the Line does not rides on the Line's back
    {const have=new Set(M.parts.map(p=>p.name)),top=(x,z)=>{let m=-1e9;for(let y=ba.mx[1];y>=ba.mn[1];y--)if(BS.has(key(x,y,z))){m=y;break}return m},kc=Math.max(.3,Math.min(2,ba.dim/bb.dim*.8));
      for(const p of B.parts){if(!FX_CREST.test(p.name)||have.has(p.name))continue;const bx=chiBox([p]),u=(bx.c[0]-bb.c[0])/((bb.mx[0]-bb.mn[0])/2||1),w=(bx.c[2]-bb.c[2])/((bb.mx[2]-bb.mn[2])/2||1),tx=Math.round(ba.c[0]+Math.max(-.6,Math.min(.6,u))*(ba.mx[0]-ba.mn[0])/2),tz=Math.round(ba.c[2]+Math.max(-.5,Math.min(.4,w))*(ba.mx[2]-ba.mn[2])/2);let ty=top(tx,tz);if(ty<-1e8)ty=top(0,tz);if(ty<-1e8)ty=ba.mx[1];
        const from=[bx.c[0],bx.mn[1],bx.c[2]],to=[tx,ty,tz],pv=[0,1,2].map(i=>Math.round(to[i]+(p.pv[i]-from[i])*kc)),v=chiScale(p.v,p.pv,pv,kc,f);v.each((x,y,z)=>BS.has(key(x,y,z))||OS.has(key(x,y,z))?0:null);fxClean(v);M.parts.push({name:p.name,pv,v});have.add(p.name)}}
    FX[id].inf={...((FX[a]||{}).inf||{}),...inf};
    for(const h of A.halos)if(M.parts.some(p=>p.name===h.part)&&!M.halos.some(q=>q.part===h.part))M.halos.push({part:h.part,pos:h.pos,color:hb?hb.color:h.color,size:h.size});
    const names=new Set(M.parts.map(p=>p.name)),need=[...new Set([...A.parts,...B.parts].map(p=>p.name))].filter(n=>!names.has(n)),dum=()=>({rotation:{},position:{},scale:{setScalar(){},set(){}}}),aHas=new Set(A.parts.map(p=>p.name));
    M.anim=(p,t)=>{for(const n of need)if(!p[n])p[n]=dum();if(A.anim)A.anim(p,t);for(const n of gn){if(aHas.has(n)||!p[n])continue;const s=/R$/.test(n)?-1:1;if(/^(wing|fin)/.test(n))p[n].rotation.z=s*(0.15+0.45*Math.sin(t*5));else if(/^tail/.test(n))p[n].rotation.y=0.4*Math.sin(t*3);else if(/^(arm|claw)/.test(n))p[n].rotation.x=0.2*Math.sin(t*2+s);else if(n==='head')p[n].rotation.x=0.06*Math.sin(t*2)}}
  },FX_RANK[rank]+'. Built by the fusion engine.');return id}
