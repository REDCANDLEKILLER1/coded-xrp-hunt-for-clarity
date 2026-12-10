from boss3 import *
# Deck 2 regulars (proposed)
Bail=dict(hp=60,atk=11,dfn=8,spd=6); Hound=dict(hp=32,atk=11,dfn=4,spd=14); Aud=dict(hp=34,atk=6,dfn=5,spd=9)
# Deck 3 regulars (proposed)
HG=dict(hp=66,atk=12,dfn=9,spd=7); MK=dict(hp=44,atk=12,dfn=5,spd=10)
# Deck 1 regulars (unchanged)
Drone=dict(hp=26,atk=7,dfn=3,spd=11); Trooper=dict(hp=40,atk=9,dfn=5,spd=8); RSU=dict(hp=56,atk=7,dfn=10,spd=5)
def mk(d,n,heavy=None,every=0): return E(n,d['hp'],d['atk'],d['dfn'],d['spd'],heavy,every)
