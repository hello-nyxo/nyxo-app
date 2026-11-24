# What sleep app users love and hate

App Store reviews read on 2026-11-05: Sleep Cycle, AutoSleep, Pillow, Oura. About 1,570 unique reviews (US most helpful + most recent, NL most recent). Star averages are high (Sleep Cycle 31.7k ratings, AutoSleep 61.9k, Pillow 95.8k, Oura 321k, all ~90% 4–5★), but the written reviews skew negative, so counts below show what drives people to write, not overall satisfaction.

## What disappoints people

| Theme | SC | AS | Pi | Ou | What they say |
| --- | --- | --- | --- | --- | --- |
| Wrong sleep detection | ~55 | ~42 | ~75 | ~50 | Lying still, reading or TV logged as sleep; night wakings and naps missed; deep sleep 2h in one app, 30m in another |
| Can't correct the record | ~24 | ~17 | yes | yes | Sliders only shorten; naps and awake periods can't be added; no undo; edits don't reach Apple Health |
| Paywalls and billing traps | ~85 | ~9 | ~110 | ~35 | Forced trial on first launch, free features moved to premium, lifetime purchases not honored, Health sync paywalled |
| Bugs and lost history | ~30 | ~35 | ~58 | ~45 | Empty nights, wiped history, broken after iOS updates, updates rewrote old data |
| Scores without meaning | yes | yes | yes | yes | "Readiness is 82… what does that mean?"; charts contradict their text; shows what happened, not what to do |
| Cluttered or changing UI | ~12 | ~35 | – | ~27 | Steep learning curve, no color key, redesigns hid data behind more taps |
| Unreliable smart alarm | ~40 | ~12 | ~18 | – | Didn't ring, rang early, missed work and a flight |
| Generic AI coach | yes | – | yes | ~6 | "Think about a good pillow"; one told a man he was on his period |
| Feeling judged | yes | yes | yes | ~7 | Scolding bedtime nudges, "poor sleep" after naps, scores increasing sleep anxiety |
| Naps, shift work, chronotype ignored | ~12 | ~8 | ~5 | yes | Day rollover fixed, bedtime penalized even when it fits a night owl |
| Privacy doubts | ~8 | praised | some | – | Forced accounts, recordings stored, "hope it is true" |

## What people love

| Theme | SC | AS | Pi | Ou | What they say |
| --- | --- | --- | --- | --- | --- |
| Insight that changes habits | ~25 | ~90 | ~55 | ~60 | The #1 reason to love any of them: seeing what alcohol, caffeine, late meals, exercise or TV do to sleep |
| Health and early warning | some | ~30 | ~20 | ~20 | Shown to doctors; low SpO2 led to apnea diagnoses; illness spotted early from temperature and HRV |
| Automatic, zero effort | – | ~40 | ~30 | – | "Just works in the background"; naps picked up |
| Long-term history | ~50 | – | – | – | Years of nights and trends; asks for monthly, yearly and all-time views |
| Fair price | – | ~45 | – | – | One-time purchase, no subscription |
| Gentle smart wake-up | ~70 | – | ~15 | – | Woken in light sleep, no grogginess |

## What this means for Nyxo

Nyxo already avoids the biggest complaints by design: it doesn't detect sleep itself (Apple Health and Health Connect do), has no composite score, no account, no ads, and its whole point is the top praise theme, connecting habits to sleep. The gaps are trust (correcting and explaining data) and how much effort that connection takes.

### Phase 1: trust and zero-effort insight

1. **Correct the night.** Edit bedtime and wake time in both directions, mark a stretch awake, split or merge sessions. Keep edits on the night itself, never silently rewrite. Show which source each night came from (Watch, Oura, phone). Naps become their own entries and never count against the night.
2. **Explain every number in place.** Tap any metric (time asleep, HRV, resting heart rate, consistency, social jet lag) for one plain sentence, your own normal range, and the lesson that covers it. No readiness-style composite score, ever.
3. **Habits that track themselves.** Read caffeine, alcohol, time in daylight, workouts and mindful minutes from Apple Health and Health Connect, and compare nights with vs. without them automatically, next to the manual habits. Add one-tap tags for what Health doesn't know (late meal, screens in bed, stress). This turns the most-loved feature into zero effort.

### Phase 2: depth people pay other apps for

4. **Long history.** 30 days / 90 days / 1 year ranges in Trends, monthly averages.
5. **Report for a doctor.** A shareable PDF of the last 30 or 90 nights: duration, schedule, heart rate, HRV, breathing.
6. **Overnight vitals with baselines.** Respiratory rate, SpO2, wrist temperature and Apple's breathing disturbances, shown as change from your own normal, gently flagged when far off. Never a diagnosis.
7. **Chronotype and shift work.** Use the chronotype questionnaire already in Contentful to set a personal bedtime window, so a night owl isn't treated as late. Let the day roll over at any hour.

### Rules to write into DESIGN.md

- Never judge. Trends, not verdicts; no "poor sleep"; no red for a single bad night; naps are never failures.
- Show what to do, not just what happened: every insight links to a habit or lesson.
- Don't hide data in redesigns; one tap to any number.
- Own data is never paywalled: history, Health read and write, and export stay free if Nyxo ever charges. No forced trial.
- Say plainly what stays on the phone.

### Not doing, on purpose

- Own sleep detection or audio recording: the source of most accuracy complaints; Health already has better data.
- Smart alarm: high stakes when it fails (missed work and flights), and it isn't what Nyxo is for.
- A chat-style AI coach: reviewers find them generic and sometimes wrong; Nyxo's coaching is vetted content tied to your own data.
