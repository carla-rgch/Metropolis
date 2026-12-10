from PIL import Image;import numpy as np
from scipy import ndimage as nd
import sys
SRC=sys.argv[1] if len(sys.argv)>1 else '/mnt/user-data/uploads/e4027666-image.png'   # Head-Machine.png fourni
a=np.array(Image.open(SRC).convert('RGBA')).astype(np.float32)
rgb=a[:,:,:3];lum=rgb.mean(2);H,W=lum.shape
content=np.load('tete-contour.npy')  # écrit par tete-contour.py
yy,xx=np.mgrid[0:H,0:W].astype(np.float32)
def ss(e0,e1,x):
    t=np.clip((x-e0)/(e1-e0),0,1);return t*t*(3-2*t)
# --- ouverture de la gueule : intérieur sombre du cadre, dents exclues ---
X0,X1,Y0,Y1,R=1625,2395,930,1905,110
cand=(xx>X0)&(xx<X1)&(yy>Y0)&(yy<Y1)
for cx,sx in ((X0+R,-1),(X1-R,1)):
    cand&=~((yy<Y0+R)&((xx-cx)*sx>0)&(np.hypot(xx-cx,yy-(Y0+R))>R))
dark=nd.uniform_filter(lum,9)<95
O=cand&dark
lab,n=nd.label(O);O=lab==lab[1250,2000]
# petits trous (bruit) bouchés, les dents (grands trous) restent
holes=nd.binary_fill_holes(O)&~O
hl,hn=nd.label(holes);sizes=nd.sum(holes,hl,range(1,hn+1))
small=np.isin(hl,np.where(sizes<2500)[0]+1);O|=small
O=nd.binary_opening(O,iterations=2)
np.save('O.npy',O)
F=46.0
Of=nd.binary_fill_holes(O); teeth=Of&~O
# près du cadre : fondu large ; autour des dents : fondu court (sinon un halo gris les entoure)
Kedge=np.maximum(1-ss(0,F,nd.distance_transform_edt(Of)),1-ss(0,12,nd.distance_transform_edt(~teeth)))
# escalier : trapèze, se perd dans le noir vers le haut, bords adoucis
ya,yb=1440,1850
lx=1790+(1665-1790)*(yy-ya)/(yb-ya); rx=2220+(2370-2220)*(yy-ya)/(yb-ya)
inside=np.minimum(xx-lx,rx-xx)
sm=ss(-4,30,inside)
V=ss(1455,1830,yy)**1.25
Kst=sm*V*(yy>ya-10)
K=np.maximum(Kedge,Kst)
# les dents se perdent dans l'ombre vers le haut (racines sombres, pointes éclairées)
tz=nd.gaussian_filter(nd.binary_dilation(teeth,iterations=14).astype(np.float32),4)
K=np.where(O,K,1.0)*(1-tz*(1-(0.3+0.7*ss(950,1065,yy))))
O=O|(tz>0.01)
T=np.where(O,1-K,0);T=nd.gaussian_filter(T,1.5);K=1-T
alphaM=np.clip(K*3,0,1)
rgbo=rgb*(K/np.maximum(alphaM,1e-3))[...,None]
# silhouette extérieure : bord sans liseré blanc (les pixels du bord prennent la couleur de
# l'intérieur le plus proche, le fond blanc d'origine ne bave plus) et légèrement rentré
core=nd.binary_erosion(content,iterations=4)
_,(iy,ix)=nd.distance_transform_edt(~core,return_indices=True)
band=~core
rgbo[band]=rgbo[iy[band],ix[band]]
al=nd.gaussian_filter(nd.binary_erosion(content,iterations=2).astype(np.float32),1.2)
al[~content]=0
A=al*alphaM
out=np.dstack([np.clip(rgbo,0,255),A*255]).astype(np.uint8)
x0,y0=41,81;w=3930;h=round(w*1400/1800)
o=Image.fromarray(out).crop((x0,y0,x0+w,y0+h)).resize((2700,2100),Image.LANCZOS)
o.save('head_raw.png')
v=Image.new('RGBA',o.size,(200,40,40,255));v.alpha_composite(o);v.convert('RGB').crop((1000,350,1700,1000)).save('check_mouth.png')
