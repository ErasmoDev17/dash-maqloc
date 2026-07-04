export function safeExternalUrl(value) {
  const url = String(value || '').trim();
  return /^https:\/\//i.test(url) ? url : null;
}
