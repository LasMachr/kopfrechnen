import { db, getMeta, setMeta } from './db';
import { derive } from '../learn/derive';
import type { Attempt, Placement } from '../learn/types';

export const EXPORT_VERSION = 1;

export interface BackupFile {
  app: 'kopfrechnen';
  version: number;
  exportedAt: string;
  attempts: unknown[];
  placements: unknown[];
  /** gezeigte Tipp-Karten und Einstellungen (optional, ältere Backups haben es nicht) */
  settings?: Record<string, unknown>;
}

/** Einträge aus meta, die sich nicht aus den Antworten berechnen lassen */
const SETTINGS_KEYS = ['seenCards', 'lastChapter', 'prereqHinted'];

export async function buildBackup(): Promise<BackupFile> {
  return {
    app: 'kopfrechnen',
    version: EXPORT_VERSION,
    exportedAt: new Date().toISOString(),
    attempts: await db.attempts.toArray(),
    placements: await db.placements.toArray(),
    settings: Object.fromEntries((await db.meta.bulkGet(SETTINGS_KEYS)).flatMap((m, i) => (m ? [[SETTINGS_KEYS[i], m.value]] : [])))
  };
}

function fileName(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `kopfrechnen-backup-${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}.json`;
}

/**
 * Backup über das Teilen-Menü („In Dateien sichern“).
 * Ein normaler Download ist in installierten Web-Apps auf iOS unzuverlässig.
 */
export async function shareBackup(): Promise<'shared' | 'downloaded' | 'cancelled'> {
  const data = await buildBackup();
  const json = JSON.stringify(data);
  const file = new File([json], fileName(), { type: 'application/json' });
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  if (nav.share && nav.canShare?.({ files: [file] })) {
    try {
      await nav.share({ files: [file], title: 'Kopfrechnen-Backup' });
      await setMeta('lastBackup', Date.now());
      return 'shared';
    } catch (e) {
      if ((e as Error).name === 'AbortError') return 'cancelled';
      throw e;
    }
  }
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  // Ein Download ist auf dem iPhone unzuverlässig: nicht als erledigtes Backup zählen, die Erinnerung bleibt.
  return 'downloaded';
}

const KINDS = ['round', 'placement', 'practice'];
function isAttempt(a: any): boolean {
  return !!a && typeof a === 'object' && typeof a.itemKey === 'string' && typeof a.levelId === 'string' &&
    Number.isFinite(a.ts) && typeof a.correct === 'boolean' && KINDS.includes(a.kind) &&
    (a.ms === null || a.ms === undefined || Number.isFinite(a.ms)) && (a.id === undefined || Number.isFinite(a.id));
}
function isPlacement(p: any): boolean {
  return !!p && typeof p === 'object' && Number.isFinite(p.ts) && Number.isFinite(p.baselineMs) &&
    !!p.seeds && typeof p.seeds === 'object' && Array.isArray(p.unlocked);
}

export function parseBackup(text: string): BackupFile {
  let data: BackupFile;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('Die Datei ist kein gültiges Backup.');
  }
  if (data?.app !== 'kopfrechnen' || !Array.isArray(data.attempts) || !Array.isArray(data.placements)) {
    throw new Error('Die Datei ist kein Kopfrechnen-Backup.');
  }
  if (typeof data.version !== 'number' || data.version < 1) throw new Error('Die Datei ist kein Kopfrechnen-Backup.');
  if (data.version > EXPORT_VERSION) throw new Error('Das Backup stammt aus einer neueren Version der App. Bitte zuerst die App aktualisieren.');
  if (!data.attempts.every(isAttempt) || !data.placements.every(isPlacement)) throw new Error('Die Datei ist beschädigt.');
  // Probe: Der Lernstand muss sich aus dem Backup berechnen lassen, sonst würde die App nach dem Laden nicht mehr starten.
  try {
    derive(data.attempts as Attempt[], data.placements as Placement[]);
  } catch {
    throw new Error('Die Datei ist beschädigt.');
  }
  return data;
}

/** Ersetzt alle Daten durch das Backup. */
export async function restoreBackup(data: BackupFile): Promise<void> {
  await db.transaction('rw', db.attempts, db.placements, db.meta, async () => {
    await db.attempts.clear();
    await db.placements.clear();
    await db.attempts.bulkAdd(data.attempts as never[]);
    await db.placements.bulkAdd(data.placements as never[]);
    await db.meta.delete('activeRound');
    const settings = data.settings && typeof data.settings === 'object' ? data.settings : {};
    const ok: Record<string, (v: unknown) => boolean> = {
      seenCards: (v) => Array.isArray(v) && v.every((x) => typeof x === 'string'),
      prereqHinted: (v) => Array.isArray(v) && v.every((x) => typeof x === 'number'),
      lastChapter: (v) => typeof v === 'number'
    };
    for (const key of SETTINGS_KEYS) {
      if (ok[key](settings[key])) await db.meta.put({ key, value: settings[key] });
    }
  });
}

/** Löscht alle Daten: Antworten, Einstufung, Lernstand, gezeigte Tipps und die laufende Runde. */
export async function resetAll(): Promise<void> {
  await db.transaction('rw', db.attempts, db.placements, db.meta, async () => {
    await db.attempts.clear();
    await db.placements.clear();
    await db.meta.clear();
  });
}

export async function daysSinceBackup(): Promise<number | null> {
  const last = await getMeta<number>('lastBackup');
  if (!last) return null;
  return Math.max(0, Math.floor((Date.now() - last) / 86400000));
}
