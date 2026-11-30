import 'fake-indexeddb/auto';
import { describe, expect, it, beforeEach } from 'vitest';
import { db, getMeta, setMeta } from '../src/lib/store/db';
import { buildBackup, parseBackup, restoreBackup } from '../src/lib/store/backup';

const attempt = { itemKey: '1.1:7x8', levelId: '1.1', ts: 1_700_000_000_000, roundId: 'r1', answer: '56', correct: true, ms: 2000, first: true, fast: false, kind: 'round' };

describe('Backup', () => {
  beforeEach(async () => {
    await db.attempts.clear();
    await db.placements.clear();
    await db.meta.clear();
  });

  it('Export und Import ergeben dieselben Daten, inklusive gesehener Tipps', async () => {
    await db.attempts.add({ ...attempt } as never);
    await setMeta('seenCards', ['c1']);
    const text = JSON.stringify(await buildBackup());
    await db.attempts.clear();
    await db.meta.clear();
    await restoreBackup(parseBackup(text));
    expect(await db.attempts.count()).toBe(1);
    expect(await getMeta('seenCards')).toEqual(['c1']);
  });

  it('lehnt beschädigte Dateien ab, statt die App lahmzulegen', () => {
    const bad = [
      { app: 'kopfrechnen', version: 1, attempts: [], placements: [{ ts: 1 }] },
      { app: 'kopfrechnen', version: 1, attempts: [{}], placements: [] },
      { app: 'kopfrechnen', version: 1, attempts: [{ ...attempt, ts: 'x' }], placements: [] },
      { app: 'kopfrechnen', attempts: [], placements: [] },
      { app: 'kopfrechnen', version: 99, attempts: [], placements: [] }
    ];
    for (const b of bad) expect(() => parseBackup(JSON.stringify(b))).toThrow();
    expect(() => parseBackup('kein json')).toThrow();
  });

  it('ältere Backups ohne Einstellungen lassen sich laden', async () => {
    await restoreBackup(parseBackup(JSON.stringify({ app: 'kopfrechnen', version: 1, exportedAt: '', attempts: [attempt], placements: [] })));
    expect(await db.attempts.count()).toBe(1);
  });
});
