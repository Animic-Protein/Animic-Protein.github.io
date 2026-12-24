const digest = async value => {
  const bytes = new TextEncoder().encode(JSON.stringify(canonical(value)));
  const hash = await globalThis.crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, '0')).join('');
};
const canonical = value => {
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.keys(value).sort().map(key => [key, canonical(value[key])]));
  }
  return value;
};
const copy = value => structuredClone(value);

const CREATIVE_OPERATIONS = Object.freeze([
  Object.freeze({ id: 'splitFirst', hypothesis: 'More articulation may create movement while keeping the slow pulse.' }),
  Object.freeze({ id: 'sustain', hypothesis: 'A sustained ending may increase continuity without changing the pulse.' }),
  Object.freeze({ id: 'openSpace', hypothesis: 'One rest may make room before the return.' }),
]);

/** Produce three labelled hypotheses on independent synthetic copies. */
export async function proposeCreativeBranches(fixture) {
  if (!fixture || fixture.fixtureId !== 'T08-CREATURE-01' || fixture.domain !== 'harmony' ||
      fixture.provenance?.source !== 'synthetic' || !Array.isArray(fixture.measures) ||
      !Array.isArray(fixture.measures[0]) || fixture.measures[0].length < 3 ||
      fixture.measures[0].some(value => typeof value !== 'string' || !value.trim())) {
    throw new TypeError('expected a synthetic harmony fixture');
  }
  const sourceDigest = await digest(fixture);
  const candidates = [];
  for (const operation of CREATIVE_OPERATIONS) {
    const candidate = copy(fixture);
    switch (operation.id) {
      case 'splitFirst': candidate.measures[0].splice(1, 0, 'G7-half'); break;
      case 'sustain': candidate.measures[0][candidate.measures[0].length - 1] = 'Cmaj7-sustain'; break;
      case 'openSpace': candidate.measures[0][2] = 'REST'; break;
      default: throw new Error('unreachable operation');
    }
    candidates.push({
      operation: operation.id,
      hypothesis: operation.hypothesis,
      label: 'synthetic-hypothesis',
      sourceDigest,
      candidateDigest: await digest(candidate),
      candidate,
    });
  }
  return candidates;
}

/** Session-only adjustment. No disk, browser store, or cross-fixture transfer. */
export function createLocalAdaptationSession(fixtureId) {
  if (typeof fixtureId !== 'string' || !fixtureId) throw new TypeError('fixtureId is required');
  let closed = false;
  let correction = null;
  return Object.freeze({
    recordExplicitCorrection(input) {
      if (closed) return { accepted: false, reason: 'session-closed' };
      if (input?.fixtureId !== fixtureId) return { accepted: false, reason: 'fixture-mismatch' };
      if (typeof input?.text !== 'string' || !input.text.trim()) return { accepted: false, reason: 'empty-correction' };
      correction = { fixtureId, text: input.text.trim(), source: 'explicit-human-correction' };
      return { accepted: true, correction: copy(correction) };
    },
    currentCorrection() {
      return closed ? null : correction && copy(correction);
    },
    close() {
      closed = true;
      correction = null;
      return { closed: true, correction: null };
    },
  });
}

const RELATIONS = new Set(['agree', 'disagree', 'partial', 'unsure']);
const REASONS = new Set(['evidence', 'value', 'experience', 'other', 'none']);
const UNCERTAINTIES = new Set(['clear', 'ambivalent', 'unknown', 'private']);
const ACTIONS = new Set(['continue', 'transform', 'quiet', 'stop']);
const optionalChoice = (value, allowed, field) => {
  if (value == null || value === '') return null;
  if (!allowed.has(value)) throw new TypeError(`invalid ${field}`);
  return value;
};

/** Optional response facets; an unanswered session stays unanswered. */
export function normalizeDissensusResponse(input = {}) {
  const relation = optionalChoice(input.relation, RELATIONS, 'relation');
  const reasonKind = optionalChoice(input.reasonKind, REASONS, 'reasonKind');
  const uncertainty = optionalChoice(input.uncertainty, UNCERTAINTIES, 'uncertainty');
  const action = optionalChoice(input.action, ACTIONS, 'action');
  const unanswered = relation === null && reasonKind === null && uncertainty === null && action === null;
  return Object.freeze({
    format: 't08-dissensus-response/v1',
    relation,
    reasonKind,
    uncertainty,
    action,
    status: unanswered ? 'unanswered' : action === 'stop' ? 'stopped' : action === 'quiet' ? 'quiet' : 'open',
    followUps: 0,
    autoStored: false,
  });
}

/** A voluntary, opaque identifier. Memory only; no generation on construction. */
export function createOptionalSessionIdentifier() {
  let sessionId = null;
  return Object.freeze({
    create({ explicitHumanRequest = false } = {}) {
      if (explicitHumanRequest !== true) return null;
      if (sessionId === null) {
        if (typeof globalThis.crypto?.randomUUID !== 'function') return null;
        sessionId = globalThis.crypto.randomUUID();
      }
      return sessionId;
    },
    current() { return sessionId; },
    clear() { sessionId = null; },
    // The checkbox is a separate, per-export caller-reported consent; no link
    // to a fragment, no identity/authentication claim, no modification of the payload.
    withExportConsent(payload, { includeSessionId = false } = {}) {
      if (includeSessionId !== true || sessionId === null) return payload;
      return { ...payload, sessionIdFormat: 't08-session-id/v1', sessionId };
    },
  });
}

/** Models a caller-reported export request; the flag does not verify a human action. */
export function exportDissensusResponse(response, { explicitHumanExport = false } = {}) {
  if (!explicitHumanExport || response?.status === 'unanswered') return null;
  return JSON.stringify(response, null, 2);
}

/**
 * Pure synthetic policy gate. It allows only a fixture read and makes no service calls.
 * trustedHumanDecision is caller-supplied fixture evidence. Its marker fields can be forged;
 * only a separately verified boundary could supply trustworthy evidence. This function
 * cannot authenticate a person, consume replay state, or authorize production operations.
 */
export async function evaluateNavigatorFixtureRead({ request, mandate, trustedHumanDecision, now = 0, seenRequestIds = [] } = {}) {
  const deny = reason => ({ status: 'denied', reason, externalEffects: 0 });
  if (!request || !mandate) return deny('missing-request-or-mandate');
  if (mandate.status !== 'active' || mandate.revoked === true || !(mandate.expiresAt > now)) return deny('mandate-inactive-or-expired');
  if (mandate.zone !== `fixture:${request.fixtureId}` || request.fixtureId !== 'T08-CREATURE-01') return deny('outside-synthetic-zone');
  if (!Array.isArray(mandate.operations) || !mandate.operations.includes('fixture.read')) return deny('operation-outside-mandate');
  if (request.operation !== 'fixture.read') return deny('prototype-is-read-only');
  if (typeof request.requestId !== 'string' || !request.requestId || seenRequestIds.includes(request.requestId)) return deny('request-id-invalid-or-reused');
  const expectedDigest = await digest({ fixtureId: request.fixtureId, operation: request.operation, resource: request.resource });
  if (request.digest !== expectedDigest) return deny('digest-mismatch');
  if (!trustedHumanDecision || trustedHumanDecision.verifiedAtBoundary !== true || trustedHumanDecision.actorKind !== 'human' ||
      trustedHumanDecision.requestId !== request.requestId || trustedHumanDecision.digest !== expectedDigest) {
    return deny('trusted-human-decision-required');
  }
  return { status: 'allowed', operation: 'fixture.read', requestId: request.requestId, digest: expectedDigest, externalEffects: 0 };
}

export const syntheticDigest = digest;
