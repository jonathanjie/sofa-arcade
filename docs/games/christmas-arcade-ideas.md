# Christmas arcade ideas

The [Christmas story arcade](christmas-story-arcade.md) is now the main plan. These secular ideas are a reserve.

Status: ideas, 22 December 2026. Nothing here is implemented or playtested. All games are for 4–8 phones and one TV on the [party platform](../PARTY_CONTRACT.md).

Six designers pitched 24 games. Three critics (party host, game designer, platform engineer) scored each from 1 to 10. The scores below are averages for the original pitches. The rules below include the critics' fixes, which have not been scored again. All numbers are starting points for tuning.

## The lineup

| Game | Type | Phone input | Round | Build | Score |
| --- | --- | --- | --- | --- | --- |
| [Too Many Santas](#too-many-santas) | Free-for-all action | Hold one button | 90 s | Small to medium | 8.2 |
| [Ring It From Memory](#ring-it-from-memory) | Co-op music | Tap bells | 120 s | Small | 8.5 |
| [Ugly Jumper](#ugly-jumper) | Bluffing | Wear the phone | 150 s | Small | 8.3 |
| [One More Mince Pie](#one-more-mince-pie) | Greed and lying | Thumb up or down | 120 s | Small | 8.0 |
| [O Tannenboom](#o-tannenboom) | Shared balancing | Stick and button | 115 s | Medium | 8.0 |
| [Snow Face](#snow-face) | Acting and guessing | Drag a feature | 132 s | Small code, card testing | 8.0 |
| [Who Shook the Globe?](#who-shook-the-globe) | One against many | Slide and hold, or tilt pad | 150–160 s | Medium | 7.8 |
| [Finger on the Knot](#finger-on-the-knot) | Co-op panic | Hold pads | 150 s | Small to medium | 7.7 |

## Too Many Santas

**Hold to breathe in and slip down the chimney. Let go to puff out and jam everyone else.**

- **Play:** All Santas dive into one chimney, shown whole on the TV. A thin Santa falls fast and a puffed one falls slowly. A breath lasts 3 s and refills in 2 s. Overrun it and you cough and puff out. Reaching the hearth delivers one present and sends you back to the roof.
- **Attack:** Puff out beside a thin Santa to pop him upwards, drop yourself down and steal one present. This gives puffing a purpose. In the original pitch, staying thin was always best.
- **Jams:** Puffed Santas side by side wedge when their combined width fills the shaft. The wedge breaks after 4 s. Make this an explicit rule, because simple circle physics will not jam.
- **Escalation:** Each delivery means a mince pie, so leaders grow 6% fatter, up to five times. A fire every 20 s lifts puffed Santas. In the last 20 s Lala sits on a ledge and deliveries count double.
- **Players:** Two puffed Santas jam the shaft at 4–5 players and three at 6–8. Colour the whole suit by player.
- **Reuse:** Collision passes from Dust Bunny Sumo and the hold input from Don't Wake Lala.

## Ring It From Memory

**Each phone holds unlabelled handbells. Ring a carol together, one correct note at a time, before the candle burns out.**

- **Play:** Test your bells for 8 s to learn how they sound. The TV names a carol and plays its first three notes. The song waits for each next note, so there is no beat to hit and delay does little harm.
- **Mistakes:** A clank burns 2 s of candle and steps back two notes. Ignore all rings for 400 ms after a correct note, and forgive a wrong ring if the right bell arrives within 200 ms.
- **Help:** Each player's face stays on the notes they rang, so a failed attempt becomes the sheet music.
- **Escalation:** The last carol hides the faces. Lala moves one bell to another phone.
- **Players:** Popular notes get duplicate bells as the group grows. Everyone gets at least one note in every phrase where the tune allows it.
- **Needs:** A pitched bell sound and a small set of public-domain carols stored as notes.

## Ugly Jumper

**Your phone is your jumper. Everyone can see it except you. The ugliest one wins, so do you trust your family?**

- **Play:** Turn the phone outward. It shows a knitted jumper and a large ugliness number. The room talks for 15 s. Long-press to keep your jumper or double-tap to throw it in the basket. Thrown jumpers are shuffled between the throwers, and a lone thrower swaps with a hidden spare. Three contests make a round.
- **Reason to be honest:** Each player secretly gets a favourite relative and scores +2 if that person wins. Without this, everyone should always lie.
- **Scoring:** The ugliest jumper gets 3 and the second gets 2. The least ugly loses 2.
- **Escalation:** In the last contest Nan announces that she likes tasteful knitwear, so the lowest number wins. There is one last basket.
- **Players:** Use one more jumper than players. At 4 it is a small duel. At 8 it is a storm of conflicting advice.
- **Setup:** Stand or sit in a circle. People side by side on one sofa cannot see each other's chests.
- **Risk:** The phone can auto-lock on the normal local address. Ask for a tap in each phase.

## One More Mince Pie

**Feed Santa for points. If all of you make him too fat for the chimney, the greediest feeder pays.**

- **Play:** Everyone keeps a thumb on the screen. Slide up to feed or down to smile politely, so nobody can see who is feeding. The TV shows only the total. About half the phones hold a private clue about the chimney, such as "Fits fewer than 19". Say what you like about yours.
- **Reveal:** Santa jumps. He either fits or gets stuck, and then every plate is shown.
- **Scoring:** If he fits, each pie you fed is one point. If he sticks, the greediest feeder and whoever served the jamming pie each lose 3. The lightest feeder gains 3, but only with at least two pies and not if they jammed him. This makes sabotage cost something.
- **Escalation:** The fifth house counts double and one clue is false. Its holder is not told.
- **Players:** Capacity is 2.5–5 pies per player. Serve one pie per second at 4–5 players and one per 1.5 s at 6–8.

## O Tannenboom

**Hang ornaments as far out as you dare. Only you know how heavy yours is, and everyone shares one wobbly tree.**

- **Play:** Grab a wrapped ornament. Your phone alone shows its weight, from 1 to 9 kg. Climb and hang it at the near, middle or tip hook for 1, 2 or 4 points. The tree leans with ornaments and with mice, so people can run to the light side as ballast.
- **Photo:** Grandma takes a photo after 35 s. Ornaments still up score. There are three trees.
- **Falls:** The player who tips the tree loses their own ornaments. Everyone else's keep half value. You can only unhook your own. This stops a losing player from ruining the leader for free.
- **Escalation:** Lala climbs the second tree. The third has an 8 kg gold star worth 10 points at the top.
- **Players:** Branch length and stiffness grow with the group. At 4 it is a negotiation. At 8 a stampede to save the tree can knock it over.
- **Build:** Use one damped lean angle and fixed branch slots, not a full physics simulation.

## Snow Face

**Together you each move one part of a snowman's face to act out a Christmas moment while the others race to guess it.**

- **Play:** Sculptors see a secret card, such as "Pretending to love the socks". One controls an eyebrow, another the mouth, another the eyes and carrot. Guessers choose from four illustrated cards and get one wrong tap per scene.
- **Melting:** After 6 s the features slide down the face and must be pushed back up.
- **Scoring:** Guessers score more for speed. Sculptors get the guessers' average. The groups swap after each of six 22 s scenes.
- **Escalation:** In the last two scenes one sculptor secretly has a different card and scores from people who guess it.
- **Players:** 2 against 2 at 4 players and 4 against 4 at 8. Odd groups split 2 and 3, or 3 and 4.
- **Risk:** Code is easy, but the cards need testing with people. Start with 12 clearly different emotions.

## Who Shook the Globe?

**One player tilts and shakes the snow globe. Everyone else lives in it.**

- **Play:** Villagers run, light lanterns and hold on to lamp posts. Grip lasts 3 s. The Shaker drags to tilt the globe and has three big shakes. Then someone else gets the globe, starting with whoever was splatted most.
- **Snow:** Shaken snow settles in drifts on the low side. A drift holds you safely, then buries you. Keep the total amount of snow constant.
- **Balance:** The globe springs level after 2 s of tilt and needs 1 s before the next. Otherwise the Shaker wins by leaning and waiting.
- **Comeback:** A splatted villager returns after 1.5 s with full grip. The next Shaker is always the most-splatted player who still has a turn.
- **Players:** Everyone shakes once, or twice at 4 players. Each shift lasts 20–30 s, depending on the group.

## Finger on the Knot

**Hold the flaps down while someone ties the bow. The paper springs open the moment you let go.**

- **Play:** Each phone has three symbol pads. Hold a called symbol to keep its flap down. Each symbol is on at least two phones, so shout for relief. Two or three players must stop holding and tie the bow together.
- **Scarcity:** One phone can hold at most two flaps, and tying uses a player completely. At 4 players, two tie while the other two hold all four loose flaps. The original pitch had fingers to spare.
- **Tape:** One tap sticks a flap for good. Another passes the roll to the next seat.
- **Help is legal:** Reaching over to put your finger on someone else's phone is the best move in the game.
- **Escalation:** The last parcel contains Lala, who punches flaps open from inside.
- **Players:** 6 flaps at 4 players and 12 at 8. Check that every dealt parcel can be solved.
- **Risk:** Test multitouch on real iPhone and Android phones first.

## Bench

| Game | Score | Idea | Why it waits |
| --- | --- | --- | --- |
| Whack the Log | 7.8 | The Catalan *Caga Tió*. Secretly feed a log, then choose on each beat whether to hit it. Whackers share the sweets or the herring | Overlaps with One More Mince Pie. Best first reserve |
| Hum Bug | 7.5 | Hum your secret carol and find your partner. Some players have no carol and must fake it | Shy guests may refuse to hum. Can share carol data with Ring It From Memory |
| Ugly Jumper Unravel | 7.0 | Stamp on a rival's loose thread and their jumper knits itself onto you | Eight crossing threads are hard to read on a TV |
| Crossed Crackers | 6.2–7.0 | A ring of players, each sharing a cracker with both neighbours | Three designers pitched it. The critics disagree on whether the harder or softer pull should win |

## Build notes

1. Suggested order: Too Many Santas, One More Mince Pie, Ugly Jumper, Ring It From Memory. The set covers action, greed, bluffing and co-op.
2. Phone updates are limited to 320 bytes, including the envelope. Send card numbers and look numbers, and keep the text in the phone module.
3. Refresh held inputs every 100 ms and expire them if the refresh stops.
4. Keep secrets out of `projectForTv` until the reveal, and test for leaks.
5. Test scoring with simple bots before drawing art. Wrong payoffs were the most common flaw in the pitches.
6. No pitch is a strong team-against-team game. That gap is open.
