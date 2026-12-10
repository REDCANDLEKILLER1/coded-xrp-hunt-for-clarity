import json,subprocess,re
root='/workspace/coded-a1d9245'
m=json.load(open(root+'/public/assets/audio/voice-manifest.json'))['lines']
src=open(root+'/src/game/content/BossBanter.ts').read()
# scene lines: OPENING_EXCHANGE, BOSS_ASIDES, entrance blocks
def dur(f):
    o=subprocess.run(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',root+'/public/assets/audio/'+f],capture_output=True,text=True).stdout.strip()
    return float(o)
rows=[]
for k,f in m.items():
    sp,text=k.split('|',1)
    d=dur(f); rt=min(11,3.0+len(text)*0.09)
    rows.append((sp,text,f,d,rt))
json.dump(rows,open('/workspace/pw18/clipdur.json','w'),indent=0)
# scene lines
scene=[]
for blk in re.findall(r"entrance: \[(.*?)\]",src,re.S)+[re.search(r"OPENING_EXCHANGE: BanterLine\[\] = \[(.*?)\];",src,re.S).group(1),re.search(r"BOSS_ASIDES.*?= \{(.*?)\n\};",src,re.S).group(1)]:
    for sp,q,t in re.findall(r"speaker: '(\w+)', text: (['\"])(.*?)\2 \}",blk):
        scene.append((sp,t.replace("\\'","'")))
print('scene lines',len(scene))
miss=0;tight=[]
for sp,t in scene:
    f=m.get(sp+'|'+t)
    if not f: print('NO CLIP',sp,t);miss+=1;continue
    d=dur(f);rt=min(11,3.0+len(t)*0.09)
    tight.append((rt-d,sp,t,f,d,rt))
tight.sort()
for r in tight: print('margin %.2fs clip %.2fs backstop %.2fs %s %s | %s'%(r[0],r[4],r[5],r[1],r[3],r[2]))
print('missing',miss)
