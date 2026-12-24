export const onlyDigits = (value) => value.replace(/\D/g, '');

// Máscara de CPF enquanto digita: 000.000.000-00
export function formatCpf(value) {
    return onlyDigits(value)
        .slice(0, 11)
        .replace(/(\d{3})(\d)/, '$1.$2')
        .replace(/(\d{3})(\d)/, '$1.$2')
        .replace(/(\d{3})(\d{1,2})$/, '$1-$2');
}

// Data local de hoje no formato YYYY-MM-DD (o mesmo do <input type="date">)
export function todayISO() {
    const now = new Date();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${now.getFullYear()}-${month}-${day}`;
}