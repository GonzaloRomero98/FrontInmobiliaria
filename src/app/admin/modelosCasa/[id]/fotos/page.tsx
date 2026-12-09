'use client'

import Link from "next/link";
import { CargandoLista } from "@/components/panel/Tablero";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import SubidaGaleria from "@/components/SubidaGaleria";
import { agregarFotoModelo, eliminarFotoModelo, getModeloAdminById, ordenarFotosModelo } from "@/services/modeloCasa.service";
import { obtenerUrlSubida, subirArchivo } from "@/services/s3.service";
import { ModeloCasa } from "@/types/modeloCasa";
import { PANEL_PAGINA, SUPERFICIE, PANEL_PRIMARIO, PANEL_SECUNDARIO, PANEL_PELIGRO, NORMAL, COMPACTO } from "@/lib/estilos";

export default function FotosModeloCasa(){
    const { id } = useParams<{ id: string }>();
    const [modelo, setModelo] = useState<ModeloCasa | null>(null);
    const [archivos, setArchivos] = useState<File[]>([]);
    const [subiendo, setSubiendo] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);
    // Al cambiar la key se vacía el selector de archivos después de subir.
    const [versionSelector, setVersionSelector] = useState(0);
    const [porEliminar, setPorEliminar] = useState<string | null>(null);

    const cargar = useCallback(()=>
        getModeloAdminById(id).then(setModelo).catch(()=> setError('No se pudo cargar el modelo')), [id]);

    useEffect(()=>{ cargar(); },[cargar]);

    async function subirFotos(){
        setError(null);
        try{
            for(const [i, archivo] of archivos.entries()){
                setSubiendo(`Subiendo ${i + 1} de ${archivos.length}…`);
                const {uploadUrl, publicUrl, contentType} = await obtenerUrlSubida(archivo, 'modelosImagenes');
                await subirArchivo(archivo, uploadUrl, contentType);
                await agregarFotoModelo(id, {urlImagen: publicUrl});
            }
            setArchivos([]);
            setVersionSelector((v) => v + 1);
        }catch{
            setError('No se pudieron subir todas las fotos');
        }finally{
            setSubiendo(null);
            cargar();
        }
    }

    async function eliminar(fotoId:string){
        setPorEliminar(null);
        try{
            await eliminarFotoModelo(id, fotoId);
            setModelo((m) => m && {...m, fotos: m.fotos.filter((f) => f.id !== fotoId)});
        }catch{
            setError('No se pudo eliminar la foto');
        }
    }

    // El orden cambia en pantalla de inmediato y luego se guarda. Si falla, se vuelve al orden anterior.
    async function mover(i:number, delta:-1 | 1){
        if(!modelo) return;
        const anterior = modelo.fotos;
        const fotos = [...anterior];
        [fotos[i], fotos[i + delta]] = [fotos[i + delta], fotos[i]];
        setError(null);
        setModelo({...modelo, fotos});
        try{
            await ordenarFotosModelo(id, fotos.map((f) => f.id));
        }catch{
            setModelo((m) => m && {...m, fotos: anterior});
            setError('No se pudo guardar el nuevo orden');
        }
    }

    if (!modelo) return <main className={PANEL_PAGINA}><Link href="/admin/modelosCasa" className="text-sm text-gray-600 hover:underline">← Modelos de casa</Link><div className="mt-4">{error ? <p role="alert" className="text-red-700">{error}</p> : <CargandoLista filas={2} alto="h-40" etiqueta="Cargando las fotos" />}</div></main>;

    return(
        <main className={`${PANEL_PAGINA} flex flex-col gap-6`}>
            <div>
                <Link href="/admin/modelosCasa" className="text-sm text-gray-500 hover:underline">← Modelos de casa</Link>
                <h1 className="text-2xl font-bold">Fotos de {modelo.nombreModelo}</h1>
            </div>

            {modelo.fotos.length === 0 ? (
                <p className="text-gray-500">Este modelo aún no tiene fotos en la galería.</p>
            ) : (
                <>
                <p className="text-sm text-gray-500">
                    Este es el orden del carrusel de la ficha pública. La foto principal del modelo siempre va primero, antes de estas.
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                    {modelo.fotos.map((foto, i) => (
                        <div key={foto.id} className="flex flex-col gap-1">
                            <img src={foto.urlImagen} alt={`Foto ${i + 1} de ${modelo.nombreModelo}`} className="w-full h-32 object-cover rounded-lg border" />
                            <div className="flex flex-wrap items-center gap-1">
                                <button type="button" onClick={() => mover(i, -1)} disabled={i === 0} aria-label={`Mover foto ${i + 1} hacia atrás`}
                                    className={`${PANEL_SECUNDARIO} px-2.5 py-1 text-sm`}>←</button>
                                <button type="button" onClick={() => mover(i, 1)} disabled={i === modelo.fotos.length - 1} aria-label={`Mover foto ${i + 1} hacia adelante`}
                                    className={`${PANEL_SECUNDARIO} px-2.5 py-1 text-sm`}>→</button>
                                <span className="text-xs text-gray-500 mx-1">{i + 1}</span>
                                {porEliminar === foto.id ? (
                                    <span className="ml-auto flex items-center gap-2 text-sm">
                                        ¿Eliminar?
                                        <button type="button" onClick={() => eliminar(foto.id)} aria-label={`Eliminar la foto ${i + 1}`}
                                            className={`${PANEL_PELIGRO} ${COMPACTO}`}>Eliminar</button>
                                        <button type="button" onClick={() => setPorEliminar(null)} autoFocus className={`${PANEL_SECUNDARIO} ${COMPACTO}`}>Cancelar</button>
                                    </span>
                                ) : (
                                    <button type="button" onClick={() => setPorEliminar(foto.id)} aria-label={`Eliminar la foto ${i + 1}`}
                                        className={`${PANEL_PELIGRO} ${COMPACTO} ml-auto`}>
                                        Eliminar
                                    </button>
                                )}
                            </div>
                        </div>
                    ))}
                </div>
                </>
            )}

            <section className={`${SUPERFICIE} p-5 flex flex-col gap-3`}>
                <h2 className="font-semibold">Agregar fotos</h2>
                <SubidaGaleria key={versionSelector} archivosSeleccionados={setArchivos} disabled={subiendo !== null} />
                {error && <p role="alert" className="text-red-700 text-sm">{error}</p>}
                <button
                    type="button"
                    onClick={subirFotos}
                    disabled={archivos.length === 0 || subiendo !== null}
                    className={`${PANEL_PRIMARIO} ${NORMAL} self-start`}
                >
                    {subiendo ?? `Subir ${archivos.length || ''} foto${archivos.length === 1 ? '' : 's'}`}
                </button>
            </section>
        </main>
    )
}
