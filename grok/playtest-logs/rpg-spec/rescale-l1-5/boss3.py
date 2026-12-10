"""Three-boss sim with RCK on AUTO, Wait-mode ATB (menus don't advance time), scarce healing.
Party stats from spec 7.1. Enemies/bosses parameterised so Deck 3 can be re-tuned."""
import random, statistics, sys, json

def dmg(atk, power, dfn, var=1.0, crit=False):
    return max(1.0, atk*power/100*50/(50+dfn)) * var * (1.5 if crit else 0.0 + 1.0)
FILL = 20.0  # per second at SPD 10

def party_stats(L):
    p = dict(name='pilot', hp=64+12*(L-1), atk=13+2*(L-1), dfn=8+2*(L-1), spd=10+0.3*(L-1))
    r = dict(name='rck',   hp=52+10*(L-1), atk=8+1.5*(L-1), dfn=6+1.5*(L-1), spd=9+0.3*(L-1))
    return p, r

def E(name, hp, atk, dfn, spd, heavy=None, heavy_every=0):
    return dict(name=name, hp=hp, atk=atk, dfn=dfn, spd=spd, heavy=heavy, heavy_every=heavy_every)

def fight(L, boss, guards, seed, entry_hp=1.0, kits=1, pilot_policy='fight', rck='auto',
          patch_cd_turns=3, patch_amt=12, kit_heal=30, wait_mode=True):
    rng = random.Random(seed)
    p, r = party_stats(L)
    party = [p, r]
    for u in party:
        u['max'] = u['hp']; u['hp'] = u['hp']*entry_hp; u['down'] = False
    foes = [dict(boss)] + [dict(g) for g in guards]
    for u in party + foes:
        u['bar'] = 0.0; u['n'] = 0
    dmg_by = {'pilot': 0.0, 'rck': 0.0}
    rck_patch_cd = 0          # in RCK turns
    kit = [kits]
    dt = 1/30; t = 0.0
    focus = {'pilot': 3, 'rck': 3}
    while t < 900:
        t += dt
        for u in party + foes:
            if u.get('down') or u['hp'] <= 0: continue
            u['bar'] += FILL*u['spd']/10*dt
        # enemies act
        for e in foes:
            if e['hp'] > 0 and e['bar'] >= 100:
                e['bar'] -= 100; e['n'] += 1
                live = [q for q in party if not q['down']]
                if not live: break
                power = e['heavy'] if (e['heavy'] and e['n'] % e['heavy_every'] == 0) else 100
                tgt = rng.choice(live)
                tgt['hp'] -= dmg(e['atk'], power, tgt['dfn'], rng.uniform(.92, 1.08))
                if tgt['hp'] <= 0: tgt['hp'] = 0; tgt['down'] = True
        # party
        for u in party:
            if u['down'] or u['bar'] < 100: continue
            u['bar'] -= 100; u['n'] += 1
            alive = [e for e in foes if e['hp'] > 0]
            if not alive: break
            if u['name'] == 'pilot':
                # player: kit if someone < 35% and kit left
                low = [q for q in party if not q['down'] and q['hp'] < 0.35*q['max']]
                if pilot_policy == 'fight' and low and kit[0] > 0:
                    kit[0] -= 1; q = min(low, key=lambda q: q['hp']/q['max']); q['hp'] = min(q['max'], q['hp'] + kit_heal); continue
                if pilot_policy == 'passive':
                    continue   # player does nothing (Defend-ish): tests whether RCK can win alone
                guards_alive = [g for g in foes[1:] if g['hp'] > 0]
                if guards_alive and rng.random() < 0.6:
                    tgt = min(guards_alive, key=lambda e: e['hp'])
                else:
                    tgt = foes[0] if foes[0]['hp'] > 0 else min(alive, key=lambda e: e['hp'])
                power = 150 if u['n'] % 3 == 0 else 100
                d = dmg(u['atk'], power, tgt['dfn'], rng.uniform(.92, 1.08))
                tgt['hp'] -= d; dmg_by['pilot'] += min(d, max(0, tgt['hp'] + d))
            else:  # RCK
                if rck == 'none':
                    continue
                rck_patch_cd = max(0, rck_patch_cd - 1)
                low = [q for q in party if not q['down'] and q['hp'] < 0.40*q['max']]
                if low and rck_patch_cd == 0:
                    q = min(low, key=lambda q: q['hp']/q['max']); q['hp'] = min(q['max'], q['hp'] + patch_amt)
                    rck_patch_cd = patch_cd_turns; continue
                tgt = min(alive, key=lambda e: e['hp'])
                d = dmg(u['atk'], 70, tgt['dfn'], rng.uniform(.92, 1.08))   # Cover Fire
                tgt['hp'] -= d; dmg_by['rck'] += min(d, max(0, tgt['hp'] + d))
        # boss dead -> win (guards irrelevant once boss falls? keep FF style: all foes dead) -> use all foes dead OR boss dead
        if foes[0]['hp'] <= 0:
            return 'win', party, dmg_by, t
        if all(q['down'] for q in party):
            return 'lose', party, dmg_by, t
    return 'timeout', party, dmg_by, t

def run(L, boss, guards, n=500, **kw):
    wins = 0; left = []; share = []
    for s in range(n):
        res, party, dmg_by, t = fight(L, boss, guards, s, **kw)
        if res == 'win':
            wins += 1
            left.append(100*sum(max(0, q['hp']) for q in party)/sum(q['max'] for q in party))
        tot = dmg_by['pilot'] + dmg_by['rck']
        if tot > 0: share.append(dmg_by['rck']/tot)
    left.sort()
    return dict(wins=wins, n=n, win_pct=round(100*wins/n, 1),
                med_left=round(statistics.median(left), 1) if left else None,
                p10_left=round(left[len(left)//10], 1) if left else None,
                rck_share=round(100*statistics.mean(share), 1) if share else None)
