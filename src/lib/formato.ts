import type { ModeloCasa, Moneda } from "@/types/modeloCasa";

const numero = new Intl.NumberFormat('es-CL', { maximumFractionDigits: 2 });
const pesos = new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP', maximumFractionDigits: 0 });

export function formatearUF(valor: number): string {
    return `${numero.format(valor)} UF`;
}

export function formatearCLP(valor: number): string {
    return pesos.format(valor);
}

export function formatearPrecio(precio: number, moneda: Moneda): string {
    return moneda === 'UF' ? formatearUF(Number(precio)) : formatearCLP(Number(precio));
}

export function formatearNumero(valor: number, decimales = 2): string {
    return new Intl.NumberFormat('es-CL', { maximumFractionDigits: decimales }).format(valor);
}

export function formatearDistancia(metros: number): string {
    return metros < 1000 ? `${Math.round(metros / 10) * 10} m` : `${formatearNumero(metros / 1000, 1)} km`;
}

export function equivalencia(precio: number, moneda: Moneda, valorUF: number | null): string | null {
    if (!valorUF) return null;
    return moneda === 'UF' ? formatearCLP(precio * valorUF) : formatearUF(precio / valorUF);
}

// Precio que paga el comprador: el de lista menos el descuento. Mismo cálculo que precioFinal del backend.
export function precioConDescuento(m: Pick<ModeloCasa, 'precio' | 'descuentoPct'>): number {
    return Number(m.precio) * (1 - (m.descuentoPct ?? 0) / 100);
}

// Precio con descuento en UF. Los precios en pesos se convierten con la UF del día; sin ese valor, null.
export function precioFinalUF(m: Pick<ModeloCasa, 'precio' | 'descuentoPct' | 'moneda'>, valorUF: number | null): number | null {
    const precio = precioConDescuento(m);
    return m.moneda === 'UF' ? precio : valorUF ? precio / valorUF : null;
}

// Beneficios de la venta como textos cortos para chips, en el orden en que los muestran las inmobiliarias.
export function textosBeneficios(m: Pick<ModeloCasa, 'descuentoPct' | 'pieCuotas' | 'prestamoPiePct' | 'bono'>): string[] {
    return [
        m.descuentoPct ? `${formatearNumero(m.descuentoPct)} % de descuento aplicado` : null,
        m.pieCuotas ? `Pie en ${plural(m.pieCuotas, 'cuota', 'cuotas')}` : null,
        m.prestamoPiePct ? `Préstamo para el pie hasta ${formatearNumero(m.prestamoPiePct)} %` : null,
        m.bono,
    ].filter((t): t is string => !!t);
}

// Precio desde en UF: el menor de los modelos en venta que no están vendidos, con su descuento.
// Los precios en pesos se convierten con la UF del día; sin ese valor se omiten.
export function precioDesdeUF(modelos: Pick<ModeloCasa, 'tipoOperacion' | 'estado' | 'precio' | 'moneda' | 'descuentoPct'>[], valorUF: number | null): number | null {
    const precios = modelos
        .filter((m) => m.tipoOperacion === 'VENTA' && m.estado !== 'VENDIDO')
        .map((m) => precioFinalUF(m, valorUF))
        .filter((p): p is number => p !== null);
    return precios.length ? Math.min(...precios) : null;
}

export function formatearFechaHora(iso: string): string {
    return new Date(iso).toLocaleString('es-CL', { timeZone: 'America/Santiago', dateStyle: 'medium', timeStyle: 'short', hourCycle: 'h23' });
}

export function plural(cantidad: number, singular: string, plural: string): string {
    return `${cantidad} ${cantidad === 1 ? singular : plural}`;
}

// Misma regla que el backend: celular chileno guardado como +569XXXXXXXX.
export const CELULAR_VALIDO = /^\+569\d{8}$/;
export const MENSAJE_CELULAR = 'Ingresa un celular chileno válido, ej.: +56 9 1234 5678';

// Misma regla que el backend (ContrasenaSegura), para el atributo pattern de los campos de contraseña.
export const PATRON_CONTRASENA = '(?=.*[a-z])(?=.*[A-Z])(?=.*\\d).{10,}';
export const REGLA_CONTRASENA = 'Mínimo 10 caracteres, con mayúscula, minúscula y número.';
export function normalizarCelular(valor: string): string {
    const digitos = valor.replace(/\D/g, '');
    if (/^569\d{8}$/.test(digitos)) return '+' + digitos;
    if (/^9\d{8}$/.test(digitos)) return '+56' + digitos;
    return valor.trim();
}

// Misma regla que el backend (modules/reserva/rut.ts).
export function normalizarRut(valor: string): string {
    const limpio = valor.replace(/[.\s-]/g, '').toUpperCase();
    return limpio.length < 2 ? limpio : `${limpio.slice(0, -1)}-${limpio.slice(-1)}`;
}

// Valida el dígito verificador con módulo 11.
export function rutValido(rut: string): boolean {
    const partes = /^(\d{7,8})-([\dK])$/.exec(rut);
    if (!partes) return false;
    let suma = 0;
    let factor = 2;
    for (const digito of [...partes[1]].reverse()) {
        suma += Number(digito) * factor;
        factor = factor === 7 ? 2 : factor + 1;
    }
    const resto = 11 - (suma % 11);
    return (resto === 11 ? '0' : resto === 10 ? 'K' : String(resto)) === partes[2];
}

type Unidades = Pick<ModeloCasa, 'unidades' | 'unidadesReservadas' | 'unidadesVendidas' | 'unidadesArriendo'>;

// Una casa en arriendo no está a la venta, así que no cuenta como disponible.
export function unidadesDisponibles(m: Unidades): number {
    return m.unidades - m.unidadesReservadas - m.unidadesVendidas - m.unidadesArriendo;
}

export function textoQuedan(m: Unidades & Pick<ModeloCasa, 'tipoVivienda' | 'arriendos'>): string {
    const n = unidadesDisponibles(m);
    if (n <= 0 && m.arriendos.length > 0) return 'Sin casas a la venta';
    const texto = m.tipoVivienda === 'DEPARTAMENTO' ? plural(n, 'departamento', 'departamentos') : plural(n, 'casa', 'casas');
    return `${n === 1 ? 'Queda' : 'Quedan'} ${texto}`;
}

export function numeroWhatsApp(celular: string): string {
    const digitos = celular.replace(/\D/g, '');
    return /^9\d{8}$/.test(digitos) ? `56${digitos}` : digitos;
}

// local: número del local de strip center consultado (entonces proyecto es el strip center).
export function enlaceWhatsApp(c: { nombre: string; celular: string; modelo?: string | null; proyecto?: string | null; local?: string | null; visitaPreferida?: string | null }): string {
    const modelo = c.local ? ` por el local ${c.local} de ${c.proyecto}` : c.modelo ? ` por el modelo ${c.modelo} del proyecto ${c.proyecto}` : '';
    const visita = c.visitaPreferida ? ` Pediste visitar la sala de ventas el ${formatearFechaHora(c.visitaPreferida)}.` : '';
    return `https://wa.me/${numeroWhatsApp(c.celular)}?text=${encodeURIComponent(`Hola ${c.nombre}, te escribimos por tu consulta${modelo}.${visita}`)}`;
}
