import json,re,sys,numpy as np
T='D:/Wardrobe-assets/type/'; D=sum((json.load(open(f'{T}f{i}.json')) for i in range(3)),[]); names=json.load(open(T+'names.json'))
M={'T-Shirt':'T-shirt','Polo':'Polo shirt','Shirt':'Shirt','Longsleeve':'Sweater','Hoodie':'Hoodie','Blazer':'Blazer','Outwear':'Jacket','Shorts':'Shorts','Pants':'Trousers','Hat':'Cap','Undershirt':'Inner layer','Shoes':'Sneakers'}
rng=np.random.default_rng(3); X=[];y=[];g=[];src=[]
jean=[i for i,n in enumerate(names) if re.search('jean',n)][0]
for k,d in enumerate(D):
    l=M.get(d['l'],d['l'])
    if l in('Dress','Skirt','Umbrella','Bracelet'): continue
    X.append(d['v']); y.append(l); g.append(k); src.append(d['l'] in M)
X=np.array(X,np.float32); C=sorted(set(y)); Y=np.array([C.index(c) for c in y]); src=np.array(src); n=len(Y); te=rng.random(n)<.2
mu=X[~te].reshape(-1,1000).mean(0); sd=X[~te].reshape(-1,1000).std(0)+.3; Z=(X-mu)/sd
A=np.concatenate([Z[~te,0],Z[~te,1]]); B=np.concatenate([Y[~te]]*2); cnt=np.bincount(B,minlength=len(C)); w=(1/np.sqrt(cnt))[B]; w/=w.mean()
W=np.zeros((1000,len(C)),np.float32); b=np.zeros(len(C),np.float32); mW=np.zeros_like(W);vW=np.zeros_like(W);mb=np.zeros_like(b);vb=np.zeros_like(b); t=0
sm=lambda z:(lambda e:e/e.sum(1,keepdims=True))(np.exp(z-z.max(1,keepdims=True)))
for ep in range(24):
    p=rng.permutation(len(B))
    for i in range(0,len(p),256):
        q=p[i:i+256]; P=sm(A[q]@W+b); P[np.arange(len(q)),B[q]]-=1; P*=w[q][:,None]; G=A[q].T@P/len(q)+2e-3*W; h=P.mean(0); t+=1; lr=2e-3*(1-ep/26)
        for a,m,v,gr in((W,mW,vW,G),(b,mb,vb,h)): m*=.9;m+=.1*gr;v*=.999;v+=.001*gr*gr;a-=lr*(m/(1-.9**t))/(np.sqrt(v/(1-.999**t))+1e-8)
P=sm(Z[te,0]@W+b); pr=P.argmax(1); yt=Y[te]
MAP=[(r'jersey|t-shirt','T-shirt'),(r'sweatshirt','Sweater'),(r'cardigan','Sweater'),(r'trench coat|fur coat|lab coat','Jacket'),(r'\bsuit\b','Blazer'),(r'\bjean','Trousers'),(r'swimming trunks','Shorts'),(r'running shoe','Sneakers'),(r'loafer','Loafers'),(r'sandal|clog','Sandals'),(r'cowboy boot','Boots'),(r'sunglass','Sunglasses'),(r'watch','Watch'),(r'stole|wool','Scarf'),(r'purse|backpack|mailbag','Bag'),(r'necklace|chain','Chain'),(r'tie\b','Tie'),(r'mitten','Gloves'),(r'bathing cap|baseball','Cap'),(r'bonnet','Beanie'),(r'buckle','Belt')]
hit=[next((c for r,c in MAP if re.search(r,n,re.I)),None) for n in names]; old=[]
for x in np.exp(X[te,0]):
    s={}
    for i in np.argsort(-x)[:12]:
        if hit[i] and x[i]>.03: s[hit[i]]=s.get(hit[i],0)+x[i]
    k=max(s,key=s.get,default=None); old.append(C.index(k) if k in C else -1)
old=np.array(old); print('photos',n,'held out',te.sum()); print('old right %.3f (no answer %.3f)'%((old==yt).mean(),(old<0).mean())); print('new right %.3f  top2 %.3f'%((pr==yt).mean(),np.mean([t in np.argsort(-q)[:2] for t,q in zip(yt,P)])))
for c in range(len(C)):
    k=yt==c
    if k.any(): print('%-12s n%3d old %.2f new %.2f  mistaken for %s'%(C[c],k.sum(),(old[k]==c).mean(),(pr[k]==c).mean(),[(C[i],int(v)) for i,v in sorted(enumerate(np.bincount(pr[k&(pr!=yt)],minlength=len(C))),key=lambda z:-z[1])[:2] if v]))
W2=W/sd[:,None]; b2=b-(mu/sd)@W; s=np.abs(W2).max()/127; q=np.round(W2/s).astype(np.int8)
P2=(X[te,0]@(q*s)+b2).argmax(1); print('after rounding %.3f'%(P2==yt).mean())
json.dump(dict(classes=C,scale=float(s),bias=[round(float(v),4) for v in b2],weights=__import__('base64').b64encode(q.tobytes()).decode()),open(T+'types.json','w'))
