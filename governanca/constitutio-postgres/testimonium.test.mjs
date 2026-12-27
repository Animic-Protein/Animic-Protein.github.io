// TESTIMONIUM 0.3 — synthetic evidence only; no authority or external I/O.
import { createHash, generateKeyPairSync, sign, verify } from 'node:crypto';
import assert from 'node:assert/strict';
import { test } from 'node:test';
const digest = value => createHash('sha256').update(value).digest('hex');
const bytes = r => Buffer.from(JSON.stringify([r.witness,r.subject,r.digest]));
function assess(receipts, registry, revoked, subject) {
  const groups = new Map(), seen = new Set();
  let invalid = false;
  for (const r of receipts) {
    const entry = registry.get(r.witness);
    if (!entry || r.subject !== subject || !/^[a-f0-9]{64}$/.test(r.digest) ||
        !verify(null, bytes(r), entry.key, Buffer.from(r.signature,'base64'))) {
      invalid = true; continue;
    }
    const id = digest(bytes(r));
    if (seen.has(id)) continue;
    seen.add(id);
    if (revoked.has(r.witness)) continue;
    if (!groups.has(r.digest)) groups.set(r.digest,new Set());
    groups.get(r.digest).add(entry.domain);
  }
  const corroborated = !invalid && groups.size === 1 && [...groups.values()][0].size >= 2;
  return {state: corroborated ? 'corroborated' : 'quies', authority: false, historical: seen.size};
}
function fixture() {
  const registry = new Map(), revoked = new Set(), subject = 'fixture:receipt-1';
  function witness(name, domain) {
    const {publicKey,privateKey} = generateKeyPairSync('ed25519');
    registry.set(name,{key:publicKey,domain});
    return value => {
      const r = {witness:name,subject,digest:digest(value)};
      return {...r,signature:sign(null,bytes(r),privateKey).toString('base64')};
    };
  }
  const a=witness('a','domain-a'), b=witness('b','domain-b'), c=witness('c','domain-a');
  return {a,b,c,revoked, assess: rs => assess(rs,registry,revoked,subject)};
}
test('P5.1 independent fixture domains corroborate',()=>{const f=fixture();assert.equal(f.assess([f.a('x'),f.b('x')]).state,'corroborated');});
test('P5.2 duplicates and shared domains do not count twice',()=>{const f=fixture(),r=f.a('x');assert.equal(f.assess([r,r,f.c('x')]).state,'quies');});
test('P5.3 altered evidence fails closed',()=>{const f=fixture();assert.equal(f.assess([f.a('x'),f.b('x'),{...f.a('x'),digest:digest('y')}]).state,'quies');});
test('P5.4 contradictory valid testimony yields QUIES',()=>{const f=fixture();assert.equal(f.assess([f.a('x'),f.b('x'),f.c('y')]).state,'quies');});
test('P5.5 revocation retains historical evidence',()=>{const f=fixture(),rs=[f.a('x'),f.b('x')];f.revoked.add('b');assert.deepEqual(f.assess(rs),{state:'quies',authority:false,historical:2});});
test('P5.6 consensus never grants authority',()=>{const f=fixture();assert.equal(f.assess([f.a('x'),f.b('x'),f.c('x')]).authority,false);});
