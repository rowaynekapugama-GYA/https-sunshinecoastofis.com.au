import * as migration_20261027_033243_initial from './20261027_033243_initial';
import * as migration_20261102_000001_seo_compliance_content from './20261102_000001_seo_compliance_content';
import * as migration_20261102_000002_blog_menu from './20261102_000002_blog_menu';
import * as migration_20261110_000001_feedback_rating from './20261110_000001_feedback_rating';
import * as migration_20261215_000001_media_storage_columns from './20261215_000001_media_storage_columns';
import * as migration_20261218_000001_remove_draft_notes from './20261218_000001_remove_draft_notes';

export const migrations = [
  {
    up: migration_20261027_033243_initial.up,
    down: migration_20261027_033243_initial.down,
    name: '20261027_033243_initial',
  },
  {
    up: migration_20261102_000001_seo_compliance_content.up,
    down: migration_20261102_000001_seo_compliance_content.down,
    name: '20261102_000001_seo_compliance_content',
  },
  {
    up: migration_20261102_000002_blog_menu.up,
    down: migration_20261102_000002_blog_menu.down,
    name: '20261102_000002_blog_menu',
  },
  {
    up: migration_20261110_000001_feedback_rating.up,
    down: migration_20261110_000001_feedback_rating.down,
    name: '20261110_000001_feedback_rating',
  },
  {
    up: migration_20261215_000001_media_storage_columns.up,
    down: migration_20261215_000001_media_storage_columns.down,
    name: '20261215_000001_media_storage_columns'
  },
  {
    up: migration_20261218_000001_remove_draft_notes.up,
    down: migration_20261218_000001_remove_draft_notes.down,
    name: '20261218_000001_remove_draft_notes',
  },
];
