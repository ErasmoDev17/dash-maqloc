export async function sendSyncFailureAlert(env, { source, message }) {
  if (!env.RESEND_API_KEY || !env.ALERT_EMAIL_TO) return;

  try {
    await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY}`,
        'content-type': 'application/json'
      },
      body: JSON.stringify({
        from: 'Dash Maqloc <onboarding@resend.dev>',
        to: [env.ALERT_EMAIL_TO],
        subject: `[Dash Maqloc] Falha no sync: ${source}`,
        text: `O sync "${source}" falhou.\n\nMensagem: ${message}\n\nHorario: ${new Date().toISOString()}`
      })
    });
  } catch (_) {
    // Falha ao enviar o alerta nao deve quebrar o fluxo do sync.
  }
}
