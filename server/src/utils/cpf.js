// Utilidades de CPF (somente validação; o hash é feito no service).

export const onlyDigits = (value) => String(value ?? '').replace(/\D/g, '');

// Valida o CPF pelos dois dígitos verificadores (algoritmo oficial).
// Aceita com ou sem máscara: "529.982.247-25" ou "52998224725".
export function isValidCpf(value) {
    const d = onlyDigits(value);

    // Precisa ter 11 dígitos e não pode ser sequência repetida (111.111.111-11)
    if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;

    const checkDigit = (length) => {
        let sum = 0;
        for (let i = 0; i < length; i += 1) sum += Number(d[i]) * (length + 1 - i);
        const rest = (sum * 10) % 11;
        return rest === 10 ? 0 : rest;
    };

    return checkDigit(9) === Number(d[9]) && checkDigit(10) === Number(d[10]);
}