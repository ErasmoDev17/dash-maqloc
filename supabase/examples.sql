-- Resumo por período e plataforma
select *
from public.v_campaign_daily_summary
where date between current_date - interval '7 days' and current_date
order by date;

-- Leads recentes para tabela de contatos
select id, nome, telefone, origem, status, responded, chatwoot_url, created_at
from public.leads
order by created_at desc
limit 25;

-- Top anúncios por CPL e conversas
select
  platform,
  campaign_name,
  coalesce(adset_name, ad_group_name) as group_name,
  ad_name,
  keyword,
  sum(clicks) as clicks,
  sum(conversions) as conversations,
  case when sum(conversions) > 0 then sum(spend) / sum(conversions) else 0 end as cpl,
  case when sum(impressions) > 0 then (sum(clicks)::numeric / sum(impressions)) * 100 else 0 end as ctr,
  case when sum(spend) > 0 then sum(revenue) / sum(spend) else 0 end as roas
from public.campaign_metrics
where date >= current_date - interval '30 days'
group by platform, campaign_name, group_name, ad_name, keyword
order by conversations desc, cpl asc
limit 10;

-- Atualizar status enviado pelo Chatwoot/n8n
update public.leads
set status = 'atendido', responded = true
where telefone = '5511999999999'
returning *;
