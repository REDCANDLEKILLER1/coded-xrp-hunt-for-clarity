from guards import *
def row(L,b,g,n=300):
    a=run(L,b,g,n=n); c=run(L,b,g,n=n,entry_hp=0.75)
    return f"L{L} full {a['win_pct']}% left {a['med_left']} | 75% {c['win_pct']}%"
for s in (1.0,0.8,0.65,0.5):
  hg=E('HG',HG['hp']*s,HG['atk']*s,HG['dfn']*s,7); mk_=E('MK',MK['hp']*s,MK['atk']*s,MK['dfn']*s,10)
  for bhp,batk in ((220,11),(260,12),(300,12)):
    b=E('C',bhp,batk,10,11,heavy=130,heavy_every=3)
    print('C guards x',s,'boss',bhp,batk,' || '.join(row(L,b,[hg,hg,mk_,mk_]) for L in (4,5)),flush=True)
