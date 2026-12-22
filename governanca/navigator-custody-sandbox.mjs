// Sandbox only: shared-directory atomic claim, not a distributed service or authentication.
import { createHash } from 'node:crypto';
import { mkdir, open } from 'node:fs/promises';
import { join } from 'node:path';

// The caller must independently verify human authority and bind the request to it.
// This prototype does not grant authority, perform external actions, or restore claims.
export async function claim(directory, mandate, request, kind = 'reserve', now = Date.now) {
  const deny = reason => ({ accepted: false, state: 'QUIES', reason });
  if (!['reserve', 'revoke'].includes(kind)) return deny('invalid-kind');
  if (typeof mandate?.id !== 'string' || !mandate.id.trim() ||
      typeof request?.id !== 'string' || !request.id.trim() ||
      request.mandateId !== mandate.id || !/^[a-f0-9]{64}$/.test(request.actionDigest ?? '')) {
    return deny('invalid-binding');
  }
  if (mandate.status !== 'active' || !Number.isFinite(Date.parse(mandate.expiresAt)) ||
      Date.parse(mandate.expiresAt) <= now()) return deny('inactive-or-expired');
  const key = createHash('sha256').update(mandate.id).digest('hex');
  let handle;
  try {
    await mkdir(directory, { recursive: true, mode: 0o700 });
  } catch {
    return deny('custody-unavailable');
  }
  try {
    // Key by mandate, not request/digest. Exclusive creation is the linearization point.
    handle = await open(join(directory, key + '.claim'), 'wx', 0o600);
    const record = { format: 'navigator-custody-sandbox/v1', mandateId: mandate.id,
      requestId: request.id, actionDigest: request.actionDigest, kind, at: new Date(now()).toISOString() };
    await handle.writeFile(JSON.stringify(record) + '\n', 'utf8');
    await handle.sync();
    await handle.close();
    handle = undefined;
    // Never delete a marker, including incomplete markers or failed/expired claims.
    if (Date.parse(mandate.expiresAt) <= now()) return deny('expired-after-claim');
    return { accepted: true, state: kind === 'reserve' ? 'reserved-not-executed' : 'revoked', record };
  } catch (error) {
    return deny(error?.code === 'EEXIST' ? 'already-claimed-or-revoked' : 'custody-unavailable');
  } finally {
    if (handle) await handle.close().catch(() => {});
  }
}
