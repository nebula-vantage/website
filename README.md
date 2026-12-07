# Vantage landing page

[![CI](https://github.com/nebula-vantage/website/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/nebula-vantage/website/actions/workflows/ci.yml?query=branch%3Amain)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

The website at <https://vantage-landing.fly.dev>: the landing page for
[Vantage: Sports Tracking](https://apps.apple.com/app/vantage-sports-tracking/id6837430982),
the iPhone app on the App Store, built from
[nebula-vantage/vantage](https://github.com/nebula-vantage/vantage). Plain HTML,
CSS, and JavaScript; there is no package install or build step. Fonts are served
locally, with their SIL Open Font Licenses in `assets/fonts/`.

This repository was split out of `site/` in
[nebula-vantage/vantage](https://github.com/nebula-vantage/vantage) with its
history; commit messages link the original pull requests there.

## Preview

From the repository root:

```sh
python3 -m http.server 4173 --bind 127.0.0.1
# or, without Python:
npx http-server -p 4173 -a 127.0.0.1 -c-1 .
```

Open <http://localhost:4173>. The page can also be hosted under a subdirectory;
asset paths are relative.

## App Store and survey links

Every call to action opens the App Store listing,
<https://apps.apple.com/app/vantage-sports-tracking/id6837430982>, which
redirects to the visitor’s storefront: the header’s Get the app button, the
badges in the hero and the closing section, and the footer. They are plain links
in [`index.html`](index.html) marked `data-app-store-link`, so they work without
JavaScript. The `apple-itunes-app` meta tag shows Safari’s Smart App Banner on
iPhone.

The badges use Apple’s official black “Download on the App Store” artwork
(`assets/app-store-badge.svg`, from the
[App Store marketing guidelines](https://developer.apple.com/app-store/marketing/guidelines/)),
unmodified, at least 40 px tall, with no hover effect.

`surveyUrl` in [`config.js`](config.js) is the optional
[player survey](https://vantage-player-survey.anofdv3fe.chatgpt.site), shown as a
quiet link under the closing App Store badge. Leave it empty to hide the link;
an invalid URL also hides it and logs a warning. This website does not collect
or store survey answers.

## Screenshots

The phone screens in `assets/screens/` are the App Store listing’s own
screenshots, resized to 800 px wide WebP (about 40–70 KB each). The sample game
in them uses synthetic footage, as the app labels it. To show newer screens,
replace the files with the same names and a similar aspect ratio (about
0.46, width to height): `games`, `sample-game`, `court-stats`,
`landing-spots` and `court-position`. Then update each image’s `alt` text in
`index.html` and the link preview, `assets/social-card.jpg` (1200 × 630). The
phone frame is drawn in CSS, and no captions or marketing copy are baked into the
images. CI checks that Caddy serves each file byte for byte: list any new asset in
the container job of [`ci.yml`](.github/workflows/ci.yml).

## iPhone privacy and support

[`privacy.html`](privacy.html) describes the app’s local video processing and sharing. [`support.html`](support.html) covers recording, analysis and sharing and links to `vantage@bunch.games`. Both pages ship in the Caddy image. After deploying, check that both paths return HTTP 200 on the public site.

## Publish

The Fly.io app is `vantage-landing`, serving the website at
<https://vantage-landing.fly.dev>. The [CI workflow](.github/workflows/ci.yml)’s deploy job
publishes `main` once a maintainer sets the repository variable `DEPLOY_ENABLED`
to `true` and the secret `FLY_API_TOKEN` to a deploy token for the app
(`fly tokens create deploy -a vantage-landing`); it can also be run by hand from
the Actions tab. To deploy from a computer instead, run this from the repository
root with `fly` installed and signed in to the account that owns the app:

```sh
fly deploy --remote-only --ha=false
```

The remote builder uses [`Dockerfile`](Dockerfile) and [`Caddyfile`](Caddyfile) to
serve only the public website files on port 8080. No local Docker installation,
environment variables, database, or persistent volume is needed.
[`fly.toml`](fly.toml) enables HTTPS, checks the homepage, and uses one shared CPU
with 256 MB of memory in Toronto (`yyz`). The machine stops when idle and starts
on the next request; `--ha=false` avoids creating a spare machine.

To inspect the deployment:

```sh
fly status
fly checks list
```

The public files can also be deployed to another static website host with no
build step. Keep the server configuration and documentation out of its public
directory. Deployment is separate from the iPhone app and analysis pipeline.

## Page behavior

- Copy describes the iPhone app as shipped on the App Store and matches the
  [privacy policy](privacy.html): videos are analysed on the iPhone and never
  uploaded for processing, no account is needed, and there are no ads or
  tracking. The page does not claim that nothing ever leaves the phone, since
  some builds offer optional anonymous usage reporting. Stats are described as
  estimates, not official scores, line calls or paddle-hit counts.
- The open-source desktop app (3D replay and AI coaching) appears only in one
  FAQ answer, labelled as separate from the iPhone app, with a link to GitHub.
- Light and dark themes follow the system setting (`prefers-color-scheme`),
  with matching `theme-color` values. Colors match the iPhone app’s tokens.
  The privacy and support pages follow the system theme too.
- FAQs use native HTML disclosures. Everything works without JavaScript except
  the survey link and the copyright year.
- Reduced-motion preferences disable smooth scrolling and transitions. Nothing
  on the page animates on its own.

To verify a change, check desktop and phone layouts in light and dark, keyboard
navigation, the FAQ disclosures, and that every App Store link opens the
listing. CI builds the production container, checks that Caddy serves
the page and every asset byte for byte, and validates the HTML; run the same
validation locally with `npx html-validate index.html`. Browser tests
([`tests/site.spec.mjs`](tests/site.spec.mjs)) load the page in desktop and phone
Chromium and fail on console errors, broken requests, serious accessibility
violations (axe, in light and dark, on all three pages), App Store links that
miss the listing, a first screen without the headline and App Store badge,
images that fail to load or screenshots without alt text, a survey link that
misses `surveyUrl`, dead in-page links or sideways scrolling; run them with
`npm ci`, `npx playwright install chromium` and `npm test`. Outside CI, the tests
reuse a server already listening on port 4173 instead of starting Python.
