'use client'

import Image from "next/image";
import { useRef, useState } from "react";
import FormularioContacto, { ID_SELECTOR_LOCAL } from "@/components/FormularioContacto";
import { formatearNumero, formatearPrecio } from "@/lib/formato";
import { BOTON_SECUNDARIO, PILDORA, TONO } from "@/lib/estilos";
import { ETIQUETA_ESTADO_LOCAL, Local, Proyecto } from "@/types/proyecto";

// El plano es solo una imagen: la lista es la que dice qué local está disponible.
// "Consultar" elige ese local en el formulario de abajo y lleva el foco a su selector.
export default function LocalesStripCenter({ proyecto, locales }: { proyecto: Proyecto; locales: Local[] }) {
    const [elegido, setElegido] = useState('');
    const tabla = useRef<HTMLDivElement>(null);
    const disponibles = locales.filter((l) => l.estado === 'DISPONIBLE');
    const celda = "px-3 sm:px-4 py-3";

    function consultar(id: string) {
        setElegido(id);
        // En el celular la tabla se desplaza de lado hasta el botón tocado; se devuelve al inicio para que el número del local siga visible.
        if (tabla.current) tabla.current.scrollLeft = 0;
        document.getElementById(ID_SELECTOR_LOCAL)?.focus();
    }

    return (
        <section id="locales" className="flex flex-col gap-4 scroll-mt-6">
            <h2 className="text-2xl font-bold">Locales</h2>
            {proyecto.planoUrl && (
                <figure className="flex flex-col gap-2">
                    <div className="relative aspect-video rounded-2xl overflow-hidden border border-gray-200 bg-white">
                        <Image src={proyecto.planoUrl} alt={`Plano de locales de ${proyecto.nombre}`} fill
                            sizes="(min-width: 1152px) 1120px, 100vw" className="object-contain" />
                    </div>
                    <figcaption className="text-sm text-gray-600">
                        Los números del plano son los de la lista.{' '}
                        <a href={proyecto.planoUrl} target="_blank" rel="noreferrer" className="text-acento underline">Ver el plano en tamaño completo</a>
                    </figcaption>
                </figure>
            )}
            {locales.length === 0 ? (
                <p className="text-gray-500">Todavía no hay locales publicados en este strip center.</p>
            ) : (
                // relative: el texto sr-only de "Consultar" queda dentro del scroll de la tabla y no ensancha la página en el celular.
                <div ref={tabla} className="relative overflow-x-auto rounded-2xl border border-gray-200 bg-white">
                    <table className="w-full text-left text-sm sm:text-base">
                        <caption className="sr-only">Locales de {proyecto.nombre}: superficie, renta mensual y estado</caption>
                        <thead className="bg-gray-50 text-gray-600">
                            <tr>
                                <th scope="col" className={`${celda} font-semibold`}>Local</th>
                                <th scope="col" className={`${celda} font-semibold`}>Superficie</th>
                                <th scope="col" className={`${celda} font-semibold`}>Renta mensual</th>
                                <th scope="col" className={`${celda} font-semibold`}>Estado</th>
                                <th scope="col" className={celda}><span className="sr-only">Consultar</span></th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-200">
                            {locales.map((local) => (
                                <tr key={local.id}>
                                    <th scope="row" className={`${celda} font-semibold`}>{local.numero}</th>
                                    <td className={`${celda} whitespace-nowrap`}>{formatearNumero(local.superficie)} m²</td>
                                    <td className={`${celda} whitespace-nowrap`}>{formatearPrecio(local.renta, local.moneda)}</td>
                                    <td className={celda}>
                                        <span className={`${PILDORA} ${local.estado === 'DISPONIBLE' ? TONO.exito : TONO.neutro}`}>
                                            {ETIQUETA_ESTADO_LOCAL[local.estado]}
                                        </span>
                                    </td>
                                    <td className={`${celda} text-right`}>
                                        {local.estado === 'DISPONIBLE' && (
                                            <button type="button" onClick={() => consultar(local.id)} className={`${BOTON_SECUNDARIO} min-h-11 px-4`}>
                                                Consultar<span className="sr-only"> por el local {local.numero}</span>
                                            </button>
                                        )}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
            {disponibles.length > 0 ? (
                <div id="consulta" className="max-w-xl mt-4 scroll-mt-6">
                    <FormularioContacto local={{ disponibles, elegido, elegir: setElegido }} />
                </div>
            ) : locales.length > 0 && (
                <p className="text-gray-600">Todos los locales están arrendados. Si quieres que te avisemos cuando se libere uno, escríbenos por WhatsApp.</p>
            )}
        </section>
    );
}
