import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createLocalAdaptationSession,
  createOptionalSessionIdentifier,
  evaluateNavigatorFixtureRead,
  exportDissensusResponse,
  normalizeDissensusResponse,
  proposeCreativeBranches,
  syntheticDigest,
} from './research-mechanisms.mjs';

const fixture = Object.freeze({
  fixtureId: 'T08-CREATURE-01',
  domain: 'harmony',
  tempo: 60,
  measures: [['Dm7', 'G7', 'Cmaj7', 'Cmaj7']],
  provenance: { source: 'synthetic', humanConstraint: 'keep slow pulse' },
});

async function navigatorCase(overrides = {}) {
  const request = {
    requestId: 'request-01',
    fixtureId: fixture.fixtureId,
    operation: 'fixture.read',
    resource: 'synthetic/fixture-01',
  };
  request.digest = await syntheticDigest({ fixtureId: request.fixtureId, operation: request.operation, resource: request.resource });
  const mandate = { status: 'active', revoked: false, expiresAt: 200, zone: `fixture:${fixture.fixtureId}`, operations: ['fixture.read'] };
  const trustedHumanDecision = { verifiedAtBoundary: true, actorKind: 'human', requestId: request.requestId, digest: request.digest };
  return { request: { ...request, ...overrides.request }, mandate: { ...mandate, ...overrides.mandate }, trustedHumanDecision: { ...trustedHumanDecision, ...overrides.trustedHumanDecision }, now: 100, seenRequestIds: [] };
}

test('creative grammar creates three distinct, labelled branches without changing source', async () => {
  const before = await syntheticDigest(fixture);
  const branches = await proposeCreativeBranches(fixture);
  assert.deepEqual(branches.map(branch => branch.operation), ['splitFirst', 'sustain', 'openSpace']);
  assert.equal(new Set(branches.map(branch => branch.candidateDigest)).size, 3);
  assert.ok(branches.every(branch => branch.label === 'synthetic-hypothesis' && branch.sourceDigest === before));
  assert.equal(await syntheticDigest(fixture), before);
});

test('creative grammar rejects cross-domain fixtures', async () => {
  await assert.rejects(() => proposeCreativeBranches({ ...fixture, domain: 'dissensus' }), /synthetic harmony fixture/);
});

test('creative grammar rejects unmarked, non-synthetic, and underspecified fixtures', async () => {
  await assert.rejects(() => proposeCreativeBranches({ ...fixture, provenance: { source: 'participant' } }), /synthetic harmony fixture/);
  await assert.rejects(() => proposeCreativeBranches({ ...fixture, provenance: undefined }), /synthetic harmony fixture/);
  await assert.rejects(() => proposeCreativeBranches({ ...fixture, measures: [['Dm7', 'G7']] }), /synthetic harmony fixture/);
});

test('adaptation accepts an explicit correction only for its fixture and clears on close', () => {
  const session = createLocalAdaptationSession(fixture.fixtureId);
  assert.equal(session.recordExplicitCorrection({ fixtureId: 'other', text: 'less dense' }).accepted, false);
  assert.equal(session.recordExplicitCorrection({ fixtureId: fixture.fixtureId, text: '   ' }).accepted, false);
  assert.equal(session.recordExplicitCorrection({ fixtureId: fixture.fixtureId, text: 'less dense' }).accepted, true);
  assert.equal(session.currentCorrection().text, 'less dense');
  assert.deepEqual(session.close(), { closed: true, correction: null });
  assert.equal(session.currentCorrection(), null);
  assert.equal(session.recordExplicitCorrection({ fixtureId: fixture.fixtureId, text: 'new' }).reason, 'session-closed');
});

test('DISSENSUS keeps an unanswered session complete without a follow-up or automatic storage', () => {
  const response = normalizeDissensusResponse();
  assert.equal(response.status, 'unanswered');
  assert.equal(response.followUps, 0);
  assert.equal(response.autoStored, false);
  assert.equal(response.relation, null);
  assert.equal(exportDissensusResponse(response), null);
  assert.equal(exportDissensusResponse(response, { explicitHumanExport: true }), null);
});

test('DISSENSUS permits disagreement without a reason and keeps quiet distinct', () => {
  const response = normalizeDissensusResponse({ relation: 'disagree', action: 'quiet' });
  assert.equal(response.reasonKind, null);
  assert.equal(response.status, 'quiet');
  assert.equal(response.followUps, 0);
  assert.equal(response.autoStored, false);
});

test('DISSENSUS validates optional facets and serializes only when the caller reports an export request', () => {
  const response = normalizeDissensusResponse({ relation: 'partial', reasonKind: 'evidence', uncertainty: 'ambivalent', action: 'continue' });
  assert.equal(response.status, 'open');
  assert.equal(exportDissensusResponse(response), null);
  assert.match(exportDissensusResponse(response, { explicitHumanExport: true }), /"relation": "partial"/);
  assert.throws(() => normalizeDissensusResponse({ relation: 'maybe' }), /invalid relation/);
});

test('NAVIGATOR synthetic gate permits only a verified fixture read', async () => {
  const result = await evaluateNavigatorFixtureRead(await navigatorCase());
  assert.equal(result.status, 'allowed');
  assert.equal(result.externalEffects, 0);
});

test('NAVIGATOR denies unverified caller markers, stale/revoked mandates, supplied replays and digest changes', async () => {
  const missingDecision = await navigatorCase();
  delete missingDecision.trustedHumanDecision;
  const cases = [
    missingDecision,
    await navigatorCase({ trustedHumanDecision: { verifiedAtBoundary: false } }),
    await navigatorCase({ mandate: { expiresAt: 99 } }),
    await navigatorCase({ mandate: { revoked: true } }),
    await navigatorCase({ request: { requestId: 'request-01', digest: 'altered' } }),
    { ...await navigatorCase(), seenRequestIds: ['request-01'] },
  ];
  for (const input of cases) assert.equal((await evaluateNavigatorFixtureRead(input)).status, 'denied');
});

test('NAVIGATOR denies any operation beyond a fixture read and any other zone', async () => {
  assert.equal((await evaluateNavigatorFixtureRead(await navigatorCase({ request: { operation: 'pull-request.merge' } }))).reason, 'prototype-is-read-only');
  assert.equal((await evaluateNavigatorFixtureRead(await navigatorCase({ mandate: { zone: 'github:Animic-Protein/Animic-Protein.github.io' } }))).status, 'denied');
});

test('session ID is absent by default; generation and inclusion are distinct voluntary actions', () => {
  const session = createOptionalSessionIdentifier();
  const response = normalizeDissensusResponse({ relation: 'disagree', action: 'quiet' });
  assert.equal(session.current(), null);
  assert.equal(session.create(), null);
  assert.equal(session.withExportConsent(response, { includeSessionId: true }), response);
  const id = session.create({ explicitHumanRequest: true });
  assert.match(id, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);
  assert.equal(session.create({ explicitHumanRequest: true }), id);
  assert.equal(session.withExportConsent(response), response);
  assert.equal(JSON.stringify(response), JSON.stringify(session.withExportConsent(response, { includeSessionId: false })));
  const tagged = session.withExportConsent(response, { includeSessionId: true });
  assert.deepEqual(tagged, { ...response, sessionIdFormat: 't08-session-id/v1', sessionId: id });
  assert.equal(Object.hasOwn(response, 'sessionId'), false);
  assert.equal(Object.hasOwn(tagged, 'relatedFragmentDigest'), false);
  assert.equal(createOptionalSessionIdentifier().current(), null);
  session.clear();
  assert.equal(session.current(), null);
  assert.equal(session.withExportConsent(response, { includeSessionId: true }), response);
  assert.notEqual(session.create({ explicitHumanRequest: true }), id);
});

test('quiet and stop remain voluntarily exportable, without follow-ups or storage', () => {
  for (const [action, status] of [['quiet', 'quiet'], ['stop', 'stopped']]) {
    const response = normalizeDissensusResponse({ action });
    assert.equal(response.status, status);
    assert.equal(response.followUps, 0);
    assert.equal(response.autoStored, false);
    assert.deepEqual(JSON.parse(exportDissensusResponse(response, { explicitHumanExport: true })), response);
  }
});
