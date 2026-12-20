# T08 synthetic research mechanisms

This folder is an isolated, non-canonical prototype inspired by the research map in T08. It does not import or alter the deployed Còdex, DISSENSUS, or NAVIGATOR code.

Run the built-in Node tests with:

```sh
node --test t08/research-mechanisms.test.mjs
```

The prototype demonstrates:

- three typed, reversible creative branches on a synthetic Harmonia fixture;
- an explicitly scoped adaptation that disappears at session close;
- optional DISSENSUS response facets, unanswered/quiet outcomes, and export serialization only when the caller reports an export request;
- a pure NAVIGATOR gate that permits only a synthetic fixture read and makes no network calls.

Creative branching accepts only the named T08 fixture with `provenance.source: "synthetic"` and at least three non-empty entries in its first measure. This is a narrow fixture guard, not a general schema or data-safety validator.

The DISSENSUS export flag models a caller-reported request; this function cannot establish that a human actually selected an export control. Any interface must connect it only to an explicit human action.

The NAVIGATOR function is a policy model, not an authentication boundary. Its `trustedHumanDecision` input is caller-supplied fixture evidence and its marker fields can be forged. `seenRequestIds` is also caller-supplied; the function does not consume persistent replay state. The values must come from separately verified and stateful server-side mechanisms before any future integration. The current backend is not exercised here. No creative quality claim, persistent learning, real participant data, credential, service, network call, or production effect is involved.

## Instrument interface

Open `/t08/` from Còdex Creature or DISSENSUS to try the local fixture branches, session-only correction, optional DISSENSUS facets, and read-only NAVIGATOR policy model. Branch selection and response export require explicit button actions. The selected Creature branch exports the existing `codex-creature-fragments` JSON format for manual import in Creature. Nothing is written to browser storage; exports are local downloads. NAVIGATOR does not call the authenticated backend.

The interface is included in the service-worker precache. Chromium and WebKit cover the mobile interaction path in `interface.browser.test.mjs`.
