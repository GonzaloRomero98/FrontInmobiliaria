'use client'

import Image from "next/image";
import { agruparPlano, colorDeModelo } from "@/lib/unidades";
import { PILDORA, TONO } from "@/lib/estilos";
import { PlanoProyecto, UnidadConEstado } from "@/types/unidad";

const TEXTO_ESTADO = { LIBRE: 'libre', RESERVADA: 'reservado', VENDIDA: 'vendido', EN_ARRIENDO: 'en arriendo', ARRENDADA: 'arrendado' } as const;
const SIMBOLO_ESTADO = { LIBRE: null, RESERVADA: 'R', VENDIDA: '✕', EN_ARRIENDO: 'A', ARRENDADA: 'A✕' } as const;

// Loteo del proyecto para elegir la unidad a reservar. Solo las libres de modelos publicados se pueden elegir;
// las reservadas, vendidas y en arriendo llevan una letra o una cruz, para que el estado no dependa del color.
export default function PlanoUnidades({ plano, idModeloSolicitud, elegida, alElegir }: {
    plano: PlanoProyecto; idModeloSolicitud: string; elegida: string | null; alElegir: (u: UnidadConEstado) => void;
}) {
    const { casas, pisos } = agruparPlano(plano.unidades);
    const colores = colorDeModelo(plano.unidades.map((u) => u.modelo.id));
    const modelos = [...colores.keys()].map((id) => plano.unidades.find((u) => u.modelo.id === id)!.modelo);
    const mixto = casas.length > 0 && pisos.length > 0;

    function casilla(u: UnidadConEstado) {
        const color = colores.get(u.modelo.id)!;
        const libre = u.estado === 'LIBRE';
        const borrador = !u.modelo.activo;
        const elegible = libre && !borrador;
        const seleccionada = elegida === u.id;
        const simbolo = SIMBOLO_ESTADO[u.estado];
        const nombre = `${u.modelo.tipoVivienda === 'DEPARTAMENTO' ? 'Departamento' : 'Lote'} ${u.numero}, ${u.modelo.nombreModelo}, ${TEXTO_ESTADO[u.estado]}${borrador ? ', modelo en borrador' : ''}`;
        return (
            <li key={u.id}>
                <button type="button" aria-label={nombre} aria-pressed={elegible ? seleccionada : undefined} disabled={!elegible} onClick={() => alElegir(u)}
                    style={{ backgroundColor: color.fondo, color: color.texto }}
                    className={`flex min-h-11 min-w-11 flex-col items-center justify-center rounded-lg px-2 text-sm font-semibold leading-tight outline-offset-2 focus-visible:outline-2 focus-visible:outline-marca ${
                        seleccionada ? 'ring-4 ring-marca ring-offset-2' : ''} ${!libre ? 'opacity-40' : borrador ? 'border-2 border-dashed border-white opacity-60' : 'hover:brightness-110'
                    } ${elegible ? 'cursor-pointer' : 'cursor-not-allowed'}`}>
                    <span aria-hidden="true">{u.numero}</span>
                    {simbolo && <span aria-hidden="true" className="text-xs">{simbolo}</span>}
                </button>
            </li>
        );
    }

    const grilla = (lista: UnidadConEstado[]) => <ul className="flex flex-wrap gap-2">{lista.map(casilla)}</ul>;

    return (
        <div className="flex flex-col gap-4">
            {plano.planoUrl && (
                <figure className="flex flex-col gap-2">
                    <div className="relative aspect-video rounded-xl overflow-hidden border border-gray-200 bg-white">
                        <Image src={plano.planoUrl} alt="Plano del loteo del proyecto" fill sizes="(min-width: 1152px) 1120px, 100vw" className="object-contain" />
                    </div>
                    <figcaption className="text-sm text-gray-600">
                        <a href={plano.planoUrl} target="_blank" rel="noreferrer" className="text-acento underline">Ver en tamaño completo</a>
                    </figcaption>
                </figure>
            )}

            <ul className="flex flex-wrap gap-x-4 gap-y-2 text-sm" aria-label="Modelos del proyecto">
                {modelos.map((m) => (
                    <li key={m.id} className={`flex items-center gap-2 ${m.id === idModeloSolicitud ? 'font-semibold' : ''}`}>
                        <span aria-hidden="true" className="inline-block size-4 rounded" style={{ backgroundColor: colores.get(m.id)!.fondo }} />
                        {m.nombreModelo}{!m.activo && ' (borrador)'}
                        {m.id === idModeloSolicitud && <span className={`${PILDORA} ${TONO.neutro}`}>De esta solicitud</span>}
                    </li>
                ))}
            </ul>
            <p className="text-xs text-gray-600">R: reservada. ✕: vendida. A: en arriendo. A✕: arrendada. Solo se pueden elegir las libres de modelos publicados.</p>

            {plano.unidades.length === 0 && <p className="text-sm text-gray-500">Este proyecto todavía no tiene unidades.</p>}

            {casas.length > 0 && (
                <section className="flex flex-col gap-2" aria-label="Casas">
                    {mixto && <h3 className="text-sm font-semibold">Casas</h3>}
                    {grilla(casas)}
                </section>
            )}
            {pisos.length > 0 && (
                <section className="flex flex-col gap-2" aria-label="Departamentos">
                    {mixto && <h3 className="text-sm font-semibold">Departamentos</h3>}
                    {pisos.map((p) => (
                        <div key={p.piso ?? 'sin-piso'} className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-3">
                            <h4 className="w-32 shrink-0 text-sm text-gray-700">{p.piso === null ? 'Sin piso asignado' : `Piso ${p.piso}`}</h4>
                            {grilla(p.unidades)}
                        </div>
                    ))}
                </section>
            )}
        </div>
    );
}
