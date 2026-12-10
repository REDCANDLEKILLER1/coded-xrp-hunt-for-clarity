from boss3 import *
T=E('Trooper', 40, 9, 5, 8); D=E('Drone', 26, 7, 3, 11)
def row(L,b,g,n=300):
    a=run(L,b,g,n=n); c=run(L,b,g,n=n,entry_hp=0.75)
    return f"L{L} full {a['win_pct']}% left {a['med_left']} | 75% {c['win_pct']}%"
for hp in (240,280,320):
  for atk in (10,11,12,13):
    for dfn in (5,7):
      b=E('W',hp,atk,dfn,8,heavy=130,heavy_every=3)
      print(hp,atk,dfn,' || '.join(row(L,b,[T,D]) for L in (1,2,3)))
