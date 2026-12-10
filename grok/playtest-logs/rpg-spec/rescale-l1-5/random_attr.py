"""Random-fight attrition on the L1-5 scale (adapted from rpg_sim.py). One starting Liquidity Cell (30 HP) shared across the chain."""
import random, statistics
src=open('/workspace/pwdeck/rpg_sim.py').read()
exec(src.split("def mk(")[0])
def mk(d,name): return dict(d,name=name,max=d['hp'],down=False,bar=0)
def party(L):
    p=dict(hp=64+12*(L-1),atk=13+2*(L-1),dfn=8+2*(L-1),spd=10+0.3*(L-1))
    r=dict(hp=52+10*(L-1),atk=8+1.5*(L-1),dfn=6+1.5*(L-1),spd=9+0.3*(L-1))
    return p,r
from guards import Drone,Trooper,RSU,Bail,Hound,Aud,HG,MK
EN=dict(drone=Drone,trooper=Trooper,rsu=RSU,bailiff=Bail,hound=Hound,auditor=Aud,honor=HG,marksman=MK)
def chain(groups,L,seed,potions=1):
    rng=random.Random(seed); p,r=party(L)
    party_=[mk(p,'pilot'),mk(r,'rck')]; pot=[potions]; row=[]
    for g in groups:
        foes=[mk(EN[x],x) for x in g]
        res,t=battle(party_,foes,rng,pot,30)
        if res!='win': row.append(None); break
        row.append(100*sum(x['hp'] for x in party_)/sum(x['max'] for x in party_))
    return row
decks={
 'D1 (party L1)':(1,[['trooper','drone'],['drone','drone'],['trooper','trooper'],['trooper','rsu'],['rsu','drone']]),
 'D2 (party L3)':(3,[['bailiff','hound'],['hound','auditor'],['bailiff','auditor'],['hound','hound'],['bailiff','hound']]),
 'D3 (party L4)':(4,[['honor','marksman'],['marksman','marksman'],['honor','honor'],['honor','marksman']]),
}
for name,(L,groups) in decks.items():
    for pot in (0,1):
        losses=0; rows={}
        for s in range(1000):
            row=chain(groups,L,s,pot)
            if row and row[-1] is None: losses+=1
            for i,v in enumerate(row):
                if v is not None: rows.setdefault(i+1,[]).append(v)
        print(name,'cells',pot,'wipes',losses,{i:round(statistics.median(v),1) for i,v in rows.items()})
