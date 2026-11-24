# Legacy staging area

Code parked here is **excluded from TypeScript, ESLint, Metro (nothing imports
it), and Jest**. It is not dead — it is waiting for its build phase in the
relaunch plan:

| What | Ported in |
| --- | --- |
| `screens/coaching`, `components/CoachingSpecific`, `components/Lesson*`, `components/RichText.tsx`, `components/week`, `components/CoachingMonthCard`, `components/skeleton`, `hooks/coaching`, `helpers/coaching`, `helpers/reading-time.ts`, `graphql/`, `typings/contentful*` | Coaching phase (bundled Contentful export) |
| `screens/onboarding`, `components/OnboardingCard.tsx`, `components/TopInfo.tsx` | Onboarding + paywall phase |
| `helpers/sleep/*-helper.ts` (Fitbit, Oura, Polar, Withings, Garmin, Google Fit) + tests | Post-launch wearable OAuth phase (Google Fit is dead upstream — Health Connect replaces it) |

When porting a file out, fix its imports against the live tree and delete it
from here. Delete this whole directory once the table is empty.
