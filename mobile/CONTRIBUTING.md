# Contributing to Nyxo

1. Start from the agreed app branch and follow [the setup guide](README.md). Use the existing simulator and the synthetic sample. You do not need CMS, store or Apple signing credentials to contribute app logic.
2. Keep changes focused. Update both English and Finnish strings. Use the same access rule in navigation, destination screens and any scheduled effects. Test a direct link as well as a tap.
3. Add a regression test for new logic. Run the four local checks in the README. Check both locales and attach screenshots for UI changes using only synthetic data. Report what you tested on a device separately.
4. Review the staged diff and file list. Never add private lessons, CMS exports, customer data, HealthKit records, keys, environment files, generated projects or application bundles. The public file check catches known paths only. If something private reaches Git, report it privately to a maintainer. Avoid reproducing it in an issue, branch or screenshot.
5. Contribute only code and assets that you have permission to publish under the project's terms. General wellness suggestions must avoid diagnosis or promises of clinical benefit.
