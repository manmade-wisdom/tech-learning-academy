# Academy regression tests

The repeatable tests cover the page source in Git, not the public production URL.
No credentials are needed. Browser tests serve the repo on a temporary local address,
block external requests (including analytics) and use disposable browser contexts.

- Fast checks: `node --test tests/regression.test.cjs`
- Browser checks: install Playwright (`npm install --no-save --package-lock=false playwright@1.62.1`), run `npx --no-install playwright install chromium`, then `node --test tests/browser.test.cjs`.

The GitHub Actions workflow runs both when a pull request targets main, on pushes to
main or the current review branch, or on manual dispatch. A failing test reports a
failed check. A protected main branch with both named checks required, and a deployment
configuration that waits for passing CI, must be enabled separately if release enforcement
is desired. These settings are not changed by the workflow itself.

Browser coverage includes catalogue filters and counts, React progression, all 14
detailed course pages, mobile navigation, FDE labs and interview, and cybersecurity.
Tests verify supported behavior, not the correctness of every lesson or all possible
browser states; add regression scenarios for new features before merging them.
