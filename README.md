# Nyxo website

Next.js 16, Bun, Tailwind and next-intl. English is served at / and Finnish at /fi.
Use Node 22 and Bun. Run `bun install --frozen-lockfile`, then `bun dev`. For a
local production check use `bun run build` then `bun run start -H localhost`.

## Public boundary

The blog is rendered from Markdown. The coaching library, author pages and search use published Contentful entries. Set CONTENTFUL_SPACE_ID and CONTENTFUL_ACCESS_TOKEN on the server. Keep tokens, exports and generated pages out of Git. The public course is available to read in English and Finnish. Nyxo Pro adds guided use inside the app.

The consumer planner shows the latest start for an episode that ends by wind-down. It calculates seven evenings locally and offers an optional
.ics file containing seven wind-down reminders. Visitors choose whether to
import it. A download does not establish that the visitor imported anything.
Never include sleep times or calendar information in analytics or contact links.

Contact actions open a draft in the visitor's mail app. Set NEXT_PUBLIC_NYXO_CONTACT
to a monitored public mailbox before building. The fallback is the author address
in package.json. An opened draft is not a lead. Record only received requests.
Fenrir Digital Oy is the selected seller. Verify the terms, privacy notice,
analytics and prices before release.

## Contributing

Update both languages, add a Vitest case for changed calculations and attach small
and large screen screenshots. Run `bun run test`, `bun run lint` and `bun run build`.
Do not commit credentials, private content, customer data or build artifacts.
The site code retains its MIT notice and upstream attribution. The mobile app is
GPL-3.0. No rights to proprietary course material are granted by the website code.
