import { colorProyecto, type ColorPunto } from "../components/mapas/simbolos.ts";
import type { UnidadConEstado } from "../types/unidad.ts";

// Orden natural: el lote 2 va antes que el 10.
const porNumero = (a: UnidadConEstado, b: UnidadConEstado) => a.numero.localeCompare(b.numero, 'es', { numeric: true });

// Las casas van en una grilla y los departamentos en filas por piso, del más alto al más bajo ("sin piso" al final).
export function agruparPlano(unidades: UnidadConEstado[]): { casas: UnidadConEstado[]; pisos: { piso: number | null; unidades: UnidadConEstado[] }[] } {
    const ordenadas = [...unidades].sort(porNumero);
    const casas = ordenadas.filter((u) => u.modelo.tipoVivienda !== 'DEPARTAMENTO');
    const pisos: { piso: number | null; unidades: UnidadConEstado[] }[] = [];
    for (const u of ordenadas.filter((u) => u.modelo.tipoVivienda === 'DEPARTAMENTO')) {
        const fila = pisos.find((p) => p.piso === u.piso);
        if (fila) fila.unidades.push(u); else pisos.push({ piso: u.piso, unidades: [u] });
    }
    pisos.sort((a, b) => (a.piso === null ? 1 : b.piso === null ? -1 : b.piso - a.piso));
    return { casas, pisos };
}

// Un color por modelo según el orden en que aparece; del quinto en adelante, gris neutro.
export function colorDeModelo(idsModelo: string[]): Map<string, ColorPunto> {
    const colores = new Map<string, ColorPunto>();
    for (const id of idsModelo) {
        if (!colores.has(id)) colores.set(id, colorProyecto(colores.size));
    }
    return colores;
}

// Pesos enteros, con las mismas cotas que FijarArriendoDto del backend. Acepta "450.000" o "$ 450000".
export function rentaDeTexto(texto: string): number | null {
    const limpio = texto.replace(/[\s.$]/g, '');
    if (!/^\d+$/.test(limpio)) return null;
    const renta = Number(limpio);
    return renta >= 1 && renta <= 100_000_000 ? renta : null;
}
