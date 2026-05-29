import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { getDashboard, getRecentLeads, upsertLead, upsertMetric, updateLeadStatus } from './services/dashboardRepository.js';
import { getRecentChatwootConversations } from './services/chatwootService.js';

const app = express();
const port = Number(process.env.PORT || 3333);

app.use(cors());
app.use(express.json({ limit: '2mb' }));

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'maqloc-dashboard-api' });
});

app.get('/api/dashboard', async (req, res, next) => {
  try {
    const { period = '7d', platform = 'all', startDate, endDate } = req.query;
    res.json(await getDashboard({ period, platform, startDate, endDate }));
  } catch (error) {
    next(error);
  }
});

app.get('/api/leads/recent', async (_req, res, next) => {
  try {
    res.json(await getRecentLeads());
  } catch (error) {
    next(error);
  }
});

app.patch('/api/leads/:id/status', async (req, res, next) => {
  try {
    res.json(await updateLeadStatus(req.params.id, req.body.status));
  } catch (error) {
    next(error);
  }
});

app.get('/api/chatwoot/conversations', async (req, res, next) => {
  try {
    const { inboxId } = req.query;
    res.json(await getRecentChatwootConversations({ inboxId }));
  } catch (error) {
    next(error);
  }
});

app.post('/api/ingest/n8n/lead', async (req, res, next) => {
  try {
    res.status(201).json(await upsertLead(req.body));
  } catch (error) {
    next(error);
  }
});

app.post('/api/ingest/n8n/metric', async (req, res, next) => {
  try {
    res.status(201).json(await upsertMetric(req.body));
  } catch (error) {
    next(error);
  }
});

app.use((error, _req, res, _next) => {
  console.error(error);
  res.status(error.status || 500).json({
    ok: false,
    message: error.message || 'Erro interno'
  });
});

app.listen(port, () => {
  console.log(`Maqloc dashboard API em http://localhost:${port}`);
});
