'use client';

import { BOTON_PRIMARIO, NORMAL, PANEL_PRIMARIO } from "@/lib/estilos";
import { useEffect, useRef, useState } from "react";
import { registrarEventoModelo } from "@/services/metricas.service";
import { useMovimientoReducido } from "@/lib/movimiento";
import { CargandoVisor } from "./Esqueleto";

// model-viewer encuadra toda la caja del modelo; con un terreno grande la casa queda diminuta, así que se parte más cerca.
export const CAMARA_POR_DEFECTO = '20deg 72deg 90%';

export interface Vista3d { camara: string; objetivo: string }

// Lo que model-viewer agrega al elemento y se usa aquí.
type ElementoVisor = HTMLElement & {
    getCameraOrbit(): { theta: number; phi: number; radius: number };
    getCameraTarget(): { x: number; y: number; z: number };
    getFieldOfView(): number;
};

// Sin notación científica ni "-0", para que la API acepte el texto.
const numero = (valor: number, decimales: number) => String(Number(valor.toFixed(decimales)) || 0);

interface Visor3DProps {
    idModelo:string;
    modeloUrl:string;
    titulo:string;
    altura?:number | string;
    rotarAutomatico?:boolean;
    botonArGrande?:boolean;
    // Imagen que se ve mientras baja el modelo, así la ficha nunca queda vacía.
    poster?:string;
    // Vista inicial guardada por el admin: camera-orbit con el field-of-view opcional al final, y camera-target.
    camara?:string | null;
    objetivo?:string | null;
    // Si se pasa, el botón de RA llama a esta función en vez de abrir la RA de model-viewer.
    alEntrarAr?:() => void;
    // Solo en el panel: sin RA y con un botón que entrega la vista actual.
    alUsarVista?:(vista:Vista3d) => void;
}

export default function Visor3D({idModelo, modeloUrl, titulo, altura = 500, rotarAutomatico = true, botonArGrande = false, poster, camara, objetivo, alEntrarAr, alUsarVista}:Visor3DProps){
    const visor = useRef<ElementoVisor>(null);
    const sinMovimiento = useMovimientoReducido();
    const [error, setError] = useState(false);
    const [cargado, setCargado] = useState(false);
    const [progreso, setProgreso] = useState(0);
    // model-viewer guarda el error en caché por URL, así que el reintento agrega un parámetro que S3 ignora.
    const [intento, setIntento] = useState(0);
    const src = intento ? `${modeloUrl}${modeloUrl.includes('?') ? '&' : '?'}reintento=${intento}` : modeloUrl;
    const conRa = !alUsarVista;
    // El zoom de model-viewer también cierra el campo de visión, así que la vista lo guarda como cuarto valor.
    const [orbita, campoVision] = camara ? [camara.split(' ').slice(0, 3).join(' '), camara.split(' ')[3]] : [CAMARA_POR_DEFECTO];

    useEffect(()=>{
        // Si no baja el código del visor, se muestra el error en vez de dejar el esqueleto para siempre.
        import('@google/model-viewer').catch(() => setError(true));
    },[]);

    useEffect(()=>{
        const el = visor.current;
        const alFallar = () => setError(true);
        const alCargar = () => setCargado(true);
        const alAvanzar = (e: Event) => setProgreso((e as CustomEvent<{ totalProgress: number }>).detail.totalProgress);
        el?.addEventListener('error', alFallar);
        el?.addEventListener('load', alCargar);
        el?.addEventListener('progress', alAvanzar);
        return () => {
            el?.removeEventListener('error', alFallar);
            el?.removeEventListener('load', alCargar);
            el?.removeEventListener('progress', alAvanzar);
        };
    },[]);

    function reintentar(){
        setError(false);
        setCargado(false);
        setProgreso(0);
        setIntento((i) => i + 1);
    }

    function usarVista(){
        const el = visor.current;
        if (!el || !alUsarVista) return;
        const { theta, phi, radius } = el.getCameraOrbit();
        const { x, y, z } = el.getCameraTarget();
        const grados = (rad: number) => numero(rad * 180 / Math.PI, 1);
        alUsarVista({
            camara: `${grados(theta)}deg ${grados(phi)}deg ${numero(radius, 2)}m ${numero(el.getFieldOfView(), 1)}deg`,
            objetivo: `${numero(x, 2)}m ${numero(y, 2)}m ${numero(z, 2)}m`,
        });
    }

    return(
        <div className="relative" aria-busy={!cargado && !error}>
        <model-viewer
        ref={visor}
        src={src}
        alt={`Modelo 3D de ${titulo}`}
        poster={poster}
        ar={conRa && !alEntrarAr}
        ar-modes="webxr scene-viewer quick-look"
        camera-controls
        camera-orbit={orbita}
        field-of-view={campoVision ?? 'auto'}
        camera-target={objetivo || 'auto auto auto'}
        // Sin pasar bajo el suelo ni quedar mirando justo desde arriba.
        min-camera-orbit="auto 10deg auto"
        max-camera-orbit="auto 88deg auto"
        auto-rotate={(rotarAutomatico && !sinMovimiento) || undefined}
        interaction-prompt={sinMovimiento ? 'none' : 'auto'}
        environment-image="neutral"
        tone-mapping="neutral"
        shadow-intensity="1"
        shadow-softness="0.8"
        exposure="1"
        loading={typeof altura === 'number' && altura < 500 ? 'lazy' : 'eager'}
        reveal="auto"
        style={{
            position: 'relative',
            display: 'block',
            width: '100%',
            height: typeof altura === 'number' ? `${altura}px` : altura,
            // Cielo arriba, suelo abajo, con los colores de la marca.
            background: 'linear-gradient(to bottom, var(--color-acento-suave) 0%, #ffffff 62%, color-mix(in srgb, var(--color-marca) 14%, #ffffff) 100%)',
            borderRadius: '12px',
        }}
        >
        {conRa && (
        <button
            slot={alEntrarAr ? undefined : 'ar-button'}
            onClick={() => { registrarEventoModelo(idModelo, 'AR_INICIADA'); alEntrarAr?.(); }}
            style={botonArGrande ? {
                position: 'absolute', left: '50%', bottom: '20px', transform: 'translateX(-50%)',
                backgroundColor: 'var(--color-marca)', color: 'white', borderRadius: '9999px', border: 'none',
                padding: '16px 28px', fontSize: '1.05rem', fontWeight: 700, boxShadow: '0 4px 12px rgba(0,0,0,0.3)', whiteSpace: 'nowrap',
            } : {
                backgroundColor: 'white', borderRadius: '8px', border: 'none', position: 'absolute',
                top: '16px', right: '16px', padding: '10px 16px', fontWeight: 600, boxShadow: '0 2px 6px rgba(0,0,0,0.2)',
            }}
        >
            Ver en tu espacio (RA)
        </button>
        )}
        </model-viewer>
        {alUsarVista && cargado && (
            <button type="button" onClick={usarVista} className={`${PANEL_PRIMARIO} ${NORMAL} absolute right-3 bottom-3 min-h-11 shadow`}>
                Usar esta vista
            </button>
        )}
        {!cargado && !error && <CargandoVisor texto="Cargando modelo 3D" progreso={progreso} sobreImagen={!!poster} />}
        {error && (
            <div role="alert" className="absolute inset-0 flex flex-col items-center justify-center gap-3 rounded-xl bg-gray-100 p-6 text-center">
                <p className="font-medium text-gray-800">No se pudo cargar el modelo 3D.</p>
                <p className="text-sm text-gray-600">Revisa tu conexión e inténtalo de nuevo.</p>
                <button type="button" onClick={reintentar} className={`${BOTON_PRIMARIO} min-h-11 px-4`}>
                    Reintentar
                </button>
            </div>
        )}
        </div>
    );
}
