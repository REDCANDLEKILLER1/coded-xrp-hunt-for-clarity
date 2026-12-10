import random, statistics, math
exec(open('/workspace/pwdeck/rpg_sim.py').read().split("def battle")[0])
def boss_battle(party,boss,guards,rng,pot,guard_power=100,boss_power=130,heal=30,skill_every=3):
    foes=[boss]+guards
    for u in party+foes: u['bar']=0; u['n']=0
    dt=1/60;t=0
    while t<1200:
        t+=dt
        for u in party+foes:
            if u['down'] or u['hp']<=0: continue
            u['bar']+=FILL*u['spd']/10*dt
        for e in foes:
            if e['hp']>0 and e['bar']>=100:
                e['bar']-=100; e['n']+=1
                live=[p for p in party if not p['down']]
                if not live: break
                power=boss_power if (e is boss and e['n']%3==0) else 100  # boss heavy every 3rd
                tgt=rng.choice(live); tgt['hp']-=dmg(e['atk'],power,tgt['dfn'],rng.uniform(.92,1.08))
                if tgt['hp']<=0: tgt['hp']=0; tgt['down']=True
        for p in party:
            if p['down'] or p['bar']<100: continue
            p['bar']-=100; p['n']+=1
            low=[q for q in party if not q['down'] and q['hp']<0.35*q['max']]
            if low and pot[0]>0:
                pot[0]-=1; q=min(low,key=lambda q:q['hp']/q['max']); q['hp']=min(q['max'],q['hp']+heal); continue
            if p['name']=='rck' and p['n']%3==0:   # RCK support: patch lowest ally for small heal
                q=min([q for q in party if not q['down']],key=lambda q:q['hp']/q['max'])
                q['hp']=min(q['max'],q['hp']+12); continue
            alive_g=[g for g in guards if g['hp']>0]
            tgt = alive_g[0] if alive_g and p['name']=='pilot' and rng.random()<0.5 else (boss if boss['hp']>0 else alive_g[0])
            power = 150 if (p['name']=='pilot' and p['n']%3==0) else 100  # pilot skill every 3rd
            tgt['hp']-=dmg(p['atk'],power,tgt['dfn'],rng.uniform(.92,1.08))
        if boss['hp']<=0: return 'win',t
        if all(p['down'] for p in party): return 'lose',t
    return 'timeout',t
