'use client'

import Link from "next/link";
import { usePathname } from "next/navigation";
import { MAXIMO_COMPARAR, useComparador } from "@/lib/comparador";

export default function BarraComparador() {
    const { ids, reemplazar } = useComparador();
    const ruta = usePathname();

    if (ids.length === 0 || ruta.startsWith('/comparar') || ruta.startsWith('/admin') || ruta.startsWith('/secretario') || ruta.startsWith('/propietario')) {
        return null;
    }

    // En la ficha de un modelo, en el celular, sube para no tapar la barra de contacto.
    const sobreBarraContacto = /^\/modelosCasa\/[^/]+$/.test(ruta);

    return (
        <div className={`fixed inset-x-0 z-50 px-4 pointer-events-none ${sobreBarraContacto ? 'bottom-24 lg:bottom-4' : 'bottom-4'}`}>
            <div className="pointer-events-auto max-w-md mx-auto flex items-center justify-between gap-3 bg-marca text-white rounded-full pl-5 pr-2 py-1 shadow-xl">
                <span role="status" className="text-sm">
                    {/* Texto corto para que quepa en una línea a 360 px; el lector de pantalla oye "modelos" igual. */}
                    {ids.length} de {MAXIMO_COMPARAR}<span className="sr-only"> modelos</span> para comparar
                </span>
                <div className="flex items-center gap-1">
                    <button type="button" onClick={() => reemplazar([])} className="min-h-11 px-3 text-sm text-gray-300 hover:text-white">
                        Limpiar
                    </button>
                    {ids.length < 2 ? (
                        // Con menos de 2 modelos no hay nada que comparar: sin enlace real, el teclado no puede llegar a /comparar.
                        <span role="link" aria-disabled="true" className="inline-flex items-center min-h-11 text-sm font-medium rounded-full px-4 bg-gray-600 cursor-not-allowed">
                            Comparar
                        </span>
                    ) : (
                        <Link href={`/comparar?ids=${ids.join(',')}`} className="inline-flex items-center min-h-11 text-sm font-medium rounded-full px-4 bg-white text-marca">
                            Comparar
                        </Link>
                    )}
                </div>
            </div>
        </div>
    );
}
