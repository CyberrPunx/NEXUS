// Datas no formato brasileiro, no fuso do navegador de quem está vendo.
const dateFormatter = new Intl.DateTimeFormat('pt-BR', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
});

const timeFormatter = new Intl.DateTimeFormat('pt-BR', {
  hour: '2-digit',
  minute: '2-digit',
});

/** 26/11/2026 */
export const formatDate = (value) => dateFormatter.format(new Date(value));

/** 26/11/2026 às 14:32 */
export const formatDateTime = (value) =>
  `${dateFormatter.format(new Date(value))} às ${timeFormatter.format(new Date(value))}`;
