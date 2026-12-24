// Utilidades de data para campos DATE (formato YYYY-MM-DD).

// Confere formato E se a data existe de verdade (rejeita 2024-02-31).
export function isRealDate(value) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const date = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

// Data de hoje (horário local do servidor) em YYYY-MM-DD.
export function todayISO(now = new Date()) {
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${now.getFullYear()}-${month}-${day}`;
}

// "YYYY-MM-DD" -> Date em UTC à meia-noite.
// Usar UTC evita que o fuso horário "volte" a data em um dia ao gravar numa coluna DATE.
export function toDateOnly(value) {
    return new Date(`${value}T00:00:00.000Z`);
}