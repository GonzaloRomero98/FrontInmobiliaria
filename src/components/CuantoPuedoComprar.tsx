'use client'

import { useEffect, useState } from "react";
import Link from "next/link";
import { precioMaximo, SUPUESTOS_REFERENCIALES } from "@/lib/hipotecario";
import { formatearCLP, formatearPrecio, formatearUF, precioConDescuento } from "@/lib/formato";
import { mensajeError } from "@/lib/errores";
import { buscarModelos } from "@/services/modeloCasa.service";
import { ModeloCasa } from "@/types/modeloCasa";

const MAXIMO_SUGERENCIAS = 6;

// Precio con descuento en pesos, para comparar casas en UF y en pesos con la misma vara.
function precioEnPesos(m: ModeloCasa, valorUF: number | null): number | null {
    const precio = precioConDescuento(m);
    return m.moneda === 'CLP' ? precio : valorUF ? precio * valorUF : null;
}

export default function CuantoPuedoComprar({ valorUF }: { valorUF: number | null }) {
    const [renta, setRenta] = useState('');
    const [ahorro, setAhorro] = useState('');
    const [modelos, setModelos] = useState<ModeloCasa[] | null>(null);
    const [error, setError] = useState('');

    useEffect(() => {
        let vigente = true;
        buscarModelos({ tipoOperacion: 'VENTA' })
            .then((datos) => { if (vigente) setModelos(datos); })
            .catch((err) => { if (vigente) setError(mensajeError(err, 'No pudimos cargar las casas en venta. Intenta de nuevo más tarde.')); });
        return () => { vigente = false; };
    }, []);

    const rentaPesos = Number(renta) || 0;
    const ahorroPesos = Number(ahorro) || 0;
    const { piePorcentaje, ...supuestos } = SUPUESTOS_REFERENCIALES;
    const maximo = precioMaximo({ renta: rentaPesos, ahorro: ahorroPesos, ...supuestos, piePorcentajeMinimo: piePorcentaje });
    const limitaElAhorro = maximo > 0 && maximo >= ahorroPesos / (piePorcentaje / 100);

    const alcanzan = (modelos ?? [])
        .map((m) => ({ m, pesos: precioEnPesos(m, valorUF) }))
        .filter((x): x is { m: ModeloCasa; pesos: number } => x.m.estado !== 'VENDIDO' && x.pesos !== null && x.pesos <= maximo)
        .sort((a, b) => b.pesos - a.pesos)
        .slice(0, MAXIMO_SUGERENCIAS);

    const enlaceBuscar = valorUF
        ? `/buscar?tipoOperacion=VENTA&moneda=UF&precioMax=${Math.floor(maximo / valorUF)}`
        : `/buscar?tipoOperacion=VENTA&moneda=CLP&precioMax=${Math.floor(maximo)}`;

    return (
        <div className="flex flex-col gap-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="flex flex-col gap-1 text-sm">
                    Renta líquida mensual (pesos)
                    <input type="number" inputMode="numeric" min={0} step={10000} value={renta} placeholder="1500000"
                        onChange={(e) => setRenta(e.target.value)} className="border border-borde-campo rounded-lg px-3 py-2 min-h-11" />
                </label>
                <label className="flex flex-col gap-1 text-sm">
                    Ahorro para el pie (pesos)
                    <input type="number" inputMode="numeric" min={0} step={100000} value={ahorro} placeholder="20000000"
                        onChange={(e) => setAhorro(e.target.value)} className="border border-borde-campo rounded-lg px-3 py-2 min-h-11" />
                </label>
            </div>

            <div aria-live="polite" className="flex flex-col gap-4">
                {maximo > 0 && (
                    <div className="bg-gray-50 rounded-lg p-4 text-center">
                        <p className="text-sm text-gray-600">Podrías comprar una casa de hasta</p>
                        <p className="text-3xl font-bold">{valorUF ? formatearUF(Math.floor(maximo / valorUF)) : formatearCLP(maximo)}</p>
                        {valorUF && <p className="text-gray-700">≈ {formatearCLP(maximo)}</p>}
                        <p className="text-sm text-gray-600 mt-2">
                            {limitaElAhorro
                                ? `El límite lo pone tu ahorro: los bancos suelen pedir al menos un ${piePorcentaje} % de pie.`
                                : 'El límite lo pone tu renta: el dividendo no debería superar el 25 % de ella.'}
                        </p>
                    </div>
                )}

                {rentaPesos > 0 && ahorroPesos <= 0 && (
                    <p className="text-sm text-gray-600">Ingresa tu ahorro: los bancos suelen pedir al menos un {piePorcentaje} % de pie.</p>
                )}
                {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
                {maximo > 0 && !error && modelos === null && <p className="text-sm text-gray-600">Buscando casas que te alcanzan…</p>}
                {maximo > 0 && modelos !== null && (
                    alcanzan.length > 0 ? (
                        <div className="flex flex-col gap-2">
                            <h4 className="font-semibold">Casas que te alcanzan</h4>
                            <ul className="flex flex-col gap-1">
                                {alcanzan.map(({ m }) => (
                                    <li key={m.id}>
                                        <Link href={`/modelosCasa/${m.id}`} className="flex justify-between gap-3 min-h-11 items-center rounded-lg px-3 hover:bg-acento-suave">
                                            <span>{m.nombreModelo} <span className="text-gray-600">· {m.proyecto?.nombre}</span></span>
                                            <span className="font-medium whitespace-nowrap">{formatearPrecio(precioConDescuento(m), m.moneda)}</span>
                                        </Link>
                                    </li>
                                ))}
                            </ul>
                            <Link href={enlaceBuscar} className="text-sm font-medium text-acento hover:underline">Ver todas en el buscador</Link>
                        </div>
                    ) : (
                        <p className="text-sm text-gray-600">Por ahora no hay casas en venta dentro de ese monto.</p>
                    )
                )}
            </div>

            <p className="text-xs text-gray-500 leading-relaxed">
                Cálculo referencial con {SUPUESTOS_REFERENCIALES.plazoAnios} años de plazo y tasa de {String(SUPUESTOS_REFERENCIALES.tasaAnual).replace('.', ',')} %,
                sin seguros ni gastos operacionales. Tu banco hace la evaluación final.
            </p>
        </div>
    );
}
