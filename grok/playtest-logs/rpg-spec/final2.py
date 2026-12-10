from boss3 import *
def g3(s3): return [E('EG',90*s3,15*s3,12*s3,6),E('EG',90*s3,15*s3,12*s3,6),E('EC',44*s3,6*s3,5*s3,9),E('EC',44*s3,6*s3,5*s3,9)]
B = {
 'Warden (D1)': (E('Warden', 320, 16, 9, 8, heavy=140, heavy_every=3), [E('Trooper', 40, 9, 5, 8), E('Drone', 26, 7, 3, 11)], (3,4,5,6)),
 'Jailer (D2)': (E('Jailer', 600, 27, 20, 10, heavy=140, heavy_every=3), [E('Enforcer', 90, 15, 12, 6), E('Hound', 40, 14, 4, 14), E('Caster', 44, 6, 5, 9)], (10,11,12,13)),
 'Captain (D3)': (E('Captain', 650, 30, 26, 11, heavy=140, heavy_every=3), g3(1.2), (13,14,15,16)),
}
for name,(boss,g,levels) in B.items():
    print('==',name)
    for L in levels:
        a=run(L,boss,g,n=500); b=run(L,boss,g,n=500,entry_hp=0.75)
        p=run(L,boss,g,n=500,pilot_policy='passive')
        nr=run(L,boss,g,n=500,rck='none')
        print(f" L{L}: full {a['win_pct']}% med left {a['med_left']} p10 {a['p10_left']} | entry75% {b['win_pct']}% | pilot passive {p['win_pct']}% | no RCK {nr['win_pct']}% | RCK dmg share {a['rck_share']}%")
