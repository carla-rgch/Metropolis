from PIL import Image;import numpy as np
from scipy import ndimage as nd
import sys
a=np.array(Image.open(sys.argv[1]).convert('RGBA'))
rgb=a[:,:,:3].astype(float);A=a[:,:,3]
white=(rgb.min(2)>225)|(A<128)
lab,n=nd.label(white)
border=set(np.unique(np.concatenate([lab[0],lab[-1],lab[:,0],lab[:,-1]])))-{0}
bg=np.isin(lab,list(border))
content=nd.binary_fill_holes(~bg)
content=nd.binary_opening(content,iterations=2)
ys,xs=np.where(content);print(xs.min(),xs.max()+1,ys.min(),ys.max()+1)
np.save(sys.argv[2] if len(sys.argv)>2 else 'tete-contour.npy',content)
