'use client'

import { useCallback, useEffect, useMemo, useState } from "react";
import { isAxiosError } from "axios";
import { SelectorUbicacion } from "@/components/mapas";
import AvisoCercania, { confirmarSiDuplicado, DISTANCIA_DUPLICADO_M, guardarConfirmandoCercania, proyectosCercanos, RADIO_ENTORNO_M, useProyectosEnMapa } from "@/components/admin/AvisoCercania";
import { useDireccionDelMapa } from "@/components/admin/useDireccionDelMapa";
import TextoBoton from "@/components/TextoBoton";
import { avisar } from "@/components/Dialogos";
import { actualizarEntorno, actualizarProyecto, getEntorno } from "@/services/proyecto.service";
import { Proyecto } from "@/types/proyecto";
import { CATEGORIAS_ENTORNO, CategoriaEntorno, EntornoProyecto } from "@/types/entorno";
import { SUPERFICIE, PANEL_PRIMARIO, PANEL_SECUNDARIO, NORMAL, COMPACTO, CAMPO_PANEL } from "@/lib/estilos";

const ESPERA_ENTORNO_MS = 5000;
const INTENTOS_ENTORNO = 12;

function ResumenEntorno({ datos }: { datos: EntornoProyecto }) {
    return (
        <div className="text-sm text-gray-700">
            <p className="flex flex-wrap gap-x-4 gap-y-1">
                {(Object.keys(CATEGORIAS_ENTORNO) as CategoriaEntorno[]).map((c) => (
                    <span key={c}>{CATEGORIAS_ENTORNO[c].etiqueta}: <strong>{datos.entorno.resumen[c]}</strong></span>
                ))}
            </p>
            <p className="text-xs text-gray-500 mt-1">Actualizado el {new Date(datos.actualizadoEn).toLocaleString('es-CL')}</p>
        </div>
    );
}

export default function FormularioUbicacion({ proyecto, onGuardado }: { proyecto: Proyecto; onGuardado: (p: Proyecto) => void }) {
    const [direccion, setDireccion] = useState(proyecto.direccion ?? '');
    const [latitud, setLatitud] = useState<number | null>(proyecto.latitud);
    const [longitud, setLongitud] = useState<number | null>(proyecto.longitud);
    const [guardando, setGuardando] = useState(false);
    const [mensaje, setMensaje] = useState<{ tipo: 'ok' | 'error'; texto: string } | null>(null);

    const [entorno, setEntorno] = useState<EntornoProyecto | null>(null);
    const [calculando, setCalculando] = useState(false);

    const { buscando: buscandoDireccion, aviso: avisoDireccion, buscar: buscarDireccion } = useDireccionDelMapa(setDireccion);

    const otrosProyectos = useProyectosEnMapa(proyecto.id);
    const cercanos = useMemo(() => proyectosCercanos(latitud, longitud, otrosProyectos), [latitud, longitud, otrosProyectos]);

    useEffect(() => {
        getEntorno(proyecto.id).then(setEntorno).catch(() => setEntorno(null));
    }, [proyecto.id]);

    // Al cambiar la ubicación el backend calcula el entorno en segundo plano, así que se consulta hasta que esté listo.
    const esperarEntorno = useCallback(async () => {
        setCalculando(true);
        for (let i = 0; i < INTENTOS_ENTORNO; i++) {
            await new Promise((r) => setTimeout(r, ESPERA_ENTORNO_MS));
            const datos = await getEntorno(proyecto.id).catch(() => null);
            if (datos) {
                setEntorno(datos);
                setCalculando(false);
                return;
            }
        }
        setCalculando(false);
        setMensaje({ tipo: 'error', texto: 'OpenStreetMap está tardando en responder. Usa "Actualizar entorno" en unos minutos.' });
    }, [proyecto.id]);

    async function guardar() {
        setMensaje(null);
        const cambiaUbicacion = latitud !== proyecto.latitud || longitud !== proyecto.longitud;
        if (cambiaUbicacion && !(await confirmarSiDuplicado(cercanos))) return;
        const yaConfirmado = cambiaUbicacion && cercanos.some((p) => p.distancia < DISTANCIA_DUPLICADO_M);
        setGuardando(true);
        try {
            const actualizado = await guardarConfirmandoCercania((confirmarCercania) => actualizarProyecto(proyecto.id, {
                direccion: direccion.trim() || undefined,
                ...(latitud !== null && longitud !== null && { latitud, longitud }),
                ...(confirmarCercania && { confirmarCercania }),
            }), yaConfirmado);
            if (!actualizado) {
                setMensaje({ tipo: 'error', texto: 'No se guardó la ubicación' });
                return;
            }
            onGuardado({ ...proyecto, ...actualizado });
            avisar('Ubicación guardada');
            if (cambiaUbicacion && latitud !== null) {
                setEntorno(null);
                void esperarEntorno();
            }
        } catch {
            setMensaje({ tipo: 'error', texto: 'No se pudo guardar la ubicación' });
        } finally {
            setGuardando(false);
        }
    }

    async function recalcular() {
        setMensaje(null);
        setCalculando(true);
        try {
            setEntorno(await actualizarEntorno(proyecto.id));
        } catch (error) {
            const texto = isAxiosError(error) && error.response?.status === 503
                ? 'OpenStreetMap no está disponible ahora, intenta en unos minutos'
                : 'No se pudo actualizar el entorno';
            setMensaje({ tipo: 'error', texto });
        } finally {
            setCalculando(false);
        }
    }

    function coordenada(valor: string, min: number, max: number): number | null {
        const n = Number(valor);
        return valor === '' || Number.isNaN(n) || n < min || n > max ? null : Number(n.toFixed(6));
    }

    return (
        <section className={`${SUPERFICIE} flex flex-col gap-4 p-5`}>
            <div>
                <h2 className="text-xl font-semibold">Ubicación</h2>
                <p className="text-sm text-gray-500">Haz clic en el mapa en la ubicación del proyecto. Con ella se completa la dirección y se calculan los servicios cercanos.</p>
            </div>

            <div className="flex flex-col gap-1">
                <label className="flex flex-col gap-1 text-sm">
                    Dirección
                    <input value={direccion} onChange={(e) => setDireccion(e.target.value)} maxLength={200}
                        placeholder="Se completa al hacer clic en el mapa" className={`${CAMPO_PANEL} w-full`} />
                </label>
                {(buscandoDireccion || avisoDireccion) && (
                    <p role="status" className={`text-xs ${avisoDireccion ? 'text-amber-700' : 'text-gray-500'}`}>
                        {buscandoDireccion ? 'Buscando la dirección…' : avisoDireccion}
                    </p>
                )}
            </div>

            <SelectorUbicacion latitud={latitud} longitud={longitud}
                onCambio={(lat, lng) => { setLatitud(lat); setLongitud(lng); void buscarDireccion(lat, lng); }}
                otros={otrosProyectos} radioOtros={RADIO_ENTORNO_M} />
            {otrosProyectos.length > 0 && <p className="text-xs text-gray-500">En gris, los demás proyectos y su radio de {RADIO_ENTORNO_M / 1000} km.</p>}
            <AvisoCercania cercanos={cercanos} />

            <div className="grid grid-cols-2 gap-3">
                <label className="flex flex-col gap-1 text-sm">
                    Latitud
                    <input type="number" step="0.000001" value={latitud ?? ''} onChange={(e) => setLatitud(coordenada(e.target.value, -90, 90))}
                        className={CAMPO_PANEL} />
                </label>
                <label className="flex flex-col gap-1 text-sm">
                    Longitud
                    <input type="number" step="0.000001" value={longitud ?? ''} onChange={(e) => setLongitud(coordenada(e.target.value, -180, 180))}
                        className={CAMPO_PANEL} />
                </label>
            </div>

            <button type="button" onClick={guardar} disabled={guardando}
                className={`${PANEL_PRIMARIO} ${NORMAL}`}>
                <TextoBoton ocupado={guardando} texto="Guardar ubicación" textoOcupado="Guardando…" />
            </button>

            {mensaje && <p role={mensaje.tipo === 'ok' ? 'status' : 'alert'} className={`text-sm ${mensaje.tipo === 'ok' ? 'text-green-700' : 'text-red-600'}`}>{mensaje.texto}</p>}

            {proyecto.latitud !== null && (
                <div className="flex flex-col gap-2 pt-3 border-t">
                    <div className="flex items-center justify-between gap-3">
                        <h3 className="font-medium">Entorno (OpenStreetMap)</h3>
                        <button type="button" onClick={recalcular} disabled={calculando}
                            className={`${PANEL_SECUNDARIO} ${COMPACTO}`}>
                            {calculando ? 'Calculando...' : 'Actualizar entorno'}
                        </button>
                    </div>
                    {entorno ? <ResumenEntorno datos={entorno} /> : (
                        <p className="text-sm text-gray-500">{calculando ? 'Consultando servicios cercanos...' : 'Aún no se calcula el entorno.'}</p>
                    )}
                </div>
            )}
        </section>
    );
}
