# Vantage landing page

[![CI](https://github.com/nebula-vantage/website/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/nebula-vantage/website/actions/workflows/ci.yml?query=branch%3Amain)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

The website at <https://vantage-landing.fly.dev>: a standalone, responsive page
for [Vantage](https://github.com/nebula-vantage/vantage). Plain HTML, CSS, and
JavaScript; there is no package install or build step. Fonts are served locally,
with their SIL Open Font Licenses in `assets/fonts/`.

This repository was split out of `site/` in
[nebula-vantage/vantage](https://github.com/nebula-vantage/vantage) with its
history; commit messages link the original pull requests there.

## Preview

From the repository root:

```sh
python3 -m http.server 4173 --bind 127.0.0.1
```

Open <http://localhost:4173>. The page can also be hosted under a subdirectory;
asset paths are relative.

## Connect the signup form

Set `signupUrl` in [`config.js`](config.js) to the public HTTP or HTTPS URL of the
existing signup form. All four early access links use that destination, in the
same tab. This website does not collect or store signup details.

The page links to the [Vantage player survey](https://vantage-player-survey.anofdv3fe.chatgpt.site).
If the URL is removed or invalid, navigation and hero links lead to the early
access section, which says signup is unavailable; the final signup button stays
hidden.

## iPhone privacy and support

[`privacy.html`](privacy.html) describes the app’s local video processing and sharing. [`support.html`](support.html) covers recording, analysis and sharing and links to `vantage@bunch.games`. Both pages ship in the Caddy image. After deploying, check that both paths return HTTP 200 on the public site.

## Publish

The Fly.io app is `vantage-landing`, serving the website at
<https://vantage-landing.fly.dev>. The [deploy workflow](.github/workflows/deploy.yml)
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

- The court replay is an illustration, labeled as such. It does not use match
  recordings or imply that the example is an actual analysis result.
- Play/pause, the timeline, and the player/ball overlay toggles are interactive.
  Replay starts only after a click and pauses when it leaves the viewport or
  the browser tab is hidden.
- FAQs use native HTML disclosures. Navigation, content, and disclosures work
  without JavaScript; signup configuration and replay controls require it.
- Reduced-motion preferences disable smooth scrolling and hover transitions.
- Copy describes current iPhone features; it does not promise unreleased match
  statistics, pricing, or an App Store launch date.

To verify a change, check desktop and mobile layouts, keyboard navigation, the
FAQ disclosures, replay controls, and that every early access link opens the
configured form. CI builds the production container, checks that Caddy serves
the page and every asset byte for byte, and validates the HTML; run the same
validation locally with `npx html-validate index.html`. Browser tests
([`tests/site.spec.mjs`](tests/site.spec.mjs)) load the page in desktop and phone
Chromium and fail on console errors, broken requests, serious accessibility
violations (axe), dead in-page links, signup links that miss the configured form,
a broken replay control or sideways scrolling; run them with `npm ci`,
`npx playwright install chromium` and `npm test`.
