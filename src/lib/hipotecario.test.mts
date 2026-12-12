import { test } from "node:test";
import assert from "node:assert/strict";
import { calcularCredito, CARGA_FINANCIERA_MAXIMA, dividendoReferencial, precioMaximo, SUPUESTOS_REFERENCIALES } from "./hipotecario.ts";

const base = { tasaAnual: 4.5, plazoAnios: 25, piePorcentajeMinimo: 20 };

test('con ahorro de sobra, el límite es el dividendo: el crédito resultante cuesta el 25 % de la renta', () => {
    const renta = 2_000_000;
    const ahorro = 60_000_000;
    const precio = precioMaximo({ renta, ahorro, ...base });
    const { dividendo } = calcularCredito({ precio, piePorcentaje: ahorro / precio * 100, tasaAnual: 4.5, plazoAnios: 25 });
    assert.ok(Math.abs(dividendo - renta * CARGA_FINANCIERA_MAXIMA) < 1);
});

test('con poco ahorro, el límite es el pie mínimo: ahorro ÷ 20 %', () => {
    assert.equal(precioMaximo({ renta: 5_000_000, ahorro: 10_000_000, ...base }), 50_000_000);
});

test('sin ahorro no alcanza para nada; sin renta, solo el ahorro', () => {
    assert.equal(precioMaximo({ renta: 2_000_000, ahorro: 0, ...base }), 0);
    assert.equal(precioMaximo({ renta: 0, ahorro: 5_000_000, ...base }), 5_000_000);
});

test('tasa 0: el crédito es el dividendo por los meses', () => {
    assert.equal(precioMaximo({ renta: 1_000_000, ahorro: 100_000_000, tasaAnual: 0, plazoAnios: 10, piePorcentajeMinimo: 20 }), 100_000_000 + 250_000 * 120);
});

test('dividendo referencial: 20 % de pie, 25 años y la tasa fija', () => {
    assert.equal(dividendoReferencial(3000), calcularCredito({ precio: 3000, ...SUPUESTOS_REFERENCIALES }).dividendo);
    assert.ok(Math.abs(dividendoReferencial(3000) - 13.34) < 0.01);
});
