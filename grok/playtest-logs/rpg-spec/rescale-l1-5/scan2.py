from guards import *
def row(L,b,g,n=300):
    a=run(L,b,g,n=n); c=run(L,b,g,n=n,entry_hp=0.75)
    return f"L{L} full {a['win_pct']}% left {a['med_left']} | 75% {c['win_pct']}%"
JG=[mk(Bail,'Bailiff'),mk(Hound,'Hound'),mk(Aud,'Auditor')]
CG=[mk(HG,'HG'),mk(HG,'HG'),mk(MK,'MK'),mk(MK,'MK')]
for hp in (180,220,260):
  for atk in (9,10,11,12):
    b=E('J',hp,atk,8,10,heavy=130,heavy_every=3)
    print('J',hp,atk,' || '.join(row(L,b,JG) for L in (3,4)),flush=True)
for hp in (220,260,300,340):
  for atk in (11,12,13,14):
    b=E('C',hp,atk,10,11,heavy=130,heavy_every=3)
    print('C',hp,atk,' || '.join(row(L,b,CG) for L in (4,5)),flush=True)
