import { test } from "node:test";
import assert from "node:assert/strict";
import { agruparPlano, colorDeModelo, rentaDeTexto } from "./unidades.ts";
import { COLOR_NEUTRO, COLORES_PROYECTO } from "../components/mapas/simbolos.ts";
import type { UnidadConEstado } from "../types/unidad.ts";

// Se corre con "npm test" (usa el test runner que trae Node, sin dependencias extra).
const unidad = (numero: string, tipoVivienda: string, piso: number | null = null, idModelo = 'm1'): UnidadConEstado => ({
    id: `${tipoVivienda}-${numero}`, numero, piso, estado: 'LIBRE', renta: null,
    modelo: { id: idModelo, nombreModelo: 'Modelo', tipoVivienda, activo: true },
});

test('casas en orden natural y pisos de mayor a menor con "sin piso" al final', () => {
    const { casas, pisos } = agruparPlano([
        unidad('10', 'CASA'), unidad('2', 'CASA'),
        unidad('101', 'DEPARTAMENTO', 1), unidad('S-1', 'DEPARTAMENTO', null), unidad('301', 'DEPARTAMENTO', 3), unidad('102', 'DEPARTAMENTO', 1),
    ]);
    assert.deepEqual(casas.map((u) => u.numero), ['2', '10']);
    assert.deepEqual(pisos.map((p) => p.piso), [3, 1, null]);
    assert.deepEqual(pisos[1].unidades.map((u) => u.numero), ['101', '102']);
});

test('sin deptos no hay pisos y sin casas no hay casas', () => {
    assert.deepEqual(agruparPlano([unidad('1', 'CASA')]).pisos, []);
    assert.deepEqual(agruparPlano([unidad('101', 'DEPARTAMENTO', 1)]).casas, []);
});

test('un modelo de colores por orden de aparición y el quinto es gris neutro', () => {
    const colores = colorDeModelo(['a', 'b', 'a', 'c', 'd', 'e']);
    assert.equal(colores.get('a'), COLORES_PROYECTO[0]);
    assert.equal(colores.get('b'), COLORES_PROYECTO[1]);
    assert.equal(colores.get('d'), COLORES_PROYECTO[3]);
    assert.equal(colores.get('e'), COLOR_NEUTRO);
    assert.equal(colores.size, 5);
});

test('la renta son pesos enteros entre 1 y 100.000.000, con o sin puntos de miles', () => {
    assert.equal(rentaDeTexto('450000'), 450000);
    assert.equal(rentaDeTexto(' $450.000 '), 450000);
    assert.equal(rentaDeTexto('100000000'), 100000000);
    for (const malo of ['', '0', '100000001', '450,5', '-3', 'abc']) assert.equal(rentaDeTexto(malo), null, malo);
});
