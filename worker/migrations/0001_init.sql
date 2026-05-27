CREATE TABLE IF NOT EXISTS leads (
  id TEXT PRIMARY KEY,
  nome TEXT,
  telefone TEXT NOT NULL,
  email TEXT,
  origem TEXT NOT NULL DEFAULT 'organico',
  origem_detalhe TEXT,
  status TEXT NOT NULL DEFAULT 'novo'
    CHECK (status IN ('novo', 'atendido', 'qualificado', 'agendado', 'convertido', 'perdido')),
  campanha_id TEXT,
  adset_id TEXT,
  ad_id TEXT,
  chatwoot_conversation_id INTEGER,
  chatwoot_url TEXT,
  responded INTEGER NOT NULL DEFAULT 0,
  external_id TEXT,
  raw_payload TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_leads_origin_external
  ON leads (origem, external_id)
  WHERE external_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_leads_created_at ON leads (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_leads_origem_created_at ON leads (origem, created_at DESC);

CREATE TABLE IF NOT EXISTS campaign_metrics (
  id TEXT PRIMARY KEY,
  platform TEXT NOT NULL CHECK (platform IN ('meta', 'google')),
  campaign_id TEXT NOT NULL,
  campaign_name TEXT,
  adset_id TEXT NOT NULL DEFAULT '',
  adset_name TEXT,
  ad_group_name TEXT,
  ad_id TEXT NOT NULL DEFAULT '',
  ad_name TEXT,
  keyword TEXT NOT NULL DEFAULT '',
  impressions INTEGER NOT NULL DEFAULT 0,
  clicks INTEGER NOT NULL DEFAULT 0,
  spend REAL NOT NULL DEFAULT 0,
  cpc REAL NOT NULL DEFAULT 0,
  ctr REAL NOT NULL DEFAULT 0,
  conversions INTEGER NOT NULL DEFAULT 0,
  revenue REAL NOT NULL DEFAULT 0,
  roas REAL NOT NULL DEFAULT 0,
  date TEXT NOT NULL,
  raw_payload TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (platform, campaign_id, adset_id, ad_id, keyword, date)
);

CREATE INDEX IF NOT EXISTS idx_metrics_date ON campaign_metrics (date DESC);
CREATE INDEX IF NOT EXISTS idx_metrics_platform_date ON campaign_metrics (platform, date DESC);
