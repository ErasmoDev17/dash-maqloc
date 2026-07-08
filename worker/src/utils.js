export function httpError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

export function toNumber(value) {
  if (value === null || value === undefined || value === '') return 0;
  if (typeof value === 'number') return value;
  return Number(String(value).replace(',', '.')) || 0;
}

export function getActionValue(actions, actionTypes) {
  if (!Array.isArray(actions)) return 0;
  return actions
    .filter((action) => actionTypes.includes(action.action_type))
    .reduce((total, action) => total + toNumber(action.value), 0);
}
