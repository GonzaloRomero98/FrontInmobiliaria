import { test } from "node:test";
import assert from "node:assert/strict";
import { precioConDescuento, precioDesdeUF, precioFinalUF, textoQuedan, textosBeneficios, unidadesDisponibles } from "./formato.ts";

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

test('precio con descuento y en UF', () => {
    assert.equal(precioConDescuento({ precio: 3200, descuentoPct: 5 }), 3040);
    assert.equal(precioConDescuento({ precio: 3200, descuentoPct: null }), 3200);
    assert.equal(precioFinalUF({ precio: 80_000_000, descuentoPct: 10, moneda: 'CLP' }, 40_000), 1800);
    assert.equal(precioFinalUF({ precio: 80_000_000, descuentoPct: null, moneda: 'CLP' }, null), null);
});

test('precio desde: usa el precio con descuento', () => {
    const venta = { tipoOperacion: 'VENTA' as const, estado: 'DISPONIBLE' as const, moneda: 'UF' as const };
    assert.equal(precioDesdeUF([{ ...venta, precio: 3000, descuentoPct: null }, { ...venta, precio: 3100, descuentoPct: 5 }], null), 2945);
});

test('beneficios como textos, sin los que faltan', () => {
    assert.deepEqual(textosBeneficios({ descuentoPct: 5, pieCuotas: 36, prestamoPiePct: 20, bono: 'Bono pie' }),
        ['5 % de descuento aplicado', 'Pie en 36 cuotas', 'Préstamo para el pie hasta 20 %', 'Bono pie']);
    assert.deepEqual(textosBeneficios({ descuentoPct: null, pieCuotas: 1, prestamoPiePct: null, bono: null }), ['Pie en 1 cuota']);
});
