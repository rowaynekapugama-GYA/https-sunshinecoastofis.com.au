/**
 * Website 3.7.4 (15 Dec 2026): blog articles with photos could not be saved or published.
 *
 * The Vercel Blob photo storage asks the media table for an "_objectkey" column (and "prefix"),
 * which no earlier migration created. With the Blob token set, as on Vercel, every photo lookup
 * failed: saving an article with a featured photo, the Media Library, and the build's content
 * pull (which then quietly built from the files in the repo).
 *
 * This migration only ADDS columns, and only if they are missing. Nothing is dropped, renamed
 * or rewritten, so existing photos, pages, articles and enquiries are untouched.
 * It also adds three columns to site_status so the dashboard can show whether the last build
 * read the dashboard content.
 */
import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres';

export async function up({ db, payload }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
    ALTER TABLE "media" ADD COLUMN IF NOT EXISTS "_objectkey" varchar;
    ALTER TABLE "media" ADD COLUMN IF NOT EXISTS "prefix" varchar DEFAULT '';
    ALTER TABLE "site_status" ADD COLUMN IF NOT EXISTS "last_build_at" timestamp(3) with time zone;
    ALTER TABLE "site_status" ADD COLUMN IF NOT EXISTS "last_build_ok" boolean;
    ALTER TABLE "site_status" ADD COLUMN IF NOT EXISTS "last_build_message" varchar;
  `);
  payload.logger.info('[3.7.4] media storage columns and build status columns are in place');
}

export async function down({ payload }: MigrateDownArgs): Promise<void> {
  // Never drops anything: the columns are harmless if a later version stops using them.
  payload.logger.info('[3.7.4] down: nothing to do (columns are left in place on purpose).');
}
