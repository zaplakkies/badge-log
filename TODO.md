# To do

## 1. Get approval from SCOUTS South Africa

- [ ] Find the right contact at SSA (national office, or the Programme / Youth Programme team).
- [ ] Send them the live app, the source code and [PRIVACY.md](PRIVACY.md). Points to make:
  - It's free and open source, built by 310 Scouts.
  - Badge content is fetched live from the SSA Scout Wiki and is not copied into the app.
  - Nothing leaves the scout's device: no accounts, no server, no tracking (POPIA).
  - Scouts tick things off themselves; leaders still do the official sign-off.
- [ ] **Urgent: ask the wiki's administrators to let the app through Cloudflare.** Since
  Dec 2026 the wiki sits behind a Cloudflare security check that blocks the app's API calls
  (they come back 403 "Just a moment…" with `cf-mitigated: challenge`, so the browser
  reports a CORS error and nothing loads). Apps can't pass a check made for people. Ask
  for a Cloudflare rule that skips the challenge for `/w/api.php` (and `/w/images/`, for
  badge pictures), at least for requests with `Origin: https://zaplakkies.github.io`.
- [ ] Ask whether the saved copy of badge pages in `snapshot/` (fallback while the wiki
  blocks the app) may stay in the public repository, or should come out once the
  whitelist rule is in place.
- [ ] Scouts Digital: discuss OAuth sign-in and APIs (John Roux, National Chair: IT) so
  the app can read a scout's official advancement and send ticks to Scouts Digital,
  keeping it as the source of truth while the app still works offline.
- [ ] Ask them to confirm:
  - permission to use the Scout Wiki this way
  - the age rules used for the age countdown (`js/sections.js`: `ageFrom`, `ageOut`, `LEVEL_AGES`)
  - whether they'd like to own or co-own the app, and the Google Play listing (see below)
  - whether the app may use SSA's name, logo or branding, and how
- [ ] Once approved: add any agreed branding and wording to the app, README and LICENSE note.

## 2. Publish on Google Play (after SSA approval)

Why: on child tablets (Family Link) Chrome can hide "Install app", and Google Kids
Space only shows apps installed from Google Play. A Play version fixes both.
For now, Samsung Internet's "Add page to → Home screen" works on Family Link tablets
(tested on two tablets, Dec 2026).

- [ ] Decide whose Google Play developer account publishes it:
  - **SSA's organisation account (preferred):** no 12-tester rule, but needs a D-U-N-S number.
  - **Our existing personal account:** already set up, but has another app on it. Moving
    the app to SSA later means an app transfer.
- [ ] Wrap the web app as a Trusted Web Activity (PWABuilder or Bubblewrap). Same code;
  updates still go out by pushing to GitHub Pages.
- [ ] Prove the app owns the website: publish `/.well-known/assetlinks.json` at the root of
  `zaplakkies.github.io` (needs a `zaplakkies.github.io` repository) or move to a custom domain.
- [ ] Store listing: name, description, screenshots, icon. No SSA branding unless approved.
- [ ] Policy forms: target age groups (Families policy), Data safety (no data collected,
  no ads), content rating, privacy policy link (PRIVACY.md).
- [ ] If on a personal account: closed test with at least 12 testers for 14 days
  (troop parents) before applying for production.
- [ ] After release: update the in-app install help (`js/views/install.js`) and README to
  point Android users and Kids Space parents to the Play Store.
