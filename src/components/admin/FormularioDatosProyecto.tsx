'use client'

import { useState } from "react";
import SubidaImagen from "@/components/SubidaImagen";
import TextoBoton from "@/components/TextoBoton";
import { avisar } from "@/components/Dialogos";
import { actualizarProyecto } from "@/services/proyecto.service";
import { obtenerUrlSubida, subirArchivo } from "@/services/s3.service";
import { ETIQUETA_ETAPA, EtapaProyecto, Proyecto } from "@/types/proyecto";
import { SUPERFICIE, PANEL_PRIMARIO, NORMAL, CAMPO_PANEL } from "@/lib/estilos";

export default function FormularioDatosProyecto({ proyecto, onGuardado }: { proyecto: Proyecto; onGuardado: (p: Proyecto) => void }) {
    const [nombre, setNombre] = useState(proyecto.nombre);
    const [descripcion, setDescripcion] = useState(proyecto.descripcion ?? '');
    const [etapa, setEtapa] = useState<string>(proyecto.etapa ?? '');
    const [fechaEntrega, setFechaEntrega] = useState(proyecto.fechaEntrega ?? '');
    const [portada, setPortada] = useState<File | null>(null);
    const [plano, setPlano] = useState<File | null>(null);
    const [quitarPlano, setQuitarPlano] = useState(false);
    const [progreso, setProgreso] = useState(0);
    const [guardando, setGuardando] = useState(false);
    const [mensaje, setMensaje] = useState<{ tipo: 'ok' | 'error'; texto: string } | null>(null);

    async function guardar() {
        if (!nombre.trim()) {
            setMensaje({ tipo: 'error', texto: 'El nombre es obligatorio' });
            return;
        }
        setMensaje(null);
        setGuardando(true);
        try {
            const subir = async (archivo: File | null) => {
                if (!archivo) return undefined;
                const { uploadUrl, publicUrl, contentType } = await obtenerUrlSubida(archivo, 'proyectos');
                await subirArchivo(archivo, uploadUrl, contentType, setProgreso);
                return publicUrl;
            };
            const imagenPortada = await subir(portada);
            const planoUrl = await subir(plano);
            const actualizado = await actualizarProyecto(proyecto.id, {
                nombre: nombre.trim(),
                descripcion: descripcion.trim(),
                // Un strip center no tiene etapa ni entrega.
                ...(!proyecto.esStripCenter && {
                    etapa: (etapa || null) as EtapaProyecto | null,
                    fechaEntrega: fechaEntrega || null,
                }),
                ...(imagenPortada && { imagenPortada }),
                ...(quitarPlano ? { planoUrl: null } : planoUrl && { planoUrl }),
            });
            onGuardado({ ...proyecto, ...actualizado });
            setQuitarPlano(false);
            setPlano(null);
            avisar('Datos guardados');
        } catch {
            setMensaje({ tipo: 'error', texto: 'No se pudieron guardar los datos' });
        } finally {
            setGuardando(false);
        }
    }

    return (
        <section className={`${SUPERFICIE} flex flex-col gap-4 p-5`}>
            <h2 className="text-xl font-semibold">Datos del proyecto</h2>

            <label className="flex flex-col gap-1 text-sm">
                Nombre
                <input value={nombre} onChange={(e) => setNombre(e.target.value)} required maxLength={150} className={CAMPO_PANEL} />
            </label>

            <label className="flex flex-col gap-1 text-sm">
                Descripción
                <textarea value={descripcion} onChange={(e) => setDescripcion(e.target.value)} rows={4} className={CAMPO_PANEL} />
            </label>

            {!proyecto.esStripCenter && (
            <div className="grid grid-cols-2 gap-2">
                <label className="flex flex-col gap-1 text-sm">
                    Etapa
                    <select value={etapa} onChange={(e) => setEtapa(e.target.value)} className={`${CAMPO_PANEL} w-full`}>
                        <option value="">Sin informar</option>
                        {Object.entries(ETIQUETA_ETAPA).map(([valor, etiqueta]) => (
                            <option key={valor} value={valor}>{etiqueta}</option>
                        ))}
                    </select>
                </label>
                <label className="flex flex-col gap-1 text-sm">
                    Fecha de entrega (opcional)
                    <input type="date" value={fechaEntrega} onChange={(e) => setFechaEntrega(e.target.value)} className={`${CAMPO_PANEL} w-full`} />
                </label>
            </div>
            )}

            <div className="flex flex-col gap-2 text-sm">
                Imagen de portada (elige una solo si quieres reemplazarla)
                {proyecto.imagenPortada && !portada && (
                    <img src={proyecto.imagenPortada} alt="Portada actual" className="w-40 h-24 object-cover rounded-lg border" />
                )}
                <SubidaImagen archivoSeleccionado={setPortada} progreso={progreso} subiendo={guardando && portada !== null} />
            </div>

            <div className="flex flex-col gap-2 text-sm">
                {proyecto.esStripCenter ? 'Plano de locales (imagen con los locales numerados' : 'Plano del loteo (imagen con los lotes numerados'}{proyecto.planoUrl ? '; elige una solo si quieres reemplazarla)' : ')'}
                {proyecto.planoUrl && !plano && !quitarPlano && (
                    <img src={proyecto.planoUrl} alt="Plano actual" className="w-40 h-24 object-contain rounded-lg border bg-white" />
                )}
                {proyecto.planoUrl && (
                    <label className="flex items-center gap-2 min-h-11">
                        <input type="checkbox" checked={quitarPlano} onChange={(e) => { setQuitarPlano(e.target.checked); setPlano(null); }} className="w-4 h-4" />
                        Quitar el plano actual
                    </label>
                )}
                {!quitarPlano && <SubidaImagen archivoSeleccionado={setPlano} progreso={progreso} subiendo={guardando && plano !== null} />}
            </div>

            <button type="button" onClick={guardar} disabled={guardando}
                className={`${PANEL_PRIMARIO} ${NORMAL}`}>
                <TextoBoton ocupado={guardando} texto="Guardar datos" textoOcupado="Guardando…" />
            </button>

            {mensaje && <p role={mensaje.tipo === 'ok' ? 'status' : 'alert'} className={`text-sm ${mensaje.tipo === 'ok' ? 'text-green-700' : 'text-red-600'}`}>{mensaje.texto}</p>}
        </section>
    );
}
