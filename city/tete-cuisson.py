import numpy as np
from PIL import Image
from scipy import ndimage as nd
S=1.5
im=np.array(Image.open('head_raw.png')).astype(np.float32)  # head_raw.png : écrit par tete.py
H,W=im.shape[:2]; yy,xx=np.mgrid[0:H,0:W].astype(np.float32)
rng=np.random.default_rng(2)
# pupilles d'origine effacées (elles sont redessinées et suivent le pointeur)
for cx,cy in [(693,192),(1113,191)]:
    cx*=S;cy*=S
    d=np.hypot(xx-cx,yy-cy)
    ring=(d>29*S)&(d<48*S)&(im[:,:,:3].mean(2)>170)
    col=im[ring][:,:3].mean(0)*1.04
    fill=np.zeros_like(im[:,:,:3]); fill[:]=col
    shade=1-np.clip((yy-cy)/(30*S),0,1)*0.2
    fill=fill*shade[...,None]+rng.normal(0,4,fill.shape)
    w=np.clip((29*S-d)/(4*S),0,1)[...,None]
    im[:,:,:3]=im[:,:,:3]*(1-w)+fill*w
Image.fromarray(np.clip(im,0,255).astype(np.uint8)).save('nopupil.png')
# --- éclairage cuit dans l'image (avant : recalculé plein écran à chaque image) ---
rgb=im[:,:,:3];A=im[:,:,3]/255
ux,uy=-0.66,-0.75; b=2.0*S
nx=(xx/W-.5)*W/H; ny=yy/H-.5
t=.49+.13*(nx*-ux+ny*-uy)/.8
g=np.where(t<.32,0,.75*(t-.32)/.68)
rgb=rgb*(1-g)[...,None]
rgb=rgb*(1-0.26)
sh=lambda dx,dy: nd.shift(A,(dy,dx),order=1,mode='constant')
m2=A*(1-sh(1.6*ux*b,1.6*uy*b))
rgb=rgb*(1-.45*m2)[...,None]
col=np.array([255,244,222],np.float32)
m1=A*(1-sh(-ux*b,-uy*b))
# (plus de liseré clair sur le contour : la créature doit se fondre dans la pénombre ;
#  au contraire, le bord extérieur s'assombrit un peu)
edge=np.clip(1-nd.gaussian_filter((A>0.5).astype(np.float32),3*S)*1.0,0,1)*(A>0.02)
rgb=rgb*(1-0.55*np.clip(edge*2,0,1))[...,None]
out=np.dstack([np.clip(rgb,0,255),A*255]).astype(np.uint8)
Image.fromarray(out).save('/home/claude/site/assets/tete-machine.webp',quality=88,method=6)
# ombre portée : silhouette floue, très petite
P=24
sil=Image.fromarray((A*255).astype(np.uint8)).resize((W//10,H//10),Image.LANCZOS)
pad=Image.new('L',(sil.width+2*P,sil.height+2*P),0);pad.paste(sil,(P,P))
from PIL import ImageFilter
pad=pad.filter(ImageFilter.GaussianBlur(5))
o=Image.new('RGBA',pad.size,(0,0,0,0));o.putalpha(pad)
o.save('/home/claude/site/assets/tete-ombre.webp',quality=80);print(pad.size,'pad',P,'/',W//10)
# pénombre autour de la créature (pour bien l'incruster dans le fond) : silhouette très floue
P2=90
sil2=Image.fromarray((A*255).astype(np.uint8)).resize((W//10,H//10),Image.LANCZOS)
pad2=Image.new('L',(sil2.width+2*P2,sil2.height+2*P2),0);pad2.paste(sil2,(P2,P2))
pad2=pad2.filter(ImageFilter.MaxFilter(9)).filter(ImageFilter.GaussianBlur(26))
o2=Image.new('RGBA',pad2.size,(0,0,0,0));o2.putalpha(pad2)
o2.save('/home/claude/site/assets/tete-halo.webp',quality=80);print(pad2.size,'pad',P2)
