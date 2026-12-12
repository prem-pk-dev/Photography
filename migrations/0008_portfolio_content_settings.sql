-- Existing production already has this table. This foundation is for new databases.
-- Portfolio uses namespaced setting keys rather than altering existing CMS constraints.
CREATE TABLE IF NOT EXISTS site_settings (
  setting_key TEXT PRIMARY KEY,
  setting_value TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
