'use client'

import { useState } from "react";
import { calcularCredito, CARGA_FINANCIERA_MAXIMA, SUPUESTOS_REFERENCIALES } from "@/lib/hipotecario";
import { formatearCLP, formatearUF } from "@/lib/formato";
import { Moneda } from "@/types/modeloCasa";
import CuantoPuedoComprar from "./CuantoPuedoComprar";

interface SimuladorDividendoProps {
    precio: number;
    moneda: Moneda;
    valorUF: number | null;
}

const PLAZOS = [15, 20, 25, 30];

const PESTANAS = [['precio', 'Desde el precio'], ['presupuesto', '¿Cuánto puedo comprar?']] as const;

export default function SimuladorDividendo(props: SimuladorDividendoProps) {
    const [pestana, setPestana] = useState<(typeof PESTANAS)[number][0]>('precio');

    return (
        <section className="p-4 border rounded-xl flex flex-col gap-4" aria-labelledby="titulo-simulador">
            <h3 id="titulo-simulador" className="font-semibold text-lg">Simula tu crédito</h3>
            <div className="grid grid-cols-2 gap-1 rounded-xl bg-gray-100 p-1" role="group" aria-label="Tipo de simulación">
                {PESTANAS.map(([id, texto]) => (
                    <button key={id} type="button" aria-pressed={pestana === id} onClick={() => setPestana(id)}
                        className={`min-h-11 rounded-lg px-2 text-sm font-medium ${pestana === id ? 'bg-white shadow-sm text-marca' : 'text-gray-700 hover:text-marca'}`}>
                        {texto}
                    </button>
                ))}
            </div>
            {pestana === 'precio' ? <DesdeElPrecio {...props} /> : <CuantoPuedoComprar valorUF={props.valorUF} />}
        </section>
    );
}

function DesdeElPrecio({ precio, moneda, valorUF }: SimuladorDividendoProps) {
    const [pie, setPie] = useState<number>(SUPUESTOS_REFERENCIALES.piePorcentaje);
    const [tasa, setTasa] = useState<number>(SUPUESTOS_REFERENCIALES.tasaAnual);
    const [plazo, setPlazo] = useState<number>(SUPUESTOS_REFERENCIALES.plazoAnios);

    const resultado = calcularCredito({ precio, piePorcentaje: pie, tasaAnual: tasa, plazoAnios: plazo });

    function monto(valor: number) {
        if (moneda === 'UF') {
            return (
                <>
                    <span>{formatearUF(valor)}</span>
                    {valorUF && <span className="block text-xs text-gray-500">≈ {formatearCLP(valor * valorUF)}</span>}
                </>
            );
        }
        return <span>{formatearCLP(valor)}</span>;
    }

    return (
        <div className="flex flex-col gap-4">
            <label className="flex flex-col gap-1 text-sm">
                <span className="flex justify-between"><span>Pie</span><strong>{pie}%</strong></span>
                <input type="range" min={10} max={50} step={5} value={pie} onChange={(e) => setPie(Number(e.target.value))} />
            </label>

            <div className="grid grid-cols-2 gap-3">
                <label className="flex flex-col gap-1 text-sm">
                    Tasa anual
                    <span className="relative">
                        <input
                            type="number" min={0} max={20} step={0.1} value={tasa}
                            onChange={(e) => setTasa(Math.min(20, Math.max(0, Number(e.target.value) || 0)))}
                            className="min-h-11 border border-borde-campo rounded-lg bg-white pl-3 pr-8 py-2 w-full text-base"
                        />
                        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 pointer-events-none">%</span>
                    </span>
                </label>
                <label className="flex flex-col gap-1 text-sm">
                    Plazo
                    <select value={plazo} onChange={(e) => setPlazo(Number(e.target.value))} className="min-h-11 border border-borde-campo rounded-lg bg-white px-3 py-2 text-base">
                        {PLAZOS.map((p) => <option key={p} value={p}>{p} años</option>)}
                    </select>
                </label>
            </div>

            <div className="bg-gray-50 rounded-lg p-4 text-center">
                <p className="text-sm text-gray-600">Dividendo mensual estimado</p>
                <p className="text-3xl font-bold">
                    {moneda === 'UF' ? formatearUF(resultado.dividendo) : formatearCLP(resultado.dividendo)}
                </p>
                {moneda === 'UF' && valorUF && (
                    <p className="text-gray-700">≈ {formatearCLP(resultado.dividendo * valorUF)} al valor actual de la UF</p>
                )}
            </div>

            <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
                <div><dt className="text-gray-500">Pie</dt><dd className="font-medium">{monto(resultado.pie)}</dd></div>
                <div><dt className="text-gray-500">Crédito</dt><dd className="font-medium">{monto(resultado.montoCredito)}</dd></div>
                <div><dt className="text-gray-500">Intereses totales</dt><dd className="font-medium">{monto(resultado.intereses)}</dd></div>
                <div>
                    <dt className="text-gray-500">Renta líquida sugerida</dt>
                    <dd className="font-medium">{monto(resultado.rentaSugerida)}</dd>
                </div>
            </dl>

            <p className="text-xs text-gray-500 leading-relaxed">
                Cálculo referencial con cuota fija. No incluye seguros de desgravamen e incendio ni gastos operacionales.
                La renta sugerida supone que el dividendo no supera el {CARGA_FINANCIERA_MAXIMA * 100}% de tus ingresos,
                criterio habitual de los bancos. Consulta la tasa vigente y tu evaluación con tu banco.
            </p>
        </div>
    );
}
