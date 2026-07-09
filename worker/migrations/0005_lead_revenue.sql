ALTER TABLE leads ADD COLUMN valor_venda REAL NOT NULL DEFAULT 0;

CREATE INDEX IF NOT EXISTS idx_leads_valor_venda ON leads (valor_venda) WHERE valor_venda > 0;
