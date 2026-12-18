/**
 * Content update, 18 Dec 2026 (version 3.7.6): internal draft notes removed.
 *
 * Removes the "[CONFIRM WITH CLIENT: ...]" and "[CONFIRM: ...]" notes that were showing on
 * /locations/hervey-bay/ (3), /locations/gympie/ (1) and /privacy-policy/ (7, in 5 paragraphs).
 * Approved with it: the privacy policy drops the empty "(entity, ABN)" bracket and the empty
 * "Privacy officer:" and "Email:" lines; on Hervey Bay the heading "Consultations and theatre days"
 * becomes "Consultations" and the treatment list's lead sentence ends with a colon, as on Gympie.
 * Only those 10 fields change; every other word stays as it is. Data only, no table changes.
 * See cms/contentPatch.ts.
 * Each change is applied only where the dashboard still has the exact wording with the note,
 * so anything the practice has edited since is left as it is. The earlier wording stays in each
 * page's version history in the dashboard.
 *
 * Patch: migrations/data/20261218-remove-draft-notes.json (made by _tools/content-updates/make-patch.py).
 */
import type { MigrateDownArgs, MigrateUpArgs } from '@payloadcms/db-postgres';
import { applyContentPatch } from '../cms/contentPatch';

export async function up(args: MigrateUpArgs): Promise<void> {
  await applyContentPatch(args, 'migrations/data/20261218-remove-draft-notes.json', '[content 3.7.6]');
}

export async function down({ payload }: MigrateDownArgs): Promise<void> {
  // Content changes are not reversed automatically: restore an earlier page version in the dashboard instead.
  payload.logger.info('[content 3.7.6] down: nothing to do (use page version history in the dashboard).');
}
