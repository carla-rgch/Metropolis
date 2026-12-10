# Police « Metropolis » (capitales du lettrage js/lettering.js, d'après le titre de l'affiche) :
# contours exportés par /tmp/font/dump.mjs (glyphs.json) -> assets/fonts/metropolis-lettrage.woff2
import json
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
data = json.load(open('/tmp/font/glyphs.json'))
U, TR = 700, data['TRACK']
def area(r):
    return sum(r[i][0] * r[(i + 1) % len(r)][1] - r[(i + 1) % len(r)][0] * r[i][1] for i in range(len(r))) / 2
names = {' ': 'space'}
glyphs, cmap, metrics = {'.notdef': None, 'space': None}, {32: 'space', 160: 'space'}, {'.notdef': (500, 0), 'space': (round((0.34 + TR) * U), 0)}
for ch, g in data['glyphs'].items():
    if ch == ' ': continue
    name = 'g%04X' % ord(ch)
    pen = TTGlyphPen(None)
    cs = g['contours']
    # anneaux (O, C…) : le plus grand dans un sens, l'intérieur dans l'autre ; traits simples : sens horaire
    for c in cs:
        r = [(x + TR / 2, y) for x, y in c['ring']]
        a = area(r)
        if c['closed']:
            pass
        want_cw = True
        if c['closed']:
            # dans une paire d'anneaux, l'intérieur (plus petit) est inversé
            others = [abs(area(o['ring'])) for o in cs if o['closed']]
            want_cw = abs(a) >= max(others) - 1e-9
        if (a < 0) != want_cw: r = r[::-1]
        pen.moveTo((round(r[0][0] * U), round(r[0][1] * U)))
        for x, y in r[1:]: pen.lineTo((round(x * U), round(y * U)))
        pen.closePath()
    glyphs[name] = pen.glyph()
    metrics[name] = (round((g['w'] + TR) * U), round(TR / 2 * U))
    for c in {ch, ch.lower()}:
        cmap[ord(c)] = name
empty = TTGlyphPen(None)
glyphs['.notdef'] = empty.glyph(); glyphs['space'] = TTGlyphPen(None).glyph()
order = list(glyphs.keys())
fb = FontBuilder(1000, isTTF=True)
fb.setupGlyphOrder(order)
fb.setupCharacterMap(cmap)
fb.setupGlyf(glyphs)
fb.setupHorizontalMetrics(metrics)
fb.setupHorizontalHeader(ascent=950, descent=-250)
fb.setupNameTable({'familyName': 'Metropolis Lettrage', 'styleName': 'Regular'})
fb.setupOS2(sTypoAscender=950, sTypoDescender=-250, usWinAscent=1000, usWinDescent=300, sCapHeight=700, sxHeight=700)
fb.setupPost()
fb.font.flavor = 'woff2'
fb.save('/home/claude/site/assets/fonts/metropolis-lettrage.woff2')
print(len(order), 'glyphes')
