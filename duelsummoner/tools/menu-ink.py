# Menu padding by ink (owner 14 Dec, "the same padding on every side"): for each card in a menu-sweep picture, how far the ink sits from each edge (border and foot lip skipped).
# ink padding: inside each card's rect (inset past its border and lip), find where the ink (text, art) starts and ends against the card's own face colour
import json, sys
from PIL import Image
png, js = sys.argv[1], sys.argv[2]
im = Image.open(png).convert('RGB'); W, H = im.size
for b in json.load(open(js)):
    l, t, r, bt = int(b['l']) + 3, int(b['top']) + 3, int(b['r']) - 3, int(b['b']) - 3
    if r - l < 20 or bt - t < 20 or l < 0 or t < 0 or r > W or bt > H: continue
    # face colour: the most common colour in the card
    px = im.crop((l, t, r, bt)); cols = px.getcolors(1 << 20); face = max(cols)[1]
    def ink(x, y): p = im.getpixel((x, y)); return sum(abs(p[i] - face[i]) for i in range(3)) > 90
    # the lip: dark rows at the foot are edge, not face
    while bt > t + 10 and sum(im.getpixel((l + (r - l) // 2, bt - 1))) < sum(face) * .6: bt -= 1
    rows = [y for y in range(t, bt) if any(ink(x, y) for x in range(l, r, 1))]
    colsI = [x for x in range(l, r) if any(ink(x, y) for y in range(t, bt, 1))]
    if not rows: continue
    print(f"{b['c'][:22]:22} {b['t'][:18]:18} top {rows[0]-t+3:3} bottom {bt-rows[-1]-1+3:3} left {colsI[0]-l+3:3} right {r-colsI[-1]-1+3:3}")
