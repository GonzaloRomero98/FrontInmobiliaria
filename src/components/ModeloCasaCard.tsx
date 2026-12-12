import { ETIQUETA_ESTADO, imagenesModelo, ModeloCasa } from "@/types/modeloCasa";
import Image from "next/image";
import { ArrowRight, House, Images } from "lucide-react";
import Link from "next/link";
import BotonComparar from "./BotonComparar";
import { equivalencia, formatearCLP, formatearNumero, formatearPrecio, formatearUF, plural, precioConDescuento, textoQuedan, textosBeneficios } from "@/lib/formato";
import { dividendoReferencial, SUPUESTOS_REFERENCIALES } from "@/lib/hipotecario";
import { BOTON_TARJETA, ETIQUETA_FOTO, TARJETA } from "@/lib/estilos";

export default function ModeloCasaCard({modelo, valorUF = null}:{modelo:ModeloCasa; valorUF?: number | null}){
    const cantidadFotos = imagenesModelo(modelo).length;
    const enVenta = modelo.tipoOperacion === 'VENTA';
    const precio = precioConDescuento(modelo);
    const otraMoneda = equivalencia(precio, modelo.moneda, valorUF);
    // En pesos, como lo muestran las inmobiliarias; en UF solo si no hay valor del día.
    const dividendoUF = enVenta ? dividendoReferencial(precio) : null;
    const dividendo = dividendoUF === null ? null
        : modelo.moneda === 'CLP' ? formatearCLP(dividendoUF)
        : valorUF ? formatearCLP(dividendoUF * valorUF) : formatearUF(dividendoUF);
    const beneficios = enVenta ? textosBeneficios(modelo) : [];
    const foto = modelo.imgPrincipal ?? modelo.proyecto.imagenPortada;
    const idTitulo = `modelo-${modelo.id}-titulo`;
    return(
        // El anillo de foco va en la tarjeta: con overflow-hidden, el contorno del enlace quedaría recortado.
        <div className={`relative ${TARJETA} has-[>a:focus-visible]:ring-2 has-[>a:focus-visible]:ring-acento has-[>a:focus-visible]:ring-offset-2`}>
            <BotonComparar idModelo={modelo.id} />
            <Link href={`/modelosCasa/${modelo.id}`} aria-labelledby={idTitulo} className="flex flex-col flex-1 focus-visible:outline-none">
                <div className="relative w-full aspect-[16/10] bg-gray-100">
                    {foto ? (
                        <Image src={foto} alt="" fill sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw" className="object-cover"/>
                    ) : (
                        <div className="absolute inset-0 flex items-center justify-center text-gray-400">
                            <House className="w-10 h-10" aria-hidden="true" />
                        </div>
                    )}

                    <span className={`absolute top-3 left-3 ${ETIQUETA_FOTO} bg-white/95 text-marca`}>{modelo.tipoOperacion === 'VENTA' ? 'Venta' : 'Arriendo'}</span>
                    {modelo.estado && modelo.estado !== 'DISPONIBLE' && (
                        <span className={`absolute bottom-3 left-3 ${ETIQUETA_FOTO} ${modelo.estado === 'VENDIDO' ? 'bg-gray-700 text-white' : 'bg-amber-400 text-amber-950'}`}>
                            {ETIQUETA_ESTADO[modelo.estado]}
                        </span>
                    )}
                    {cantidadFotos > 1 && (
                        <span className={`absolute bottom-3 right-3 ${ETIQUETA_FOTO} bg-white/95 text-marca`}>
                            <Images className="w-3.5 h-3.5" aria-hidden="true" /> {cantidadFotos} fotos
                        </span>
                    )}
                </div>

                <div className="flex flex-col flex-1 gap-3 p-5">
                    <div>
                        <h3 id={idTitulo} className="font-semibold text-lg leading-snug line-clamp-2">{modelo.nombreModelo}</h3>
                        <p className="mt-1 text-sm text-gray-600">{modelo.proyecto.nombre} · {modelo.proyecto.ciudad.nombre}</p>
                    </div>

                    <div>
                        {modelo.descuentoPct ? (
                            <p className="text-sm text-gray-600">
                                <span className="sr-only">Precio de lista: </span>
                                <s>{formatearPrecio(modelo.precio, modelo.moneda)}</s>
                            </p>
                        ) : null}
                        <p>
                            {modelo.descuentoPct ? <span className="sr-only">Precio con descuento: </span> : null}
                            <span className="font-titulo text-xl font-bold text-acento">{formatearPrecio(precio, modelo.moneda)}</span>
                            {otraMoneda && <span className="block text-sm text-gray-600">≈ {otraMoneda}</span>}
                        </p>
                        {dividendo !== null && (
                            <p className="mt-1 text-sm text-gray-700">
                                Dividendo estimado <strong className="font-semibold">{dividendo}</strong> al mes
                                <span className="block text-xs text-gray-600">Referencial: {SUPUESTOS_REFERENCIALES.piePorcentaje} % de pie, {SUPUESTOS_REFERENCIALES.plazoAnios} años, tasa {formatearNumero(SUPUESTOS_REFERENCIALES.tasaAnual)} %</span>
                            </p>
                        )}
                    </div>

                    {beneficios.length > 0 && (
                        <ul className="flex flex-wrap gap-1.5" aria-label="Beneficios">
                            {beneficios.map((b) => (
                                <li key={b} className="rounded-full bg-acento-suave px-2.5 py-1 text-xs font-semibold text-acento">{b}</li>
                            ))}
                        </ul>
                    )}

                    <div>
                        <p className="flex flex-wrap gap-x-3 text-sm text-gray-700">
                            <span>{modelo.dormitorios} dorm.</span>
                            <span>{plural(modelo.banos, 'baño', 'baños')}</span>
                            <span>{formatearNumero(modelo.superficieConstruida)} m²</span>
                        </p>
                        {modelo.estado === 'DISPONIBLE' && <p className="text-sm text-gray-600 mt-1">{textoQuedan(modelo)}</p>}
                        {modelo.arriendos.length > 0 && (
                            <p className="text-sm text-gray-600 mt-1">También en arriendo desde {formatearCLP(Math.min(...modelo.arriendos.map((a) => a.renta)))} al mes</p>
                        )}
                    </div>

                    <span className={BOTON_TARJETA}>
                        Ver modelo
                        <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" aria-hidden="true" />
                    </span>
                </div>
            </Link>
        </div>
    );
}
