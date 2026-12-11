import { test } from "node:test";
import assert from "node:assert/strict";
import { textoQuedan, unidadesDisponibles } from "./formato.ts";

// Se corre con "npm test".
const modelo = { tipoVivienda: 'CASA' as const, unidades: 10, unidadesReservadas: 0, unidadesVendidas: 9, unidadesArriendo: 1 };
const arriendos = [{ id: 'u9', numero: '9', renta: 450000 }];

test('las casas en arriendo no cuentan como disponibles a la venta', () => {
    assert.equal(unidadesDisponibles({ ...modelo, unidadesVendidas: 5, unidadesReservadas: 2 }), 2);
});

test('sin casas a la venta pero con arriendos publicados dice "Sin casas a la venta"', () => {
    assert.equal(textoQuedan({ ...modelo, arriendos }), 'Sin casas a la venta');
});

test('sin arriendos publicados y 0 a la venta sigue diciendo "Quedan 0 casas"', () => {
    assert.equal(textoQuedan({ ...modelo, arriendos: [] }), 'Quedan 0 casas');
});

test('con casas a la venta y arriendos dice cuántas quedan sin contar las de arriendo', () => {
    assert.equal(textoQuedan({ ...modelo, unidadesVendidas: 8, arriendos }), 'Queda 1 casa');
});
