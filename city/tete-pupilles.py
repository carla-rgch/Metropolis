import numpy as np
from PIL import Image
im=np.array(Image.open('/tmp/head/tete_avec_pupilles.png')).astype(float)
H,W=im.shape[:2]; yy,xx=np.mgrid[0:H,0:W]
rng=np.random.default_rng(2)
for cx,cy in [(693,192),(1113,191)]:
    d=np.hypot(xx-cx,yy-cy)
    ring=(d>29)&(d<48)&(im[:,:,:3].mean(2)>170)
    col=im[ring][:,:3].mean(0)*1.04
    fill=np.zeros_like(im[:,:,:3]); fill[:]=col
    shade=1-np.clip((yy-cy)/30,0,1)*0.2
    fill=fill*shade[...,None]+rng.normal(0,4,fill.shape)
    w=np.clip((29-d)/4,0,1)[...,None]
    im[:,:,:3]=im[:,:,:3]*(1-w)+fill*w
Image.fromarray(np.clip(im,0,255).astype(np.uint8)).save('/home/claude/site/assets/tete-machine.webp',quality=90,method=6)
