import math, os
from PIL import Image
D='/tmp/concept'; os.makedirs(f'{D}/ov',exist_ok=True)
S=4
def spr(name):
    im=Image.open(f'{D}/fr/{name}.png'); return im.resize((im.width*S,im.height*S),Image.NEAREST)
cache={}
def get(n):
    if n not in cache: cache[n]=spr(n)
    return cache[n]
FOOT={'c':(75*S,174*S),'m':(97.5*S,144*S)}  # texel feet = (w/2*1.5, oy*1.5)
DIR={'c':(math.cos(-0.75),-math.sin(-0.75)*0.5),'m':(math.cos(-0.35),-math.sin(-0.35)*0.5)}
caps={k:Image.open(f'{D}/cap-{k}.png') for k in ('colossus','mammoth','both')}
def unit(canvas,u,i,start,speed,walk_n,atk=True):
    if i<walk_n or not atk:
        n=f'{u}_w{(i//2)%12}'; d=i*speed
    else:
        j=i-walk_n; n=f'{u}_a{min(15,j*16//26)}'; d=walk_n*speed
    x=start[0]+DIR[u][0]*d; y=start[1]+DIR[u][1]*d
    im=get(n); fx,fy=FOOT[u]; canvas.alpha_composite(im,(int(x-fx),int(y-fy)))
blank=Image.new('RGBA',(1080,1920))
for f in range(480):
    c=None
    if 66<=f<162:
        c=blank.copy(); unit(c,'c',f-66,(380,1090),3.0,58); c.alpha_composite(caps['colossus'])
    elif 162<=f<258:
        c=blank.copy(); unit(c,'m',f-162,(330,1110),4.0,56); c.alpha_composite(caps['mammoth'])
    elif 258<=f<342:
        c=blank.copy(); unit(c,'c',f-258,(250,1180),1.6,99,False); unit(c,'m',f-258,(640,1215),2.0,99,False); c.alpha_composite(caps['both'])
    if c is not None: c.save(f'{D}/ov/{f:04d}.png',compress_level=1)
print('ok')
