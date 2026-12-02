import { parseDefinitiveSave, type CampaignSave, type DefinitiveSave, type SaveResult } from './CampaignSave';

/**
 * The save as a file (round 22, Michael's order).
 *
 * Progress already lived on the device; this is the same record wrapped
 * in an envelope a player can carry -- download it here, import it on
 * another phone or browser, and the campaign (checkpoints, upgrades,
 * credits, chapter state) picks up where it left off. The envelope is
 * deliberately boring: a kind tag, a format version, a timestamp, and
 * the save itself. Nothing in it is trusted on the way back in --
 * parseSaveFileText runs the payload through parseDefinitiveSave, the
 * same hardened parser that guards local storage, so a hand-edited or
 * foreign file can only ever produce a valid save or nothing.
 */
export const SAVE_FILE_KIND = 'coded-xrp-save';
export const SAVE_FILE_NAME = 'coded-xrp-save.json';

export interface SaveFileEnvelope {
  game: string;
  kind: typeof SAVE_FILE_KIND;
  version: 1;
  exportedAt: string;
  save: DefinitiveSave;
}

export function buildSaveFileText(save: DefinitiveSave): string {
  const envelope: SaveFileEnvelope = {
    game: 'CODED: XRP — The Hunt for Clarity',
    kind: SAVE_FILE_KIND,
    version: 1,
    exportedAt: new Date().toISOString(),
    save,
  };
  return JSON.stringify(envelope, null, 2);
}

/** Parses a save file's text. Returns null for anything that is not one. */
export function parseSaveFileText(text: string): DefinitiveSave | null {
  try {
    const value: unknown = JSON.parse(text);
    if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
    const envelope = value as Partial<SaveFileEnvelope>;
    if (envelope.kind !== SAVE_FILE_KIND || envelope.version !== 1) return null;
    if (!envelope.save || typeof envelope.save !== 'object') return null;
    return parseDefinitiveSave(JSON.stringify(envelope.save));
  } catch {
    return null;
  }
}

/**
 * Replaces the stored campaign with an imported save, through the same
 * validated, atomic update path every other write uses: the import is
 * re-parsed before it is kept, and a storage conflict refuses rather
 * than overwriting a newer record.
 */
export function applySaveFile(save: CampaignSave, imported: DefinitiveSave): SaveResult {
  return save.update((draft) => { Object.assign(draft, imported); });
}

/** Hands the save file to the browser as a download. */
export function downloadSaveFile(save: DefinitiveSave): void {
  const blob = new Blob([buildSaveFileText(save)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = SAVE_FILE_NAME;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
