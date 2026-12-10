# CODED: XRP — Game-Feel Verdict (Grok, Nov 28, 2026)

Based on the playtest runs on `3147db7` and the code. A scripted pilot did the real-time playing, so treat the "feel" calls as a strong read, not hands-on gospel.

## 1. Wave 1 dying in 6–8 seconds: a bad first impression, not genre toughness

The great shooters are brutal later and generous early.

- **Raiden:** the opening is popcorn tanks and slow aimed shots, so you can learn your ship's width.
- **DoDonPachi:** stage 1 is famously easy. The challenge there is chasing the combo, not surviving.
- **Ikaruga:** chapter 1 teaches the polarity switch with almost no bullets that can hurt you.

Their first 20 seconds are about power and feel. You shoot, things explode, you feel big, and danger only comes after you've learned you can move.

**Fix:** save the 8-second kill on a player who doesn't move for wave 3 or later. On wave 1, keep enemy fire slow, readable and sparse, so that standing still survives about 20 seconds. The first death should feel like the player's fault, never the game's.

## 2. RCK in evade 25–50% of his life: he reads as a coward, not a survivor

A scrappy survivor is defined by moments where he's clearly in the fight and taking hits for you. Then he limps off, and you notice when he's back. Right now he:

- often isn't firing,
- sits on top of the player's ship (the N1 regression), and
- announces he's falling back before the player has settled in.

That hurts the fun. He takes up space without making the player feel stronger, and his lines promise a hero that the play doesn't deliver.

**Fix:** make his retreats shorter, rarer and more dramatic, at roughly 10–15% of his life. He should visibly smoke, call it out, then roar back with a "Back on the wing" burst that clears a lane. His comeback should be a moment the player looks forward to.

## 3. Where the excitement lives right now

- **RCK's voice.** He's both the wingman and the enemy fleet's commander, talking back to you. None of the classics have that hook; it's the game's own.
- **The heavy and the bosses arriving.** These feel like events. But the Whale Scout is thin early, and the bosses pile up because of the wave skip.

## 4. What's missing compared to the shooters people love

- **A risk-for-reward scoring loop.** DoDonPachi has its combo chain, Ikaruga its color chains, Raiden its medals and point-blank kills. You score more by playing more dangerously, and that's where "one more run" comes from. Here, score mostly just rises and drives the wave number.
- **Pacing with breathing room.** The classics alternate pressure, a lull, a setpiece, then a boss. Here all four bosses come within about 4 minutes, with no build-up.
- **Readable, designed bullet patterns.** The best patterns are shapes you learn and beat. Random boss reinforcements work against that.
- **Juice.** Screen shake on big kills, a short freeze when the boss dies, and a bomb that feels like a nuke. Michael should check this by hand, since I can't judge feel from where I sit.

## 5. The one change with the most fun per hour: a chain multiplier

- Each kill within about 1.5 seconds of the last one bumps a visible multiplier.
- A gap drops it back to 1×.
- RCK calls out milestones in both roles: "x10, now you're flying" as the wingman, "He's getting cocky" as the fleet commander.

This is about an afternoon of work. It turns auto-fire into aggression, gives RCK's voice something to react to, and gives players a score they want to beat.

**Prerequisite:** first fix the wave skip, so score no longer drives the waves. Otherwise a chain system would make bosses pile up even faster.
