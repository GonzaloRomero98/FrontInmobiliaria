import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import FiltrosBusqueda from "@/components/FiltrosBusqueda";
import { EsqueletoTarjeta, Linea } from "@/components/Esqueleto";
import ModeloCasaCard from "@/components/ModeloCasaCard";
import { buscarModelos } from "@/services/modeloCasa.service";
import { getProyectos } from "@/services/proyecto.service";
import { obtenerValorUF } from "@/lib/uf";
import { FiltrosBusqueda as Filtros, ModeloCasa } from "@/types/modeloCasa";

export const metadata: Metadata = {
    title: "Buscar propiedades",
    description: "Filtra casas y departamentos por precio, comuna, dormitorios, baños y superficie.",
};

const CLAVES: (keyof Filtros)[] = [
    'tipoOperacion', 'id_region', 'id_ciudad', 'tipoVivienda', 'moneda', 'precioMin', 'precioMax',
    'dormitorios', 'banos', 'superficieMin', 'mascotas', 'orden',
];

// Solo se envían al backend los filtros conocidos y con valor. El formato lo valida el backend.
function leerFiltros(params: Record<string, string | string[] | undefined>): Filtros {
    const filtros: Record<string, string> = {};
    for (const clave of CLAVES) {
        const valor = params[clave];
        if (typeof valor === 'string' && valor.trim()) filtros[clave] = valor.trim();
    }
    return filtros as Filtros;
}

export default async function Buscar({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
    const filtros = leerFiltros(await searchParams);
    const clave = JSON.stringify(filtros);

    return (
        <main className="max-w-6xl mx-auto px-4 py-10 flex flex-col gap-6">
            <h1 className="text-3xl font-bold">Buscar propiedades</h1>

            {/* La key reinicia el formulario cuando la URL cambia con atrás o adelante. */}
            <FiltrosBusqueda key={clave} iniciales={filtros} />

            {/* Los filtros quedan a la vista y solo los resultados pasan a esqueleto.
                Con la key, cada búsqueda nueva muestra el esqueleto en vez de dejar los resultados anteriores. */}
            <Suspense key={clave} fallback={<CargandoResultados />}>
                <Resultados filtros={filtros} />
            </Suspense>
        </main>
    );
}

function CargandoResultados() {
    return (
        <div role="status" className="flex flex-col gap-6">
            <span className="sr-only">Buscando propiedades…</span>
            <Linea className="h-4 my-1 w-52" />
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {Array.from({ length: 6 }, (_, i) => <EsqueletoTarjeta key={i} />)}
            </div>
        </div>
    );
}

async function Resultados({ filtros }: { filtros: Filtros }) {
    let modelos: ModeloCasa[] = [];
    let error = false;
    // Si la UF falla, las tarjetas se muestran igual pero sin el precio en pesos.
    const ufPromesa = obtenerValorUF().catch(() => null);
    // Los locales no son modelos y no salen en esta búsqueda: al buscar arriendos se enlazan aparte.
    const hayLocalesPromesa = filtros.tipoOperacion === 'ARRIENDO'
        ? getProyectos().then((ps) => ps.some((p) => p.esStripCenter)).catch(() => false)
        : Promise.resolve(false);
    try {
        modelos = await buscarModelos(filtros);
    } catch {
        error = true;
    }
    const [uf, hayLocales] = await Promise.all([ufPromesa, hayLocalesPromesa]);

    if (error) {
        return <p role="alert" className="text-red-600">No pudimos aplicar esos filtros. Revisa los valores e inténtalo de nuevo.</p>;
    }
    return (
        <>
            <h2 className="sr-only">Resultados</h2>
            <p role="status" className="text-gray-600">
                {modelos.length === 0
                    ? 'No hay propiedades con esos filtros. Prueba ampliando el rango de precio o la ubicación.'
                    : `${modelos.length} ${modelos.length === 1 ? 'propiedad encontrada' : 'propiedades encontradas'}`}
            </p>
            {hayLocales && (
                <p className="text-sm text-gray-700">
                    ¿Buscas un local comercial? <Link href="/#locales" className="font-medium text-marca underline">Ver locales en arriendo</Link>
                </p>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {modelos.map((modelo) => (
                    <ModeloCasaCard key={modelo.id} modelo={modelo} valorUF={uf?.valor ?? null} />
                ))}
            </div>
        </>
    );
}
