CREATE TABLE IF NOT EXISTS schema_migrations (
  version INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  applied_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS agents (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  vendor TEXT,
  priority_tier INTEGER NOT NULL DEFAULT 3,
  detected INTEGER NOT NULL DEFAULT 0,
  version TEXT,
  install_path TEXT,
  global_skills_path TEXT,
  workspace_skills_rel TEXT,
  mcp_config_path TEXT,
  plugins_path TEXT,
  support_level TEXT NOT NULL,
  capabilities_json TEXT NOT NULL,
  last_checked_at TEXT,
  notes TEXT
);

CREATE TABLE IF NOT EXISTS repositories (
  id TEXT PRIMARY KEY,
  url TEXT NOT NULL UNIQUE,
  owner TEXT NOT NULL,
  name TEXT NOT NULL,
  description TEXT,
  category TEXT NOT NULL,
  repo_type TEXT NOT NULL DEFAULT 'skill-repo',
  stars INTEGER,
  last_updated TEXT,
  license TEXT,
  main_language TEXT,
  topics_json TEXT NOT NULL DEFAULT '[]',
  releases_json TEXT NOT NULL DEFAULT '[]',
  skill_count INTEGER NOT NULL DEFAULT 0,
  skill_names_json TEXT NOT NULL DEFAULT '[]',
  supported_agents_json TEXT NOT NULL DEFAULT '[]',
  installation_method TEXT,
  dependencies_json TEXT NOT NULL DEFAULT '[]',
  security_status TEXT NOT NULL DEFAULT 'unscanned',
  duplicate_of TEXT,
  evaluation_status TEXT NOT NULL DEFAULT 'unverified',
  evaluation_source TEXT NOT NULL DEFAULT 'automated',
  evaluation_scores_json TEXT NOT NULL DEFAULT '{}',
  maintenance_status TEXT NOT NULL DEFAULT 'unknown',
  source_commit TEXT,
  metadata_fetched_at TEXT,
  notes TEXT
);

CREATE TABLE IF NOT EXISTS skills (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  version TEXT NOT NULL,
  description TEXT NOT NULL,
  category TEXT NOT NULL,
  subcategory TEXT,
  skill_type TEXT NOT NULL DEFAULT 'orbit-authored',
  source_repository TEXT,
  source_commit TEXT,
  license TEXT NOT NULL,
  author TEXT,
  tags_json TEXT NOT NULL DEFAULT '[]',
  compatible_agents_json TEXT NOT NULL DEFAULT '[]',
  required_dependencies_json TEXT NOT NULL DEFAULT '[]',
  required_permissions_json TEXT NOT NULL DEFAULT '[]',
  installation_targets_json TEXT NOT NULL DEFAULT '[]',
  package_path TEXT NOT NULL,
  security_status TEXT NOT NULL DEFAULT 'unscanned',
  security_findings_json TEXT NOT NULL DEFAULT '[]',
  quality_score REAL,
  evaluation_status TEXT NOT NULL DEFAULT 'reviewed',
  token_estimate INTEGER NOT NULL DEFAULT 0,
  checksum TEXT,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS installed_skills (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  skill_id TEXT NOT NULL,
  skill_version TEXT NOT NULL,
  agent_id TEXT NOT NULL,
  scope TEXT NOT NULL,
  workspace_path TEXT,
  target_path TEXT NOT NULL,
  backup_id TEXT,
  checksum TEXT,
  status TEXT NOT NULL DEFAULT 'installed',
  installed_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE(skill_id, agent_id, scope, workspace_path)
);

CREATE TABLE IF NOT EXISTS mcp_servers (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  category TEXT NOT NULL,
  repository TEXT,
  publisher TEXT,
  version TEXT,
  license TEXT,
  install_method TEXT NOT NULL,
  transport TEXT NOT NULL DEFAULT 'stdio',
  command TEXT,
  args_json TEXT NOT NULL DEFAULT '[]',
  url TEXT,
  env_keys_json TEXT NOT NULL DEFAULT '[]',
  dependencies_json TEXT NOT NULL DEFAULT '[]',
  permissions_json TEXT NOT NULL DEFAULT '[]',
  compatible_agents_json TEXT NOT NULL DEFAULT '[]',
  config_schema_json TEXT NOT NULL DEFAULT '{}',
  security_status TEXT NOT NULL DEFAULT 'reviewed',
  verification_status TEXT NOT NULL DEFAULT 'cataloged',
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS installed_mcp (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  mcp_id TEXT NOT NULL,
  agent_id TEXT NOT NULL,
  scope TEXT NOT NULL,
  workspace_path TEXT,
  config_path TEXT NOT NULL,
  backup_id TEXT,
  status TEXT NOT NULL DEFAULT 'configured',
  last_health_check TEXT,
  health_status TEXT NOT NULL DEFAULT 'unknown',
  installed_at TEXT NOT NULL,
  UNIQUE(mcp_id, agent_id, scope, workspace_path)
);

CREATE TABLE IF NOT EXISTS plugins (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  version TEXT NOT NULL,
  publisher TEXT,
  description TEXT NOT NULL,
  license TEXT,
  plugin_kind TEXT NOT NULL DEFAULT 'orbit-plugin',
  permissions_json TEXT NOT NULL DEFAULT '[]',
  dependencies_json TEXT NOT NULL DEFAULT '[]',
  entry_point TEXT,
  compatible_agents_json TEXT NOT NULL DEFAULT '[]',
  config_schema_json TEXT NOT NULL DEFAULT '{}',
  config_values_json TEXT NOT NULL DEFAULT '{}',
  package_path TEXT,
  enabled INTEGER NOT NULL DEFAULT 0,
  installed INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'available',
  health_status TEXT NOT NULL DEFAULT 'unknown',
  installed_at TEXT,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS dependencies (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  detected INTEGER NOT NULL DEFAULT 0,
  version TEXT,
  executable_path TEXT,
  required_by_json TEXT NOT NULL DEFAULT '[]',
  install_source TEXT,
  checked_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS compatibility_results (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  agent_id TEXT NOT NULL,
  capability TEXT NOT NULL,
  status TEXT NOT NULL,
  evidence TEXT,
  tested_in_isolation INTEGER NOT NULL DEFAULT 1,
  tested_at TEXT NOT NULL,
  UNIQUE(agent_id, capability)
);

CREATE TABLE IF NOT EXISTS installation_history (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  agent_id TEXT,
  scope TEXT,
  target_path TEXT,
  backup_id TEXT,
  status TEXT NOT NULL,
  details_json TEXT NOT NULL DEFAULT '{}',
  error_message TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS security_reports (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  target_path TEXT,
  risk_level TEXT NOT NULL,
  passed INTEGER NOT NULL,
  findings_json TEXT NOT NULL DEFAULT '[]',
  checksum TEXT,
  scanned_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS backups (
  id TEXT PRIMARY KEY,
  entity_type TEXT NOT NULL,
  entity_id TEXT,
  agent_id TEXT,
  original_path TEXT NOT NULL,
  backup_path TEXT NOT NULL,
  existed INTEGER NOT NULL DEFAULT 1,
  sha256 TEXT,
  created_at TEXT NOT NULL,
  restored_at TEXT
);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value_json TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS projects (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  root_path TEXT NOT NULL UNIQUE,
  stack_json TEXT NOT NULL DEFAULT '[]',
  indexed_files_count INTEGER NOT NULL DEFAULT 0,
  summary TEXT,
  last_scanned_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS token_metrics (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  project_path TEXT,
  task_domain TEXT,
  measurement_type TEXT NOT NULL DEFAULT 'estimated',
  context_tokens INTEGER NOT NULL DEFAULT 0,
  raw_tokens INTEGER NOT NULL DEFAULT 0,
  saved_tokens INTEGER NOT NULL DEFAULT 0,
  duplicate_count INTEGER NOT NULL DEFAULT 0,
  skills_loaded_json TEXT NOT NULL DEFAULT '[]',
  skills_skipped_count INTEGER NOT NULL DEFAULT 0,
  tools_selected_json TEXT NOT NULL DEFAULT '[]',
  recorded_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS collections (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  category TEXT NOT NULL,
  skill_ids_json TEXT NOT NULL DEFAULT '[]',
  recommended_mcp_ids_json TEXT NOT NULL DEFAULT '[]',
  target_roles_json TEXT NOT NULL DEFAULT '[]'
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  level TEXT NOT NULL,
  component TEXT NOT NULL,
  event TEXT NOT NULL,
  message TEXT NOT NULL,
  metadata_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL
);
