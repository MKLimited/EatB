const pad = (n) => String(n).padStart(2, '0');

export const formatDate = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export const todayLocal = () => formatDate(new Date());

export const parseDate = (str) => {
  const [y, m, d] = str.split('-').map(Number);
  return new Date(y, m - 1, d, 12, 0, 0);
};

export const addDays = (str, n) => {
  const d = parseDate(str);
  d.setDate(d.getDate() + n);
  return formatDate(d);
};

const DAY_LABELS = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
export const dayLabel = (str) => DAY_LABELS[parseDate(str).getDay()];

export const daysInMonthOf = (str) => {
  const [y, m] = str.split('-').map(Number);
  return new Date(y, m, 0).getDate();
};