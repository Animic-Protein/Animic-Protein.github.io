# T08 synthetic research mechanisms

This folder is an isolated, non-canonical prototype inspired by the research map in T08. It does not import or alter the deployed Còdex, DISSENSUS, or NAVIGATOR code.

Run the built-in Node tests with:

```sh
node --test t08/research-mechanisms.test.mjs
```

The prototype demonstrates:

- three typed, reversible creative branches on a synthetic Harmonia fixture;
- an explicitly scoped adaptation that disappears at session close;
- optional DISSENSUS response facets, unanswered/quiet outcomes, and explicit-only export;
- a pure NAVIGATOR gate that permits only a synthetic fixture read and makes no network calls.

The NAVIGATOR function is a policy model, not an authentication boundary. Its `trustedHumanDecision` input must come from a separately verified server-side source before any future integration. The current backend is not exercised here. No creative quality claim, persistent learning, real participant data, credential, service, network call, or production effect is involved.
