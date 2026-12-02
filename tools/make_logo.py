import math
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
import os
F = os.path.join(os.path.dirname(__file__), '..', 'site', 'vendor', 'fonts', '')+'lexend-latin-%d-normal.woff2'
fonts = {w: TTFont(F % w) for w in (400, 500, 600, 700)}

def text_path(s, x, y, size, weight=700, anchor='start', track=0):
    f = fonts[weight]; gs = f.getGlyphSet(); cmap = f.getBestCmap(); upm = f['head'].unitsPerEm
    sc = size / upm
    names = [cmap[ord(c)] for c in s]
    width = sum(gs[n].width for n in names) * sc + track * (len(s) - 1)
    if anchor == 'middle': x -= width / 2
    elif anchor == 'end': x -= width
    pen = SVGPathPen(gs); cx = x
    for n in names:
        tp = TransformPen(pen, (sc, 0, 0, -sc, cx, y))
        gs[n].draw(tp); cx += gs[n].width * sc + track
    return pen.getCommands(), width

NAVY = '#1C2B66'
def star(cx, cy, r, fill):
    k = r * 0.28
    return (f'<path d="M{cx},{cy-r} Q{cx+k},{cy-k} {cx+r},{cy} Q{cx+k},{cy+k} {cx},{cy+r} '
            f'Q{cx-k},{cy+k} {cx-r},{cy} Q{cx-k},{cy-k} {cx},{cy-r}Z" fill="{fill}"/>')

def cross(cx, cy, arm, w, rot, fill):
    h = w / 2; a = arm; r = h * 0.85
    bars = (f'<rect x="{-h}" y="{-a}" width="{w}" height="{2*a}" rx="{r}"/>'
            f'<rect x="{-a}" y="{-h}" width="{2*a}" height="{w}" rx="{r}"/>')
    return (f'<g transform="translate({cx} {cy}) rotate({rot})">'
            f'<g fill="{NAVY}" stroke="{NAVY}" stroke-width="30" stroke-linejoin="round">{bars}</g>'
            f'<g fill="{fill}">{bars}</g>'
            f'</g>')

def face(cx, cy, s=1.35):
    return (f'<g transform="translate({cx} {cy}) scale({s})" fill="{NAVY}">'
            f'<circle cx="-13" cy="-6" r="5"/><circle cx="13" cy="-6" r="5"/>'
            f'<path d="M-10,6 Q0,18 10,6 Z" stroke="{NAVY}" stroke-width="3" stroke-linejoin="round"/>'
            f'<ellipse cx="-24" cy="6" rx="6" ry="3.5" fill="#F26B5B" opacity=".55"/><ellipse cx="24" cy="6" rx="6" ry="3.5" fill="#F26B5B" opacity=".55"/></g>')

def icon_body():
    o = []
    o.append('''<defs>
<linearGradient id="gY" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFC93C"/><stop offset="1" stop-color="#F59E0B"/></linearGradient>
<linearGradient id="gYH" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#FFD24D"/><stop offset="1" stop-color="#F5A30B"/></linearGradient>
<linearGradient id="gB" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3B6FD8"/><stop offset="1" stop-color="#1E3A9E"/></linearGradient>
<linearGradient id="gBL" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#6E9BE6"/><stop offset="1" stop-color="#A9C4F0"/></linearGradient>
<linearGradient id="gR" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#E5373A"/><stop offset="1" stop-color="#B91C2C"/></linearGradient>
<linearGradient id="gX" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FBA03A"/><stop offset="1" stop-color="#DC2F2F"/></linearGradient>
<linearGradient id="gS" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2F6BEA"/><stop offset="1" stop-color="#A62BD1"/></linearGradient>
<linearGradient id="gSign" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#2E5CC8"/><stop offset="1" stop-color="#4B7BE5"/></linearGradient>
</defs>''')
    # back shapes
    o.append('<path d="M110,260 C95,125 200,55 500,88 C430,102 385,116 355,132 L560,180 L850,205 C882,215 890,250 886,300 L880,620 C878,660 850,690 815,690 L300,690 Z" fill="url(#gY)"/>')
    o.append('<path d="M55,150 C150,124 300,116 450,124 C510,128 545,150 548,195 L540,690 C538,735 505,770 460,772 L95,765 C55,763 32,740 30,700 L18,215 C16,178 28,158 55,150Z" fill="url(#gB)"/>')
    o.append('<path d="M75,180 C170,160 320,152 450,160 L455,690 L90,690Z" fill="url(#gBL)" opacity=".5"/>')
    o.append('<path d="M330,690 C460,725 620,750 760,742 C800,740 830,722 838,700 C850,760 820,792 770,795 C620,800 470,790 360,770 C320,760 300,730 330,690Z" fill="url(#gR)"/>')
    # card
    o.append('<clipPath id="cardIn"><rect x="168" y="198" width="664" height="519" rx="44"/></clipPath>')
    o.append(f'<rect x="160" y="190" width="680" height="535" rx="52" fill="url(#gR)" stroke="{NAVY}" stroke-width="18"/>')
    o.append('<g clip-path="url(#cardIn)"><rect x="168" y="198" width="80" height="519" fill="url(#gB)" opacity=".0"/>'
             f'<rect x="252" y="208" width="620" height="540" rx="24" fill="#FFFFFF" stroke="{NAVY}" stroke-width="8"/>'
             f'<path d="M252,286 V232 C252,218 264,208 278,208 H872 V286Z" fill="url(#gYH)" stroke="{NAVY}" stroke-width="8" stroke-linejoin="round"/></g>')
    o.append(f'<rect x="160" y="190" width="680" height="535" rx="52" fill="none" stroke="{NAVY}" stroke-width="18"/>')
    o.append('<circle cx="292" cy="246" r="9" fill="#fff"/><circle cx="324" cy="246" r="9" fill="#fff"/>')
    # grid
    for x in (390, 505, 620, 742): o.append(f'<line x1="{x}" y1="290" x2="{x}" y2="694" stroke="#C9CFDB" stroke-width="3"/>')
    for y in (420, 538, 655): o.append(f'<line x1="254" y1="{y}" x2="826" y2="{y}" stroke="#C9CFDB" stroke-width="3"/>')
    # symbols and numbers
    o.append('<g fill="url(#gSign)"><rect x="300" y="350" width="72" height="18" rx="9"/><rect x="327" y="322" width="18" height="74" rx="9"/></g>')
    o.append('<rect x="402" y="352" width="70" height="20" rx="10" fill="#D7263D"/>')
    o.append('<g stroke="#D7263D" stroke-width="18" stroke-linecap="round"><line x1="302" y1="565" x2="352" y2="615"/><line x1="352" y1="565" x2="302" y2="615"/></g>')
    o.append('<g fill="url(#gSign)"><rect x="410" y="582" width="78" height="16" rx="8"/><circle cx="449" cy="560" r="10"/><circle cx="449" cy="620" r="10"/></g>')
    o.append('<g fill="url(#gSign)"><rect x="640" y="572" width="80" height="16" rx="8"/><rect x="640" y="600" width="80" height="16" rx="8"/></g>')
    nums = [('1', 562, 405), ('2', 682, 405), ('1', 332, 520), ('4', 448, 520), ('3', 562, 520), ('5', 682, 520), ('8', 562, 630)]
    for s, x, y in nums:
        d, _ = text_path(s, x, y, 105, 400, 'middle'); o.append(f'<path d="{d}" fill="{NAVY}"/>')
    # page curl
    o.append(f'<path d="M832,636 C828,678 806,704 768,718 L832,718Z" fill="url(#gY)" stroke="{NAVY}" stroke-width="7" stroke-linejoin="round"/>')
    # red pill + buddy
    o.append(f'<rect x="660" y="236" width="172" height="58" rx="29" fill="url(#gR)" stroke="{NAVY}" stroke-width="14"/>')
    o.append(f'<path d="M690,205 L668,175 L652,160" fill="none" stroke="{NAVY}" stroke-width="9" stroke-linecap="round"/><path d="M822,190 L848,168 L858,150" fill="none" stroke="{NAVY}" stroke-width="9" stroke-linecap="round"/>')
    o.append(f'<path d="M652,160 l-8,-14 M652,160 l-14,-4 M858,150 l-2,-15 M858,150 l12,-6" stroke="{NAVY}" stroke-width="7" stroke-linecap="round"/>')
    o.append(f'<rect x="678" y="140" width="155" height="70" rx="22" fill="url(#gY)" stroke="{NAVY}" stroke-width="13"/>')
    o.append(face(756, 175, 1.0))
    # character signs
    o.append(cross(182, 345, 112, 74, -8, 'url(#gY)')); o.append(face(180, 345))
    o.append(cross(175, 618, 110, 72, 45, 'url(#gX)')); o.append(face(175, 620))
    # stars
    o.append(star(596, 88, 72, 'url(#gS)')); o.append(star(722, 58, 32, '#F7B52B')); o.append(star(365, 708, 38, '#F7B52B'))
    return '\n'.join(o)

body = icon_body()
# icon only, square
icon = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 820" role="img" aria-label="VicMath"><title>VicMath</title>\n{body}\n</svg>\n'
open(os.path.join(os.path.dirname(__file__), '..', 'site', 'assets', 'logo.svg'), 'w').write(icon)
# full lockup
w1, ww = text_path('VicMath', 0, 0, 300, 700)
d1, ww = text_path('VicMath', 960, 530, 300, 700)
W = 960 + ww + 40
lock = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W:.0f} 860" role="img" aria-label="VicMath"><title>VicMath</title>\n'
        f'<g transform="translate(0 20)">{body}</g>\n<path d="{d1}" fill="{NAVY}"/>\n</svg>\n')
open(os.path.join(os.path.dirname(__file__), '..', 'site', 'assets', 'logo-full.svg'), 'w').write(lock)
print('ok', W)
