ALTER TABLE campaign_metrics ADD COLUMN reach INTEGER NOT NULL DEFAULT 0;
ALTER TABLE campaign_metrics ADD COLUMN frequency REAL NOT NULL DEFAULT 0;
ALTER TABLE campaign_metrics ADD COLUMN cpm REAL NOT NULL DEFAULT 0;
ALTER TABLE campaign_metrics ADD COLUMN cost_per_result REAL NOT NULL DEFAULT 0;
ALTER TABLE campaign_metrics ADD COLUMN result_type TEXT;