from boss3 import *
def row(L,b,g,n=200):
    a=run(L,b,g,n=n); c=run(L,b,g,n=n,entry_hp=0.75)
    return f"L{L} full {a['win_pct']}% left {a['med_left']} | 75% {c['win_pct']}%"
J=E('J',260,12,8,10,heavy=130,heavy_every=3)
C=E('C',300,14,10,11,heavy=130,heavy_every=3)
for s in (1.0,0.8,0.65,0.5):
    Bail=E('Bailiff', 70*s, 11*s, 8*s, 6); Hound=E('Hound', 36*s, 11*s, 4*s, 14); Aud=E('Auditor', 38*s, 6*s, 5*s, 9)
    print('J guards x',s, ' || '.join(row(L,J,[Bail,Hound,Aud]) for L in (3,4)))
for s in (1.0,0.8,0.65,0.5,0.4):
    HG=E('HonorGuard', 80*s, 13*s, 9*s, 6); MK=E('Marksman', 50*s, 12*s, 5*s, 10)
    print('C guards x',s, ' || '.join(row(L,C,[HG,HG,MK,MK]) for L in (4,5)))
