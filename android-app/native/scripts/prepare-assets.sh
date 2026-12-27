#!/usr/bin/env bash
# Fill the native test app's generated inputs (all gitignored):
#   engine-libs/                     Forge engine jar + its runtime jars, exactly as the beta APK ships them
#   app/src/main/assets/forge-engine pack.zip + pack.version from the same engine build
#   app/src/main/assets/forge-rules-seed  the website's rules bundle for this engine (forge-rules/app, refreshed every 3+ days), installed
#                                    on first launch where CardStashyForge.updateRules would put a download
#   app/src/main/assets/cards/       Scryfall images for the two demo decks (normal + art_crop) and the Home tiles
#   app/src/main/assets/{play,sfx}/  the existing playmat, banners and table sounds from the website
#   app/src/main/assets/random-build.js  the site's random deck builder for QuickJS (needs npm: scripts/js-tools)
#   app/src/main/assets/random-build-web.js  the same builder for the WebView (RandomBuild.kt runs it there first)
#   app/src/main/assets/collection-engine.js  the site's Collection Home code for QuickJS (same npm tools)
#
#   ENGINE_TGZ  engine build (default: Forge cc375dd3 with the Star Trek cards, built by forge-engine/build-engine-upgrade.sh with the
#               app's bridge, its busy-settle patch, openView and card-name choices)
set -euo pipefail
HERE=$(cd "$(dirname "$0")/.." && pwd); REPO=$(cd "$HERE/../.." && pwd)
ENGINE_TGZ=${ENGINE_TGZ:-/mnt/project-files/forge-engine-android-cc375dd3-startrek.tgz}
A="$HERE/app/src/main/assets"; T=$(mktemp -d)
rm -rf "$HERE/engine-libs" "$A"; mkdir -p "$HERE/engine-libs" "$A/forge-engine" "$A/forge-rules-seed" "$A/cards" "$A/play" "$A/sfx"
tar -xzf "$ENGINE_TGZ" -C "$T"
cp "$T"/android/libs/*.jar "$HERE/engine-libs/"
cp "$T"/android/assets/forge-engine/pack.zip "$T"/android/assets/forge-engine/pack.version "$A/forge-engine/"
cp "$REPO"/forge-rules/app/{manifest.json,cards.json,official-format-facts.json} "$A/forge-rules-seed/"
# Each face's card types for "name a card" prompts (scripts/bake-card-types.mjs, from Scryfall's Oracle list).
cp "$HERE/data/card-types.json" "$A/forge-rules-seed/"
for f in playmat-charcoal-table.webp playmat-charcoal-table-glow.webp turn-you.webp turn-cpu.webp result-win.webp result-loss.webp result-draw.webp; do cp "$REPO/assets/play/$f" "$A/play/"; done
# The sound ids play-table-audio.js uses at the table.
for id in CARD-001 CARD-002 CARD-005 CARD-006 CARD-008 CARD-010 CARD-014 CARD-018 CARD-019 CARD-020 CARD-025 CARD-027 CMB-002 CMB-003 CMB-004 CMB-005 CMB-007 CMB-009 CMB-018 CMB-019 TT-001 TT-002 TT-003 QP-012 QP-017 QP-018 QP-019 PACK-003 PACK-004 PACK-005 PACK-006 PACK-014 PACK-015 PACK-016 PACK-017 PACK-018 PACK-019 PACK-020 COL-005 RWD-001 RWD-006 CMB-001 CMB-006 CMB-010 CMB-016 QP-007 QP-010 QP-011 QP-013 QP-014 QP-015 TT-007 TT-008; do
  cp "$REPO/assets/audio/sfx/$id.ogg" "$A/sfx/"
done
# The table-feel cues made for the app (sounds thread, 4 Nov): block slam, clash with its hit-stop, face-hit boom, life tick.
cp "$HERE"/sfx/*.ogg "$A/sfx/"
python3 "$HERE/scripts/fetch-art.py" "$HERE/decks/demo-decks.json" "$A/cards"
cp "$HERE/decks/demo-decks.json" "$A/"
# Ask a Judge reads these inside the app (no network): the three rulebooks with their manifest, and the card-name list.
mkdir -p "$A/rulebooks" && cp "$REPO"/rulebooks/manifest.json "$REPO"/rulebooks/*-rules-v*.json.gz "$REPO"/forge-card-names-*.txt "$A/rulebooks/"
# The web's Play rule data (achievements, quests, Story acts, CPU levels, playmats), from its own modules.
node "$HERE/scripts/export-play-rules.mjs" "$REPO" "$A/play-rules.json"
node "$HERE/scripts/export-board-icons.mjs" "$REPO" "$A/board-icons.json"
node "$HERE/scripts/export-story-deeds.mjs" "$REPO" "$A/story-deeds.json"
# Story lessons: the duel page's lesson lines and the Rift's in-match whispers with the lesson battles' stacked draws.
node "$HERE/scripts/export-story-lessons.mjs" "$REPO" "$A/story-lessons.json"
# The free Commander decks, so Play always has a deck at once and with no signal (TableDecks.bundledFree), and the four cards of each that
# stand beside its commander on Play home (StageDecks.kt). Every name in the second file is a card of that deck.
cp "$REPO/data/play-starters/precons.json" "$A/play/free-decks.json" && cp "$HERE/data/free-deck-fans.json" "$A/play/"
# The pack opener's template (pack-preview.js): the empty-window frame, its window mask and one art per Magic set.
cp "$REPO/assets/packs/pack-template.webp" "$REPO/assets/packs/pack-window.png" "$A/play/"
# The 3D pack (ui/Pack3D.kt): Randall's pack model, lightened (scripts/pack3d/export_mesh.py), and every Magic set's real wrapper photo.
mkdir -p "$A/play/pack3d" && cp "$REPO/assets/packs/pack3d-mesh.bin" "$A/play/pack3d/mesh.bin" && cp "$REPO"/assets/packs/real/*.webp "$A/play/pack3d/"
# Collection Home's game tabs: the site's card-back art behind each game (game-tabs.css).
mkdir -p "$A/collection" && cp "$REPO"/game-tab-mtg.jpg "$REPO"/game-tab-ygo.png "$REPO"/game-tab-ptcg.jpg "$A/collection/"
node "$HERE/scripts/export-pack-art.mjs" "$REPO" "$A/pack-art.json"
# Every Story act's battles and card pool, the fallback when the site's copy can't be reached (or is not published yet).
mkdir -p "$A/story" && cp "$REPO"/data/story/act-*.json "$REPO"/data/story/pool-*.json "$A/story/"
node "$HERE/scripts/export-audio-loops.mjs" "$REPO" "$A/audio-loops.json"
# The card pop-up's rule words and foil recipes, from the web's own modules.
node "$HERE/scripts/export-card-data.mjs" "$REPO" "$A/card-data.json"
# The Jurassic World emblem foil's one measured shape (FoilMaps.mtgCard, the site's mtg-foil.js emblemPixels).
mkdir -p "$A/finishes" && cp "$REPO/assets/finishes/mtg-emblem-rex.png" "$A/finishes/"
# Lost Memories, the real game as built for the web (page, console-art pack, card sheets, fonts, sound), answered from the app at its own
# address (ui/LostMemoriesPack.kt). The art is never in the repository: it comes from the project's files.
# Out of the app since 0.4.126 (Randall, 26 Dec: "Take the 2 games on the bottom out"): it is packed only when LM_WEB names its folder,
# and a build without it has no way in to it. What players saved in it stays in the app's web storage.
LM_WEB=${LM_WEB:-}
if [ -n "$LM_WEB" ] && [ -f "$LM_WEB/index.html" ]; then
  mkdir -p "$A/lm" && cp -r "$LM_WEB"/. "$A/lm/"
  find "$A/lm" -name '*.mp3' -delete   # the page plays .ogg first; the web view decodes it
  # The page carries the web preview's ONE SCREEN / TWO SCREENS switch (a separate script tagged lostmemories.preview.dual). The
  # app decides the screens itself, so the switch is taken out of the app's copy; the game's own code is untouched.
  python3 - "$A/lm/index.html" <<'PY'
import re, sys
p = sys.argv[1]; s = open(p, encoding='utf-8').read()
t, n = re.subn(r"<script>\(function\(\)\{var K='lostmemories\.preview\.dual'.*?</script>", "", s, count=1, flags=re.S)
if n: open(p, 'w', encoding='utf-8').write(t)
PY
  # The art pack (art/c/pack-*.wasm) is PNG bytes the page slices by offset and checks by size. The project Library stamps image
  # files with provenance data, which grows the pack and leaves every logo, portrait and table blank (phone test 29 Nov), so a
  # clean gzip copy sits beside the web folder and wins; the build stops if the pack still does not match the page.
  read -r PACK PSIZE < <(grep -oE '"pack":\{"file":"[^"]+","size":[0-9]+' "$A/lm/index.html" | sed -E 's/.*"file":"([^"]+)","size":([0-9]+)/\1 \2/')
  if [ -n "${PACK:-}" ]; then
    [ -f "$LM_WEB/../$PACK.gz" ] && gunzip -c "$LM_WEB/../$PACK.gz" > "$A/lm/art/c/$PACK"
    [ "$(stat -c %s "$A/lm/art/c/$PACK")" = "$PSIZE" ] || { echo "Lost Memories art pack $PACK is not the page's $PSIZE bytes" >&2; exit 1; }
  fi
fi
# Duel Summoner, the real web game as its builder finished it (page, code, models, boards, the sounds it plays), answered from the
# app at its own address (ui/DuelSummonerPack.kt). Like Lost Memories it comes from the project's files, never the repository, and
# like it, it is out of the app since 0.4.126: packed only when DS_WEB names its folder.
DS_WEB=${DS_WEB:-}
rm -rf "$A/ds"
if [ -n "$DS_WEB" ] && [ -f "$DS_WEB/index.html" ]; then mkdir -p "$A/ds" && cp -r "$DS_WEB"/. "$A/ds/"; echo "duel summoner bundled: $(du -sh "$A/ds" | cut -f1)"; fi
# The site's own random deck builder for QuickJS (Lobby > Random, play/RandomBuild.kt), bundled from the web modules with the
# esbuild pinned in scripts/js-tools. Until 5 Nov this step was missing, so no APK carried it and Random always stopped.
(cd "$HERE/scripts/js-tools" && npm ci --no-audit --no-fund --silent) && mkdir -p "$HERE/build"
node "$HERE/scripts/export-random-build.mjs" "$REPO" "$HERE/scripts/js-tools/node_modules/.bin/esbuild"
# Collection Home: the site's own Home code (value, decks, Card of the Day, Meta, News) for QuickJS.
node "$HERE/scripts/export-collection-engine.mjs" "$REPO"
# Randall's painted art pieces (each replaces its code-drawn version; a missing piece keeps the code one).
for f in "$HERE"/art/*.webp; do [ -e "$f" ] && cp "$f" "$A/play/"; done
# The table playmats (all 128 files): without them the table is a flat black card, so this script now does it too.
cp "$REPO"/assets/play/playmat-*.webp "$A/play/"
# Story playmats (app first): their light maps; the art itself comes from art/ above (scripts/intake-story-mats.py).
cp "$HERE/mats/story-light.json" "$A/play/story-light.json"
cp "$HERE/deck-engine/deck-engine.js" "$A/deck-engine.js"  # the web's Deck Forge for QuickJS (scripts/export-deck-engine.mjs)
# Open-source licences (Settings > Help > Open-source licences): the full texts ship with the files they cover.
mkdir -p "$A/licences" && cp "$HERE"/licences/*.txt "$A/licences/"
rm -rf "$T"
echo "assets ready: $(du -sh "$A" | cut -f1), libs $(ls "$HERE/engine-libs" | wc -l) jars, pack $(cat "$A/forge-engine/pack.version")"
