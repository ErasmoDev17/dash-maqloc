export const APP_TIMEZONE = 'America/Sao_Paulo';

export function formatDateOnly(date, timeZone = APP_TIMEZONE) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(date);
}

export function todayDateOnly(timeZone = APP_TIMEZONE) {
  return formatDateOnly(new Date(), timeZone);
}

export function shiftDays(date, days) {
  const result = new Date(date);
  result.setUTCDate(result.getUTCDate() + days);
  return result;
}

export function dateOnlyDaysAgo(days, timeZone = APP_TIMEZONE) {
  return formatDateOnly(shiftDays(new Date(), -days), timeZone);
}

export function startOfDayInstant(dateOnly) {
  return new Date(`${dateOnly}T00:00:00.000-03:00`);
}

export function endOfDayInstant(dateOnly) {
  return new Date(`${dateOnly}T23:59:59.999-03:00`);
}
