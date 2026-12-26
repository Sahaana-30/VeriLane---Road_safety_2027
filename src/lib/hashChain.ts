import type { CaseChainVerifyResult, CaseHistoryEntry } from '../types/verilane';

export const GENESIS_HASH = '0'.repeat(64);

export async function sha256HexWeb(input: string): Promise<string> {
  const enc = new TextEncoder().encode(input);
  const buf = await crypto.subtle.digest('SHA-256', enc);
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function computeCaseHistoryHash(entry: {
  caseId: string;
  seq: number;
  prevHash: string;
  timestampIso: string;
  actorRole: string;
  action: string;
  area: string;
  summary: string;
  payloadHash: string;
}): Promise<string> {
  const canonical = [
    entry.caseId,
    String(entry.seq),
    entry.prevHash,
    entry.timestampIso,
    entry.actorRole,
    entry.action,
    entry.area,
    entry.summary,
    entry.payloadHash,
  ].join('|');
  return sha256HexWeb(canonical);
}

/**
 * Verifies a single case's independent SHA-256 hash chain.
 * Checks:
 * - Strict sequential numbering starting at seq 1
 * - Genesis link on seq 1
 * - Exact prevHash linkage to the previous entry's entryHash
 * - Recomputed SHA-256 digest matches stored entryHash
 */
export async function verifySingleCaseChain(
  caseId: string,
  caseCode: string,
  entries: CaseHistoryEntry[],
): Promise<CaseChainVerifyResult> {
  const sorted = [...entries].sort((a, b) => a.seq - b.seq);
  if (sorted.length === 0) {
    return {
      caseId,
      caseCode,
      valid: true,
      totalEntries: 0,
      headHash: GENESIS_HASH,
      brokenAtSeq: null,
      reason: 'No history entries yet.',
      entries: [],
    };
  }

  let expectedSeq = 1;
  let expectedPrev = GENESIS_HASH;

  for (const entry of sorted) {
    if (entry.caseId !== caseId) {
      return {
        caseId,
        caseCode,
        valid: false,
        totalEntries: sorted.length,
        headHash: sorted[sorted.length - 1].entryHash,
        brokenAtSeq: entry.seq,
        reason: `Cross-case entry mismatch at #${entry.seq}.`,
        entries: sorted,
      };
    }

    if (entry.seq !== expectedSeq) {
      return {
        caseId,
        caseCode,
        valid: false,
        totalEntries: sorted.length,
        headHash: sorted[sorted.length - 1].entryHash,
        brokenAtSeq: entry.seq,
        reason: `Sequence gap or duplicate: expected #${expectedSeq}, found #${entry.seq}.`,
        entries: sorted,
      };
    }

    if (entry.prevHash !== expectedPrev) {
      return {
        caseId,
        caseCode,
        valid: false,
        totalEntries: sorted.length,
        headHash: sorted[sorted.length - 1].entryHash,
        brokenAtSeq: entry.seq,
        reason: `Broken link at #${entry.seq}: prevHash does not match previous entryHash.`,
        entries: sorted,
      };
    }

    const recomputed = await computeCaseHistoryHash({
      caseId: entry.caseId,
      seq: entry.seq,
      prevHash: entry.prevHash,
      timestampIso: entry.timestampIso,
      actorRole: entry.actorRole,
      action: entry.action,
      area: entry.area,
      summary: entry.summary,
      payloadHash: entry.payloadHash,
    });

    if (recomputed !== entry.entryHash) {
      return {
        caseId,
        caseCode,
        valid: false,
        totalEntries: sorted.length,
        headHash: sorted[sorted.length - 1].entryHash,
        brokenAtSeq: entry.seq,
        reason: `Tampered digest at #${entry.seq}: recomputed SHA-256 differs from stored hash.`,
        entries: sorted,
      };
    }

    expectedSeq += 1;
    expectedPrev = entry.entryHash;
  }

  return {
    caseId,
    caseCode,
    valid: true,
    totalEntries: sorted.length,
    headHash: sorted[sorted.length - 1].entryHash,
    brokenAtSeq: null,
    reason: `All ${sorted.length} entries verified cleanly.`,
    entries: sorted,
  };
}
