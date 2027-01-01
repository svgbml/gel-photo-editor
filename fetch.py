# python fetch.py SHARD OF    public photos from open access papers (PMC), taken from the source data again; nothing of them is kept in the repository
import sys,re,json,os,io,zipfile,urllib.request
from concurrent.futures import ThreadPoolExecutor
B='https://pmc-oa-opendata.s3.amazonaws.com/';shard,of=map(int,sys.argv[1:3]);todo={}
for p in json.load(open('photos.json')): todo.setdefault(p['f'].split('/')[1].split('_')[0],[]).append(p)
ids=sorted(todo)[shard::of]
clean=lambda s:re.sub('[^A-Za-z0-9.]+','-',os.path.basename(s))
def paper(i):
    left=list(todo[i]); miss=[]
    try: s=urllib.request.urlopen(f'{B}?list-type=2&prefix=PMC{i}.',timeout=60).read().decode()
    except Exception as e: return [(p['f'],str(e)) for p in left]
    keys=re.findall(r'<Key>(.*?)</Key>.*?<Size>(\d+)</Size>',s)
    for k,z in keys:
        if not left: break
        for p in [p for p in left if int(z)==p['size']]:
            os.makedirs(os.path.dirname(p['f']),exist_ok=True); open(p['f'],'wb').write(urllib.request.urlopen(B+k,timeout=120).read()); left.remove(p)
        if not k.endswith('.zip') or int(z)>4e8: continue
        try: zf=zipfile.ZipFile(io.BytesIO(urllib.request.urlopen(B+k,timeout=300).read()))
        except Exception as e: miss.append((k,str(e))); continue
        for m in zf.infolist():
            for p in [p for p in left if m.file_size==p['size']]:
                end=p['f'].split('/')[1].split('_',1)[1]
                if clean(m.filename)[-20:]==end[-20:] or end.endswith(clean(m.filename)):
                    os.makedirs(os.path.dirname(p['f']),exist_ok=True); open(p['f'],'wb').write(zf.read(m)); left.remove(p)
    return [(p['f'],'not found') for p in left]
with ThreadPoolExecutor(4) as ex: bad=[b for r in ex.map(paper,ids) for b in r]
print('papers',len(ids),'photos',sum(len(todo[i]) for i in ids),'missing',len(bad)); print(*bad[:20],sep='\n')
