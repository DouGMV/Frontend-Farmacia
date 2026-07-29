/** Utilidades de formato para toda la interfaz. */

export const quetzales = (valor) =>
  new Intl.NumberFormat('es-GT', {
    style: 'currency',
    currency: 'GTQ',
    minimumFractionDigits: 2,
  }).format(Number(valor) || 0);

export const numero = (valor) =>
  new Intl.NumberFormat('es-GT').format(Number(valor) || 0);

export const fecha = (valor) => {
  if (!valor) return '—';
  return new Intl.DateTimeFormat('es-GT', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date(valor));
};

export const fechaHora = (valor) => {
  if (!valor) return '—';
  return new Intl.DateTimeFormat('es-GT', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(valor));
};

export const hoyISO = () => new Date().toISOString().slice(0, 10);

export const diasDesdeHoy = (fechaISO) =>
  Math.ceil((new Date(`${fechaISO}T00:00:00`) - new Date()) / 86400000);
