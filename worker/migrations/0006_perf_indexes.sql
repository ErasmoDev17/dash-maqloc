-- syncChatwootRevenue faz UPDATE leads SET valor_venda = ? WHERE telefone = ?
-- para cada conversa com valor preenchido; sem indice isso varria a tabela
-- inteira a cada chamada.
CREATE INDEX IF NOT EXISTS idx_leads_telefone ON leads (telefone);

-- reconciliation.js conta linhas por origem (raw_table dentro do JSON) para
-- comparar com o Supabase; indice de expressao evita varrer raw_payload de
-- todas as linhas a cada execucao.
CREATE INDEX IF NOT EXISTS idx_leads_raw_table ON leads (json_extract(raw_payload, '$.raw_table'));
