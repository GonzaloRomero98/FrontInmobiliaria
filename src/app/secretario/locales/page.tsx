'use client'

import Link from "next/link";
import { useEffect, useState } from "react";
import { avisar, confirmar } from "@/components/Dialogos";
import { CargandoLista, Vacio } from "@/components/panel/Tablero";
import { cambiarEstadoLocal, getLocales, LocalPanel } from "@/services/proyecto.service";
import { ETIQUETA_ESTADO_LOCAL } from "@/types/proyecto";
import { mensajeError } from "@/lib/errores";
import { formatearNumero, formatearPrecio } from "@/lib/formato";
import { COMPACTO, PANEL_EXITO, PANEL_PAGINA, PANEL_SECUNDARIO, PILDORA, SUPERFICIE, TONO } from "@/lib/estilos";

// El ejecutivo marca un local arrendado cuando el arriendo se cierra fuera del sistema, o lo vuelve a dejar disponible.
export default function LocalesPanel() {
    const [locales, setLocales] = useState<LocalPanel[] | null>(null);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        getLocales().then(setLocales).catch(() => setError('No se pudieron cargar los locales'));
    }, []);

    async function cambiar(local: LocalPanel) {
        const arrendar = local.estado === 'DISPONIBLE';
        const estado = arrendar ? 'ARRENDADO' : 'DISPONIBLE';
        const confirmado = await confirmar({
            titulo: arrendar ? `Marcar arrendado el local ${local.numero}` : `Volver a disponible el local ${local.numero}`,
            mensaje: arrendar
                ? `La página de ${local.proyecto.nombre} lo mostrará como arrendado y ya no recibirá consultas.`
                : `La página de ${local.proyecto.nombre} lo mostrará disponible y se podrá volver a consultar.`,
            boton: arrendar ? 'Marcar arrendado' : 'Volver a disponible',
            accion: async () => {
                try {
                    await cambiarEstadoLocal(local.id, estado);
                } catch (err) {
                    return mensajeError(err, 'No se pudo cambiar el estado del local');
                }
            },
        });
        if (confirmado === null) return;
        setLocales((lista) => lista?.map((l) => l.id === local.id ? { ...l, estado } : l) ?? null);
        avisar(`Local ${local.numero} de ${local.proyecto.nombre}: ${ETIQUETA_ESTADO_LOCAL[estado].toLowerCase()}.`);
    }

    // La API los entrega ordenados por strip center y número; se agrupan en ese orden.
    const grupos = new Map<string, LocalPanel[]>();
    for (const l of locales ?? []) grupos.set(l.proyecto.id, [...(grupos.get(l.proyecto.id) ?? []), l]);

    return (
        <main className={`${PANEL_PAGINA} flex flex-col gap-6`}>
            <div>
                <h1 className="text-2xl font-bold">Locales</h1>
                <p className="text-sm text-gray-600 mt-1">
                    Cuando un arriendo se cierre, marca el local como arrendado: la página del strip center lo mostrará así y no recibirá más consultas.
                </p>
            </div>

            {error && <p role="alert" className="text-red-700">{error}</p>}
            {!error && locales === null && <CargandoLista filas={3} etiqueta="Cargando locales" />}
            {locales?.length === 0 && <Vacio texto="Todavía no hay locales. Los agrega el administrador en cada strip center." />}

            {[...grupos.values()].map((lista) => {
                const { proyecto } = lista[0];
                return (
                    <section key={proyecto.id} className={`${SUPERFICIE} p-5 flex flex-col gap-3`} aria-labelledby={`strip-${proyecto.id}`}>
                        <div className="flex flex-wrap items-center gap-2">
                            <h2 id={`strip-${proyecto.id}`} className="font-semibold text-lg">{proyecto.nombre}</h2>
                            {!proyecto.activo && <span className={`${PILDORA} ${TONO.neutro}`}>No publicado</span>}
                            {proyecto.activo && <Link href={`/proyectos/${proyecto.id}`} target="_blank" className="text-sm text-acento underline">Ver página</Link>}
                        </div>
                        <ul className="divide-y divide-gray-100">
                            {lista.map((local) => (
                                <li key={local.id} className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4 py-3 first:pt-0 last:pb-0">
                                    <div className="min-w-0 sm:flex-1">
                                        <p className="font-semibold">Local {local.numero}</p>
                                        <p className="text-sm text-gray-600">{formatearNumero(local.superficie)} m² · {formatearPrecio(local.renta, local.moneda)} al mes</p>
                                    </div>
                                    <span className={`${PILDORA} ${local.estado === 'DISPONIBLE' ? TONO.exito : TONO.neutro} self-start sm:self-center`}>
                                        {ETIQUETA_ESTADO_LOCAL[local.estado]}
                                    </span>
                                    <button type="button" onClick={() => cambiar(local)}
                                        className={`${local.estado === 'DISPONIBLE' ? PANEL_SECUNDARIO : PANEL_EXITO} ${COMPACTO} self-start sm:self-center`}
                                        aria-label={`${local.estado === 'DISPONIBLE' ? 'Marcar arrendado' : 'Volver a disponible'} el local ${local.numero} de ${proyecto.nombre}`}>
                                        {local.estado === 'DISPONIBLE' ? 'Marcar arrendado' : 'Volver a disponible'}
                                    </button>
                                </li>
                            ))}
                        </ul>
                    </section>
                );
            })}
        </main>
    );
}
