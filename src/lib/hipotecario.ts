export interface ParametrosCredito {
    precio: number;
    piePorcentaje: number;
    tasaAnual: number;
    plazoAnios: number;
}

export interface ResultadoCredito {
    pie: number;
    montoCredito: number;
    dividendo: number;
    totalPagado: number;
    intereses: number;
    rentaSugerida: number;
}

// Parte máxima de la renta que los bancos suelen aceptar para el dividendo.
export const CARGA_FINANCIERA_MAXIMA = 0.25;

// Dividendo con cuota fija (sistema francés), sin seguros ni gastos operacionales.
export function calcularCredito({ precio, piePorcentaje, tasaAnual, plazoAnios }: ParametrosCredito): ResultadoCredito {
    const pie = precio * (piePorcentaje / 100);
    const montoCredito = precio - pie;
    const meses = plazoAnios * 12;
    const tasaMensual = tasaAnual / 100 / 12;

    const dividendo = meses === 0
        ? 0
        : tasaMensual === 0
            ? montoCredito / meses
            : montoCredito * tasaMensual / (1 - Math.pow(1 + tasaMensual, -meses));

    const totalPagado = dividendo * meses;
    return {
        pie,
        montoCredito,
        dividendo,
        totalPagado,
        intereses: totalPagado - montoCredito,
        rentaSugerida: dividendo / CARGA_FINANCIERA_MAXIMA,
    };
}

// Supuestos fijos del dividendo de las tarjetas y punto de partida de los simuladores. La tasa se cambia solo aquí.
export const SUPUESTOS_REFERENCIALES = { piePorcentaje: 20, plazoAnios: 25, tasaAnual: 4.5 } as const;

// Dividendo con los supuestos fijos, en la misma moneda del precio.
export function dividendoReferencial(precio: number): number {
    return calcularCredito({ precio, ...SUPUESTOS_REFERENCIALES }).dividendo;
}

export interface ParametrosPrecioMaximo {
    renta: number;
    ahorro: number;
    tasaAnual: number;
    plazoAnios: number;
    piePorcentajeMinimo: number;
}

// Precio más alto que se puede comprar, en la moneda de la renta y el ahorro: el ahorro más el crédito cuyo dividendo
// es el 25 % de la renta, sin que el ahorro quede bajo el pie mínimo (el banco financia como máximo el resto).
export function precioMaximo({ renta, ahorro, tasaAnual, plazoAnios, piePorcentajeMinimo }: ParametrosPrecioMaximo): number {
    const meses = plazoAnios * 12;
    const tasaMensual = tasaAnual / 100 / 12;
    const dividendo = Math.max(0, renta) * CARGA_FINANCIERA_MAXIMA;
    const credito = tasaMensual === 0
        ? dividendo * meses
        : dividendo * (1 - Math.pow(1 + tasaMensual, -meses)) / tasaMensual;
    const pie = Math.max(0, ahorro);
    return Math.min(pie + credito, pie / (piePorcentajeMinimo / 100));
}
