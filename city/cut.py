from PIL import Image; import numpy as np
from scipy import ndimage as nd
F={'bloc':'1592f42a','epure':'ba01f1de','fusain':'afc20a6b','dome':'c61727ee','etagee':'72ecc60a','charbon':'69471c96','deco':'ac825a4a','beton':'7d2d2c50','gris':'a6568591','troisq':'34efa4d5'}
for k,h in F.items():
    im=Image.open(f'/mnt/user-data/uploads/{h}-image.png').convert('RGBA');a=np.array(im).astype(float)
    rgb=a[:,:,:3];A=a[:,:,3]
    white=(rgb.min(2)>232)|(A<100)
    lab,n=nd.label(white)
    border=set(np.unique(np.concatenate([lab[0],lab[-1],lab[:,0],lab[:,-1]])))-{0}
    bg=np.isin(lab,list(border))
    fg=nd.binary_fill_holes(~bg)
    fg=nd.binary_opening(fg,iterations=2)
    lab2,n2=nd.label(fg); sizes=nd.sum(fg,lab2,range(1,n2+1)); fg=lab2==(np.argmax(sizes)+1)
    # bord doux : on retire le liseré blanc
    er=nd.binary_erosion(fg,iterations=1)
    alpha=nd.gaussian_filter(er.astype(float),0.8)
    ys,xs=np.where(er);x0,x1,y0,y1=xs.min(),xs.max()+1,ys.min(),ys.max()+1
    out=np.dstack([rgb,alpha*255]).astype(np.uint8)[y0:y1,x0:x1]
    Image.fromarray(out).save(f'{k}.png')
    print(k,im.size,'->',out.shape[1],out.shape[0],'aspect',round(out.shape[1]/out.shape[0],3))
