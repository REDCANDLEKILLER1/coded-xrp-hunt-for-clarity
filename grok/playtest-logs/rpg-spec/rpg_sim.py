import random, statistics, math
def dmg(atk,power,dfn,var=1.0): return max(1.0, atk*power/100*50/(50+dfn))*var
FILL=100/5.0
def battle(party, foes, rng, pot, heal_amt=30, threshold=0.35):
    for u in party+foes: u['bar']=0
    dt=1/60; t=0
    while t<900:
        t+=dt
        for u in party+foes:
            if u['down'] or u['hp']<=0: continue
            u['bar']+=FILL*u['spd']/10*dt
        for e in foes:
            if e['hp']>0 and e['bar']>=100:
                e['bar']-=100
                live=[p for p in party if not p['down']]
                if not live: break
                tgt=rng.choice(live); tgt['hp']-=dmg(e['atk'],100,tgt['dfn'],rng.uniform(.92,1.08))
                if tgt['hp']<=0: tgt['hp']=0; tgt['down']=True
        for p in party:
            if p['down'] or p['bar']<100: continue
            p['bar']-=100
            low=[q for q in party if not q['down'] and q['hp']<threshold*q['max']]
            if low and pot[0]>0:
                pot[0]-=1; q=min(low,key=lambda q:q['hp']/q['max']); q['hp']=min(q['max'],q['hp']+heal_amt); continue
            alive=[e for e in foes if e['hp']>0]
            if not alive: break
            tgt=min(alive,key=lambda e:e['hp'])
            tgt['hp']-=dmg(p['atk'],100,tgt['dfn'],rng.uniform(.92,1.08))
        if all(e['hp']<=0 for e in foes): return 'win', t
        if all(p['down'] for p in party): return 'lose', t
    return 'timeout', t
def mk(d,name): return dict(d,name=name,max=d['hp'],down=False,bar=0)
def run(groups, EN, H, R, potions=1, n=1500, heal=30):
    out=[]; losses=0; times=[]
    for s in range(n):
        rng=random.Random(s)
        party=[mk(H,'pilot'),mk(R,'rck')]; pot=[potions]; row=[]
        for g in groups:
            foes=[mk(EN[x],x) for x in g]
            r,t=battle(party,foes,rng,pot,heal)
            if r!='win': losses+=1; row.append(None); break
            row.append(100*sum(p['hp'] for p in party)/sum(p['max'] for p in party)); times.append(t)
        out.append(row)
    med=[]
    for i in range(len(groups)):
        vals=[r[i] for r in out if len(r)>i and r[i] is not None]
        med.append(round(statistics.median(vals),1) if vals else None)
    return losses, med
