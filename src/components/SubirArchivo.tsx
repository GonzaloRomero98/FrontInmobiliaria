'use client'

import { useRef, useState } from "react"
import { Box, TriangleAlert } from "lucide-react";
import ZonaSubida, { FilaArchivo, MensajeError } from "./ZonaSubida";
import { avisosModelo3d, revisarArchivoModelo3d } from "@/lib/glb";

const tamañoMaximo = 100*1024*1024;

interface SubidaModelo3dProps{
    archivoSeleccionado:(archivo:File | null) => void;
    progreso?:number;
    subiendo?:boolean;
}

export default function SubidaModelo3d({archivoSeleccionado, progreso = 0, subiendo = false}:SubidaModelo3dProps){
    const inputRef = useRef<HTMLInputElement>(null);
    const [archivo, setArchivo] = useState<File | null>(null);
    const [error, setError] = useState<string | null>(null);
    // Junto al archivo revisado, para no mostrar los avisos de uno anterior si la persona cambia rápido.
    const [revision, setRevision] = useState<{ archivo: File; avisos: string[] } | null>(null);

    const quitar = () => {
        setArchivo(null);
        archivoSeleccionado(null);
    };

    const elegir = (nuevo: File) => {
        setError(null);

        const extension = nuevo.name.split('.').pop()?.toLowerCase();

        if(extension !== 'glb' && extension !== 'gltf'){
            setError(`El archivo debe ser .glb o .gltf${extension && extension !== nuevo.name.toLowerCase() ? ` (elegiste un .${extension})` : ''}`);
            quitar();
            return;
        }

        if(nuevo.size > tamañoMaximo){
            setError('El modelo 3D no debe superar los 100 MB');
            quitar();
            return;
        }

        setArchivo(nuevo);
        archivoSeleccionado(nuevo);
        // Los avisos no bloquean: un modelo sin entrada o pesado igual se puede subir.
        revisarArchivoModelo3d(nuevo).catch(() => null).then((analisis) => setRevision({
            archivo: nuevo,
            avisos: analisis ? avisosModelo3d(analisis, nuevo.size) : ['No se pudo leer el modelo para revisarlo. Ábrelo en Blender y vuelve a exportarlo como .glb.'],
        }));
    };

    return(
        <div className="flex flex-col gap-2">
            <input
                ref={inputRef}
                type="file"
                accept=".glb,.gltf"
                onChange={(e) => {
                    const nuevo = e.target.files?.[0];
                    e.target.value = '';
                    if (nuevo) elegir(nuevo);
                }}
                disabled={subiendo}
                className="hidden"
            />
            {archivo ? (
                <div className="border border-gray-200 rounded-xl bg-white">
                    <FilaArchivo archivo={archivo} deshabilitado={subiendo} onCambiar={() => inputRef.current?.click()} onQuitar={quitar}>
                        <span className="size-12 shrink-0 rounded-lg bg-marca/10 text-marca flex items-center justify-center">
                            <Box className="size-6" aria-hidden />
                        </span>
                    </FilaArchivo>
                    {subiendo && (
                        <div className="px-3 pb-3 flex flex-col gap-1.5">
                            <span className="text-xs font-medium text-marca">Subiendo modelo 3D… {Math.round(progreso)} %</span>
                            <div className="w-full h-1.5 rounded-full bg-marca/10 overflow-hidden">
                                <div className="h-full origin-left bg-marca transition-transform duration-300 ease-out motion-reduce:transition-none" style={{transform:`scaleX(${progreso / 100})`}} />
                            </div>
                        </div>
                    )}
                </div>
            ) : (
                <ZonaSubida
                    icono={Box}
                    queSubir="el modelo 3D"
                    ayuda="GLB o GLTF · máx. 100 MB"
                    error={error !== null}
                    deshabilitado={subiendo}
                    onElegir={() => inputRef.current?.click()}
                    onSoltar={elegir}
                />
            )}
            {archivo && revision?.archivo === archivo && revision.avisos.length > 0 && (
                <ul role="status" className="flex flex-col gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
                    {revision.avisos.map((aviso) => (
                        <li key={aviso} className="flex gap-1.5"><TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />{aviso}</li>
                    ))}
                </ul>
            )}
            {error && <MensajeError>{error}</MensajeError>}
        </div>
    )
}
