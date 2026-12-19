"""Builds art/tokyobay/ from the Tokyo Bay bundle (the folder with assets/ in it).
Run: /home/dev/.venvs/pw/bin/python tools/cut_tokyobay.py <bundle folder>
- copies the sheets the page uses as they are (the page slices them with CSS background-position),
- builds the 50 Power card pictures (cards/<slug>.jpg): the card art from the 10x5 sheet with name, type and rules text drawn over it,
  like the base project's buildcards.py did with a headless Chromium canvas.
Card names, types, costs and texts are read from the CB table in index.html. Cell n of the sheet is CB[n-1] (see INVENTORY.md)."""
import base64, glob, json, os, shutil, sys
from playwright.sync_api import sync_playwright
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
bundle = sys.argv[1]; A = os.path.join(bundle, 'assets'); OUT = os.path.join(ROOT, 'art', 'tokyobay')
os.makedirs(os.path.join(OUT, 'cards'), exist_ok=True)
def find(pat): return glob.glob(os.path.join(A, pat))[0]
COPY = {'board.webp': '*-board.webp', 'debris-base.webp': '*-debris-base.webp', 'debris-king.webp': '*-debris-king.webp', 'debris-start.webp': '*-debris-start.webp', 'support-tokens.webp': '1e3ca113-support-tokens.webp', 'power-cards.webp': '86311b9c-power-cards.webp'}
for i in range(101, 107): COPY[f'monster-board-{i}.webp'] = f'*-monster-board-{i}.jpg'  # BoardGameArena serves WebP under .jpg names
for dst, pat in COPY.items():
    src = [p for p in glob.glob(os.path.join(A, pat)) if not (dst == 'board.webp' and ('72740960' in p))][0]
    shutil.copy(src, os.path.join(OUT, dst))
sheet = 'data:image/webp;base64,' + base64.b64encode(open(find('86311b9c-power-cards.webp'), 'rb').read()).decode()
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox']); p = b.new_page()
    p.goto('file://' + os.path.abspath(os.path.join(ROOT, 'index.html')))
    cards = p.evaluate('CB.map(c=>c.slice())'); slug = p.evaluate('CB.map(c=>cbSlug(c[0]))')
    JS = """async ([sheet,cards,TYPE])=>{const img=new Image();img.src=sheet;await img.decode();const out=[];
    for(let i=0;i<cards.length;i++){const [n,t,c,x]=cards[i],cv=document.createElement('canvas');cv.width=258;cv.height=360;const g=cv.getContext('2d');
      g.drawImage(img,(i%10)*258,Math.floor(i/10)*360,258,360,0,0,258,360);
      const lines=[];g.font='12px system-ui,sans-serif';let l='';for(const w of x.replace(/❗/g,'!').split(' ')){const m=l?l+' '+w:w;if(g.measureText(m).width>226&&l){lines.push(l);l=w}else l=m}lines.push(l);
      const h=Math.max(92,58+lines.length*15),y0=360-h;g.fillStyle='rgba(246,238,224,.96)';g.beginPath();g.moveTo(0,y0+14);g.quadraticCurveTo(129,y0-12,258,y0+14);g.lineTo(258,360);g.lineTo(0,360);g.closePath();g.fill();
      g.fillStyle='#2a2233';g.font='bold 19px Impact,Bangers,"Arial Black",sans-serif';g.textAlign='center';g.fillText(n.toUpperCase(),129,y0+26,230);
      g.font='bold 10px system-ui,sans-serif';g.fillStyle=t=='D'?'#b0332a':t=='R'?'#2b6cb0':'#2a7a3a';g.fillText(TYPE[t],129,y0+39);
      g.fillStyle='#2a2233';g.font='12px system-ui,sans-serif';lines.forEach((s,k)=>g.fillText(s,129,y0+56+k*15));
      if(c==0){g.fillStyle='#fff';g.strokeStyle='#2a2233';g.lineWidth=3;g.font='bold 24px Impact,sans-serif';g.textAlign='left';g.strokeText('X',46,34);g.fillText('X',46,34)}
      out.push(cv.toDataURL('image/jpeg',.88))}return out}"""
    urls = p.evaluate(JS, [sheet, cards, {'D': 'DISCARD', 'K': 'KEEP', 'R': 'REACTIVE KEEP'}])
    for s, u in zip(slug, urls):
        open(os.path.join(OUT, 'cards', s + '.jpg'), 'wb').write(base64.b64decode(u.split(',')[1]))
    b.close()
print('built', len(slug), 'cards in', OUT)
