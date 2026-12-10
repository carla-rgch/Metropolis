from PIL import Image, ImageFilter;import numpy as np
from scipy import ndimage as nd
im=Image.open('/mnt/user-data/uploads/700398de-image.png').convert('RGBA');a=np.array(im)
rgb=a[:,:,:3].astype(float);lum=rgb.mean(2);A=a[:,:,3]
H,W=lum.shape
white=(rgb.min(2)>225)|(A<128)
lab,n=nd.label(white)
border=set(np.unique(np.concatenate([lab[0],lab[-1],lab[:,0],lab[:,-1]])))-{0}
bg=np.isin(lab,list(border))
# petits trous blancs isolés dans le fond (bords mal détourés) : on remplit le contenu
content=nd.binary_fill_holes(~bg)
content=nd.binary_opening(content,iterations=2)
yy,xx=np.mgrid[0:H,0:W]
# ouverture de la gueule
X0,X1,Y0,Y1,R=2030,2990,1180,2400,150
op=(xx>X0)&(xx<X1)&(yy>Y0)&(yy<Y1)
for (cxr,sx) in ((X0+R,-1),(X1-R,1)):
    corner=(yy<Y0+R)&((xx-cxr)*sx>0)&(np.hypot(xx-cxr,yy-(Y0+R))>R)
    op&=~corner
from skimage.morphology import convex_hull_image
teeth=np.zeros((H,W),bool)
Ls=nd.uniform_filter(lum,5)
for tx0,tx1 in ((2180,2330),(2345,2480),(2550,2690),(2710,2850)):
    sub=Ls[1180:1400,tx0:tx1]>75
    lab_,n_=nd.label(sub)
    if n_==0: continue
    sizes=nd.sum(sub,lab_,range(1,n_+1));k=np.argmax(sizes)+1
    teeth[1180:1400,tx0:tx1]|=convex_hull_image(lab_==k)
teeth=nd.binary_dilation(teeth,iterations=5)
teeth|=(yy<1232)
op&=~teeth
# escalier : trapèze, apparaît progressivement depuis le fond de la gueule
def edge(y,a,b):
    return np.where(y<2400,a[0]+(a[1]-a[0])*(y-1800)/600,a[1]+(b-a[1])*(y-2400)/200)
lx=edge(yy,(2230,2040),2010); rx=edge(yy,(2790,2980),3010)
stairs=(yy>=1800)&(xx>=lx-4)&(xx<=rx+4)
salpha=np.clip((yy-1800)/260,0,1)
alpha=np.ones((H,W))
alpha[op]=0
s_in=op&stairs
alpha[s_in]=1.0   # escalier opaque ; le haut se perd dans la pénombre (assombri, pas transparent)
alpha[~content]=0
alpha=nd.gaussian_filter(alpha,1.6)
alpha[~nd.binary_dilation(content,iterations=2)]=0
out=a.copy();out[:,:,3]=(alpha*255).astype(np.uint8)
t_=np.clip((yy-1800)/950,0,1); dk=(t_*t_*(3-2*t_))**1.5
cxs=(lx+rx)/2; hw=np.maximum(1,(rx-lx)/2)
dk=dk*(1-0.55*np.clip(np.abs(xx-cxs)/hw,0,1)**3*(1-t_))   # les bords de l'escalier, plus sombres dans la pénombre
shade=np.where(stairs&(yy<2750),dk,1.0)
out[:,:,:3]=(out[:,:,:3].astype(float)*shade[...,None]).astype(np.uint8)
ys,xs=np.where(alpha>0.02);x0,x1,y0,y1=xs.min(),xs.max()+1,ys.min(),ys.max()+1
print('bbox',x0,x1,y0,y1)
o=Image.fromarray(out).crop((x0,y0,x1,y1))
f=1800/(x1-x0);o=o.resize((1800,round((y1-y0)*f)),Image.LANCZOS)
print('size',o.size,'f',f,'offset',x0,y0)
o.save('/tmp/head/tete_avec_pupilles.png')
bgv=Image.new('RGBA',o.size,(200,40,40,255));bgv.alpha_composite(o);bgv.convert('RGB').resize((900,round(o.size[1]/2))).save('check.png')
