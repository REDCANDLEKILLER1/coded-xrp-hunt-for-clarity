from guards import *
def row(L,b,g,n=300):
    a=run(L,b,g,n=n)
    return f"L{L} full {a['win_pct']}% left {a['med_left']}"
for s in (0.55,0.6,0.65):
  hg=E('HG',HG['hp']*s,HG['atk']*s,HG['dfn']*s,7); mk_=E('MK',MK['hp']*s,MK['atk']*s,MK['dfn']*s,10)
  for bhp,batk in ((220,10),(220,11),(240,11),(260,11)):
    b=E('C',bhp,batk,10,11,heavy=130,heavy_every=3)
    print('C guards x',s,'boss',bhp,batk,' || '.join(row(L,b,[hg,hg,mk_,mk_]) for L in (4,5)),flush=True)
