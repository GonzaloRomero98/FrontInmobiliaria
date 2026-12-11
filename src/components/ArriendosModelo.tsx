'use client'

import { ComponentProps, createContext, useContext, useRef, useState } from "react";
import FormularioContacto, { ID_SELECTOR_CASA } from "@/components/FormularioContacto";
import { formatearCLP } from "@/lib/formato";
import { BOTON_SECUNDARIO } from "@/lib/estilos";
import type { ArriendoPublico } from "@/types/modeloCasa";

// La tabla y el formulario están en columnas distintas de la ficha: comparten la casa elegida por contexto.
const CasaElegida = createContext<{ elegida: string; elegir: (id: string) => void }>({ elegida: '', elegir: () => {} });

export function CasaElegidaProvider({ children }: { children: React.ReactNode }) {
    const [elegida, elegir] = useState('');
    return <CasaElegida value={{ elegida, elegir }}>{children}</CasaElegida>;
}

// El formulario de contacto de la ficha, con las casas en arriendo del modelo para elegir.
export function ContactoModelo({ arriendos, ...resto }: Omit<ComponentProps<typeof FormularioContacto>, 'casa'> & { arriendos: ArriendoPublico[] }) {
    const { elegida, elegir } = useContext(CasaElegida);
    return <FormularioContacto {...resto} casa={{ disponibles: arriendos, elegida, elegir }} />;
}

// Igual que los locales de un strip center: "Consultar" elige la casa en el formulario y lleva el foco a su selector.
export default function ArriendosModelo({ arriendos }: { arriendos: ArriendoPublico[] }) {
    const { elegir } = useContext(CasaElegida);
    const tabla = useRef<HTMLDivElement>(null);
    const celda = "px-3 sm:px-4 py-3";

    function consultar(id: string) {
        elegir(id);
        // Se devuelve la tabla al inicio para que el número de la casa siga visible.
        if (tabla.current) tabla.current.scrollLeft = 0;
        document.getElementById(ID_SELECTOR_CASA)?.focus();
    }

    return (
        <section id="arriendo" className="flex flex-col gap-4 scroll-mt-6" aria-labelledby="titulo-arriendo">
            <h2 id="titulo-arriendo" className="text-xl font-bold">En arriendo</h2>
            {/* relative: el texto sr-only de "Consultar" queda dentro del scroll de la tabla y no ensancha la página en el celular. */}
            <div ref={tabla} className="relative overflow-x-auto rounded-2xl border border-gray-200 bg-white">
                <table className="w-full text-left text-sm sm:text-base">
                    <caption className="sr-only">Casas de este modelo en arriendo y su renta mensual</caption>
                    <thead className="bg-gray-50 text-gray-600">
                        <tr>
                            <th scope="col" className={`${celda} font-semibold`}>Casa</th>
                            <th scope="col" className={`${celda} font-semibold`}>Renta mensual</th>
                            <th scope="col" className={celda}><span className="sr-only">Consultar</span></th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200">
                        {arriendos.map((casa) => (
                            <tr key={casa.id}>
                                <th scope="row" className={`${celda} font-semibold`}>{casa.numero}</th>
                                <td className={`${celda} whitespace-nowrap`}>{formatearCLP(casa.renta)}</td>
                                <td className={`${celda} text-right`}>
                                    <button type="button" onClick={() => consultar(casa.id)} className={`${BOTON_SECUNDARIO} min-h-11 px-4`}>
                                        Consultar<span className="sr-only"> por la casa {casa.numero}</span>
                                    </button>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </section>
    );
}
