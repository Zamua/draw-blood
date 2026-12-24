import sys,glob
from PIL import Image
pre,out,cols,w=sys.argv[1],sys.argv[2],int(sys.argv[3]),int(sys.argv[4])
fs=sorted(glob.glob(pre+'*.jpg'))[:int(sys.argv[5]) if len(sys.argv)>5 else 60]
ims=[Image.open(f).convert('RGB') for f in fs]; h=int(ims[0].size[1]*w/ims[0].size[0])
o=Image.new('RGB',(w*cols,h*((len(ims)+cols-1)//cols)))
for i,m in enumerate(ims): o.paste(m.resize((w,h)),(i%cols*w,i//cols*h))
o.save(out,quality=84); print(len(ims),o.size)
