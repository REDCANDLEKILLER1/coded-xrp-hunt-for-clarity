"""Rescaled three-boss sim for Michael's Level 1 roster (party L1 -> soft cap ~L5).
Same engine as boss3.py (RCK AUTO per spec 5.1, Wait mode, 1 starting Liquidity Cell 30 HP, boss heavy every 3rd turn power 130)."""
from guards import *
import json
W_G=[mk(Trooper,'Trooper'),mk(Drone,'Sentry9')]
J_G=[mk(Bail,'Bailiff'),mk(Hound,'Hound'),mk(Aud,'Auditor')]
s=0.65
CG=[E('HonorGuard',HG['hp']*s,HG['atk']*s,HG['dfn']*s,7)]*2+[E('Marksman',MK['hp']*s,MK['atk']*s,MK['dfn']*s,10)]*2
B=[
 ('Warden (D1) 240/11/6 + Trooper, Sentry-9', E('Warden',240,11,6,8,heavy=130,heavy_every=3), W_G, (1,2,3)),
 ('Chief Jailer (D2) 200/11/8 + Bailiff, Hound, Auditor', E('Jailer',200,11,8,10,heavy=130,heavy_every=3), J_G, (2,3,4)),
 ('Captain (D3) 220/11/10 + 2 Honor Guard, 2 Marksman (stage guards 0.65x)', E('Captain',220,11,10,11,heavy=130,heavy_every=3), CG, (3,4,5)),
]
out={}
for name,b,g,levels in B:
    print('==',name)
    for L in levels:
        a=run(L,b,g,n=500); c=run(L,b,g,n=500,entry_hp=0.75)
        p=run(L,b,g,n=500,pilot_policy='passive'); nr=run(L,b,g,n=500,rck='none')
        print(f" L{L}: full {a['win_pct']}% med left {a['med_left']} p10 {a['p10_left']} | entry75% {c['win_pct']}% | pilot passive {p['win_pct']}% | no RCK {nr['win_pct']}% | RCK dmg share {a['rck_share']}%",flush=True)
