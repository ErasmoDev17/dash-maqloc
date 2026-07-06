ALTER TABLE leads ADD COLUMN channel TEXT NOT NULL DEFAULT 'whatsapp';
ALTER TABLE campaign_metrics ADD COLUMN meta_conversations INTEGER NOT NULL DEFAULT 0;
ALTER TABLE campaign_metrics ADD COLUMN meta_leads INTEGER NOT NULL DEFAULT 0;

CREATE INDEX IF NOT EXISTS idx_leads_channel_created_at ON leads (channel, created_at DESC);
