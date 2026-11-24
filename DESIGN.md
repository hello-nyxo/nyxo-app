# Nyxo design

Night-first, photography-led, one accent. The original app's best ideas (sleep clock, photo covers, lesson anatomy) in today's iOS idiom.

## What we have to work with

**Contentful** (space used by nyxo.app)

| Content | Count | Use in the app |
| --- | --- | --- |
| Weeks | 5 | Full-bleed cover photo, name, intro line, lesson count |
| Lessons | 38 | Cover photo (all 38), body (89–1228 words, median 362 ≈ 2 min), keywords, author card, references (33) |
| Embedded diagrams | 10 | Sleep stages, sleep pressure vs. internal clock, HRV, heart rate: render inline |
| Habits | 30 | Linked from 25 lessons; period MORNING 6 / AFTERNOON 7 / EVENING 17 |
| Quizzes | 41 | One per lesson; 126 questions (124 multiple choice), scored results |
| Authors | 8 | Avatar, name, credentials (Pietari Nurmi wrote 33 lessons) |
| Lesson `weights` | 30 | Scores for `duration`, `efficiency`, `consistency`, `jetlag`: match lessons to the user's sleep |
| Images | 66 | 57 JPEG, 8 PNG, 1 SVG; 91 MB at source, resized through the Contentful Images API |

Photo caveats: stock photography of uneven tone. Duplicates: candle (Internal Clock, Mind Control), sunset (Time to Wake Up, Earlier Sleep–Wake Cycle), bedroom (Sleep Quality, Pre-sleep Routines), "hello" (week and lesson), crumpled sheets (Do You Sleep Enough, Difficulty Falling Asleep). Off-tone: credit card, burger, cigarettes, basketball. 11 unused assets (galaxy, key and light, wine, alarm clock, …) can replace duplicates in Contentful.

**nyxo.app brand** (`nyxo-website/app/globals.css`)

- Brand blue `#4A5AEF`, deep night `#1a0a4a` / `#0f0a2a`, mint `#4aefd5`
- Sleep: in bed `#7552ef`, asleep `#4a5aef`, bedtime `#4aefd5`, wake-up `#DD956E`
- Time of day: morning `#F5A623`, noon `#4A9AEF`, dusk `#7C5CFC`
- Type: Plus Jakarta Sans (UI), Source Serif 4 (reading)

**Original app** (`legacy/nyxo-1`)

- Signature: circular sleep clock with in-bed and asleep arcs, a mint fall-asleep window with curved text, big center duration
- Week cards: cover photo with dark scrim and intro text; lesson rows: title, author, read time, 60 pt thumbnail
- Lesson: parallax hero, title fades into a blurred header, keyword chips, rich text, habit carousel, references, author card
- Habit periods: sunrise / sun / sunset icons with a period color

Leave behind: Montserrat, grey `#F1F1F1` with 5 px radii, uppercase buttons, Streamline icons and onboarding art (licences unverified), the points gauge, subscription banner.

## Direction

**Color.** One look: night (`userInterfaceStyle: dark`). Night `#0B0820` ground, surfaces one step lighter, brand blue as the single accent, mint only for bedtime, warm `#DD956E` only for wake-up. Tokens live in `src/global.css` (classes) and `src/ui/theme.ts` (props).

**Type.** Plus Jakarta Sans for titles, numbers and controls (`font-ui`, `font-ui-strong`, `font-title`, `font-display`); Source Serif 4 for lesson text at 18/29 (`font-read*`). Fonts are embedded at build time from `assets/fonts`, named by PostScript name so one family name works on both platforms. Never use `font-bold`-style weight classes: each weight is its own family.

**Imagery.** Every photo gets the same treatment (dark bottom scrim, slight indigo tint) so mixed stock reads as one set. Images are resized at sync time and bundled, so the app works offline.

## Screens

Every tab's header has your avatar, ringed by progress to the next sleep level. It opens Profile.

Launch: the native splash (night, icon, wordmark, byline; `assets/bootsplash/splash.json`, rendered by `npm run splash`, applied by `plugins/with-bootsplash.ts`) holds until Health has answered, so Today's first frame is the real one.

**Today** (tab): what to do now.
0. Jet lag, only after a flight (the device is 2+ hours from the zone you've been sleeping in): the shift, day N of the days the body clock needs (about an hour a day east, an hour and a half west) as a segmented bar, then tonight's bedtime and wake-up and today's light and no-light windows in local time. Opens the internal clock lesson. Model in `src/health/jetlag.ts`.
1. Last night: duration, bedtime to wake-up, a small sleep clock, the night as a hypnogram strip, and heart rate, HRV and steps as icon + number, with the points it earned. Opens the night. Vitals far from your normal show under it (nothing when all is usual); today's naps sit under it as one row each.
2. Habits: today's checklist with the overall streak; before any habit, three suggestions with Start. Below it, one-tap tags for what Health can't see (late meal, screens in bed, stressful day).
3. For you: one lesson picked by `weights` against the weakest metric (`src/coaching/recommend.ts`).

Before access: the Falling Asleep moon cover with one Connect button.

**Trends** (tab): how it's going and why.
0. Range: 30 days (each night), 90 days (weekly averages), a year (monthly), as a native segmented control.
1. Average sleep over the range and its change from the range before, as bars (5–9 h scale, widened to fit the data; 8 h line).
2. Schedule: bedtime (mint) to wake-up (warm) for 14 nights, with your bedtime window (from your chronotype) as a mint band and its row below.
3. Heart: nightly heart rate and HRV lines.
4. Activity: sleep after active days (at or above median steps) vs. less active days.
5. What changes your sleep: habits, tags and Health signals (late caffeine, alcohol, workouts, mindful minutes, daylight), one row each, sorted by effect.
6. Coaching focus: the four program metrics with a status dot.

**Night**: full sleep clock, heart / HRV / resting / steps, the source (and "Nap", "Edited"), the hypnogram (stages on four levels joined where you moved between them, totals beside each), vitals against your normal, heart-rate curve. Edit in the header.

**Sleep clock**: the night on a 12- or 24-hour face (Profile → Your clock; Automatic follows the phone), the stage-coloured arc sweeping round from bedtime when it appears.

**Profile** (sheet): photo and name (on device, `src/profile.ts`); sleep level as phases of the moon with points to the next, the 7-hour streak, badges (`src/coaching/game.ts`: points only ever earned, never lost); how points are earned; data sources (each app or device that wrote sleep, nights used, stages or not, which wins, Open Health); your clock (12/24 hours, chronotype, bedtime window, when a new day starts); the doctor's report (PDF of 30 or 90 days, `src/health/report.ts`); privacy.

**Explain** (sheet): every number opens it. The value that was tapped (one night or an average), your normal as 30 dots with the middle half shaded, one sentence, the lesson. Vitals (breathing rate, blood oxygen, wrist temperature as change from your usual night, breathing disturbances) and the bedtime window explain the same way.

**Edit** (sheet): bedtime and wake-up in both directions, awake stretches, nap or night, join with the next session, split, back to recorded. Corrections live on device (`src/health/corrections.ts`) and never change Health.

**Coaching** (tab): progress and the program.
1. Progress: ring for lessons read, streak, lessons, quizzes passed.
2. Up next (after the first lesson).
3. Habits: one card each with a 4-week waffle, streak and sleep difference.
4. Badges: one per week, a ring filling with lessons read, the week photo lit and sealed when done.
5. Program: week cover cards.

**Habit**: photo hero, mark done today, streak now / best / total, 12-week waffle (weeks as columns), sleep with vs. without, the habit text, its lesson.

**Lesson**: parallax cover → serif body with diagrams → habit (start it, or its 2-week waffle) → quiz → author → references → next lesson.

**Quiz**: one question per screen, haptic on answer, scored result from Contentful.

## Inspecting charts

Every chart scrubs (`src/ui/scrub.tsx`): drag sideways to pick a night or a moment, with a selection haptic per step; let go to return to the summary. The chart's headline number becomes the picked value and a date or time appears beside it. Vertical drags still scroll the page. Tapping a night in the sleep or schedule chart opens it. The heart rate and HRV tiles share one cursor so the same night reads across both. The night screen turns off iOS's full-screen back swipe so scrubbing doesn't navigate back; the edge swipe still works.

## Correlations

`src/health/insights.ts` compares averages of nights after days with something (a habit done, more steps) against nights after days without it. A night belongs to the evening it started (`bedDay`). Comparisons need 3+ nights on each side; differences under 10 minutes show in gray. Habits come from coaching, tags from Today, signals from Health (`SIGNALS` in `insights.ts`). Naps are kept out of every comparison. These are associations shown plainly, never causal claims in copy.

## Rules

- No taglines or helper text. Content (lesson titles, week intros, author credentials) is not copy.
- One accent per screen. Photos carry the color.
- Native controls and navigation (`@expo/ui`, Expo Router stacks, NativeTabs); custom drawing only for charts, rings, waffles and the clock.
- Numbers carry the meaning: an icon and a unit instead of a label. Any number can be tapped to explain it.
- Times follow the 12/24-hour setting (`time()` in `night.ts`, set from `src/settings.ts`; Automatic matches the native pickers). Changing it remounts the tabs, because the React Compiler memoizes formatted times.
- Gamification rewards, never punishes: no lost points, no broken-streak alarms, no red.
- A night's times and days read in the zone it was slept in (`Night.offset`, from HealthKit's `HKTimeZone` or Health Connect's zone offset), so travel never looks like a 3 AM bedtime. Plans for today read in the device's zone.
