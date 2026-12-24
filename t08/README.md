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

## Optional session identifier

Off by default. A deliberate button press can create an opaque UUIDv4 using
`crypto.randomUUID()`, held solely in the current T08 page's memory. A separate,
unchecked checkbox for each download controls inclusion. Each download consumes
that inclusion choice; editing/reviewing a response or changing a branch resets
its previous choice. With no consent, the original v1 JSON shape is unchanged.
With consent, an additive versioned extension at the export's top level
(`sessionIdFormat: "t08-session-id/v1"`, `sessionId`) accompanies the same v1
payload. Creature's manual importer reads only the fragments, not this metadata.

The ID permits correlation of voluntarily tagged downloads, not proof of
identity, authorship, authentication, causality or a response to a particular
fragment. No fragment link is implemented. No ID is assigned to historical
exports. Deleting the ID, dissolving DISSENSUS, closing adaptation or leaving
the page clears the ID and consent controls; page reload and back-forward cache
do not restore it. Existing downloads are unaffected. There are no storage,
network, fingerprinting, telemetry or follow-up calls in this feature.
Unanswered DISSENSUS responses cannot be exported; an explicitly selected
quiet or stop response may be voluntarily exported. Refusal and silence leave
no automatic record. The NAVIGATOR synthetic gate is unchanged.
