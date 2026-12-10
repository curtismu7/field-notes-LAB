# Offline UI pin in CI spec

**Status:** draft  **Owner:** curtismu7

## Goal
Make the Field Notes CI workflow use the existing offline UI pin, without an ignored raw-content setting that the repository's host scanner must reject.

## Acceptance criteria
1. The CI regression reads `.github/workflows/ci.yml` and fails while `STANDALONE_UI_CANONICAL_URL` is assigned.
2. It passes when the workflow runs exactly `bash scripts/check-ui-standard.sh` without that assignment.
3. With no canonical file present, the checker verifies `web/src/standalone-ui.css` against `scripts/standalone-ui.sha256`.
4. Full tests, the production build, doctor, UI pin check and repository host/attribution scans pass.

## Unhappy paths
- Missing or edited vendored stylesheet: the existing checker fails against its pin.
- A raw-content hostname reintroduced in workflow text: the new assertion and the unchanged host scanner fail.
- Changed workflow head after review: repeat the full gates and independent review.

## Out of scope
Changing checker behavior or permitted hosts, re-vendoring shared CSS, modifying the top menu, Real mode, or merging a PR.

## Protected / must not break
The existing scanner, offline pin bytes, tests, health endpoints, and all Real wiring.

## Verification plan
Run the new focused regression before and after removing the setting; then run the complete isolated Mock gate, save the exact diff, obtain independent review, publish a draft PR, and mark it ready only with green CI on the unchanged reviewed head.
