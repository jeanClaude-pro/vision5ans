# Vision, app

Run `npm ci` with Node 24. GitHub Actions checks lint, unit tests, the PWA build and a Chromium smoke test on pull requests and pushes to `main`. The API repository runs the full Playwright suite against this repository's main branch.

To enable delivery, pause Netlify deploys from `main`, set the GitHub Actions repository variable `ENABLE_PRODUCTION=true` and run **Web CI/CD** on `main`. Set Netlify's production branch to the resulting `production` branch and resume builds. The workflow needs permission to push that branch. Use the GitHub `production` environment for release approvals. Confirm that `/api/v1/health` returns `{"ok":true}` on the deployed site.
