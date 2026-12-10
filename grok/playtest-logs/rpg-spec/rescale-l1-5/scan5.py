from guards import *
def row(L,b,g,n=300):
    a=run(L,b,g,n=n)
    return f"L{L} full {a['win_pct']}% left {a['med_left']}"
hg=E('HG',HG['hp'],HG['atk'],HG['dfn'],7); mk_=E('MK',MK['hp'],MK['atk'],MK['dfn'],10)
for bhp,batk in ((220,11),(240,12),(260,12),(280,13),(300,13)):
    b=E('C',bhp,batk,10,11,heavy=130,heavy_every=3)
    print('C 2 guards boss',bhp,batk,' || '.join(row(L,b,[hg,mk_]) for L in (4,5)),flush=True)
