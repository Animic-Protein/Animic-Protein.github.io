import {
  createLocalAdaptationSession,
  evaluateNavigatorFixtureRead,
  exportDissensusResponse,
  normalizeDissensusResponse,
  proposeCreativeBranches,
  syntheticDigest,
} from './research-mechanisms.mjs';

const $ = selector => document.querySelector(selector);
const fixture = Object.freeze({
  fixtureId: 'T08-CREATURE-01',
  domain: 'harmony',
  tempo: 60,
  measures: [['Dm7', 'G7', 'Cmaj7', 'Cmaj7']],
  provenance: { source: 'synthetic', humanConstraint: 'keep slow pulse' },
});
const adaptation = createLocalAdaptationSession(fixture.fixtureId);
let branches = [];
let selectedBranch = null;
let dissensusResponse = null;
let navigatorSequence = 0;

function downloadJson(value, filename) {
  const blob = new Blob([JSON.stringify(value, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function renderBranches() {
  const list = $('#branchList');
  list.replaceChildren();
  for (const branch of branches) {
    const card = document.createElement('article');
    card.className = 'branch-card';
    const title = document.createElement('h3');
    title.textContent = branch.operation;
    const hypothesis = document.createElement('p');
    hypothesis.textContent = branch.hypothesis;
    const digest = document.createElement('p');
    digest.className = 'small mono';
    digest.textContent = 'Origen SHA-256: ' + branch.sourceDigest.slice(0, 16) + '…';
    const preview = document.createElement('pre');
    preview.textContent = JSON.stringify(branch.candidate.measures, null, 2);
    const choose = document.createElement('button');
    choose.type = 'button';
    choose.dataset.select = branch.operation;
    choose.textContent = 'Seleccionar aquesta hipòtesi';
    choose.setAttribute('aria-pressed', String(selectedBranch?.operation === branch.operation));
    choose.addEventListener('click', () => {
      selectedBranch = branch;
      $('#branchDecision').textContent = 'Has seleccionat ' + branch.operation + '. La selecció no modifica ni desa l’original.';
      $('#exportBranch').disabled = false;
      renderBranches();
    });
    card.append(title, hypothesis, digest, preview, choose);
    list.append(card);
  }
  $('#branchCount').textContent = branches.length ? branches.length + ' hipòtesis sintètiques' : 'Encara no s’han generat variants.';
}

$('#generateBranches').addEventListener('click', async () => {
  branches = await proposeCreativeBranches(fixture);
  selectedBranch = null;
  $('#branchDecision').textContent = 'Revisa les tres alternatives. Cap no s’aplica fins que la selecciones i l’exportes.';
  $('#exportBranch').disabled = true;
  renderBranches();
});
$('#exportBranch').addEventListener('click', () => {
  if (!selectedBranch) return;
  const timestamp = new Date().toISOString();
  const fragment = {
    id: 'T08-' + selectedBranch.operation + '-' + Date.now().toString(36),
    version: 1,
    title: 'T08 · ' + selectedBranch.operation,
    content: JSON.stringify(selectedBranch.candidate.measures),
    author: 'T08 · fixture sintètica',
    origin: 'harmonia',
    destination: null,
    decision: 'human-selected-hypothesis',
    createdAt: timestamp,
    updatedAt: timestamp,
    file: null,
    events: [{ at: timestamp, type: 'human-decision', decision: 'selected-for-export', sourceDigest: selectedBranch.sourceDigest, candidateDigest: selectedBranch.candidateDigest }],
  };
  downloadJson({ format: 'codex-creature-fragments', version: 1, exportedAt: timestamp, fragments: [fragment] }, 't08-creature-variant.json');
});

$('#adaptationForm').addEventListener('submit', event => {
  event.preventDefault();
  const result = adaptation.recordExplicitCorrection({ fixtureId: fixture.fixtureId, text: $('#correctionText').value });
  $('#adaptationStatus').textContent = result.accepted ? 'Correcció activa només en aquesta pestanya; no s’ha desat.' : 'No s’ha acceptat: ' + result.reason + '.';
});
$('#clearAdaptation').addEventListener('click', () => {
  adaptation.close();
  $('#correctionText').value = '';
  $('#adaptationStatus').textContent = 'Sessió d’adaptació tancada i buidada.';
});

$('#dissensusForm').addEventListener('submit', event => {
  event.preventDefault();
  dissensusResponse = normalizeDissensusResponse({
    relation: $('#relation').value || null,
    reasonKind: $('#reasonKind').value || null,
    uncertainty: $('#uncertainty').value || null,
    action: $('#dissensusAction').value || null,
  });
  $('#dissensusStatus').textContent = 'Estat: ' + dissensusResponse.status + '. Seguiments: 0. Emmagatzemat automàtic: no.';
  $('#dissensusPreview').textContent = JSON.stringify(dissensusResponse, null, 2);
  $('#exportDissensus').disabled = dissensusResponse.status === 'unanswered';
});
$('#exportDissensus').addEventListener('click', () => {
  if (!dissensusResponse) return;
  const serialized = exportDissensusResponse(dissensusResponse, { explicitHumanExport: true });
  if (serialized) downloadJson(JSON.parse(serialized), 't08-dissensus-response.json');
});
$('#clearDissensus').addEventListener('click', () => {
  $('#dissensusForm').reset();
  dissensusResponse = null;
  $('#dissensusPreview').textContent = '';
  $('#dissensusStatus').textContent = 'Cap resposta registrada. No s’ha desat ni enviat res.';
  $('#exportDissensus').disabled = true;
});

$('#approveFixtureRead').addEventListener('click', async () => {
  navigatorSequence += 1;
  const request = {
    requestId: 'T08-READ-' + navigatorSequence,
    fixtureId: fixture.fixtureId,
    operation: 'fixture.read',
    resource: 'synthetic/fixture-01',
  };
  const expectedDigest = await syntheticDigest({ fixtureId: request.fixtureId, operation: request.operation, resource: request.resource });
  request.digest = expectedDigest;
  const mandate = {
    status: 'active', revoked: false, expiresAt: Date.now() + 60_000,
    zone: 'fixture:' + fixture.fixtureId, operations: ['fixture.read'],
  };
  // This is only an in-page fixture marker after a button press, not authenticated evidence.
  const trustedHumanDecision = { verifiedAtBoundary: true, actorKind: 'human', requestId: request.requestId, digest: expectedDigest };
  const result = await evaluateNavigatorFixtureRead({ request, mandate, trustedHumanDecision, now: Date.now(), seenRequestIds: [] });
  $('#navigatorStatus').textContent = 'Model sintètic: ' + result.status + ' · ' + result.operation + ' · efectes externs: ' + result.externalEffects + '. Cap servei s’ha invocat.';
});

renderBranches();
