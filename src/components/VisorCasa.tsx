'use client';

import dynamic from "next/dynamic";
import { useEffect, useRef, useState, useSyncExternalStore, type ComponentProps } from "react";
import { Maximize, Minimize } from "lucide-react";
import Visor3D from "./Visor3D";
import { CargandoVisor } from "./Esqueleto";
import { avisar } from "./Dialogos";

// three.js solo se descarga si la persona entra al recorrido.
const RecorridoInterior = dynamic(() => import("./RecorridoInterior"), {
    ssr: false,
    loading: () => <CargandoVisor texto="Cargando recorrido" />,
});

// Cambia con el botón, con Esc o con el botón atrás.
const suscribirPantallaCompleta = (aviso: () => void) => {
    document.addEventListener('fullscreenchange', aviso);
    return () => document.removeEventListener('fullscreenchange', aviso);
};

// Donde hay WebXR (Android con Chrome) el botón de RA muestra la casa alrededor de la persona.
// En iPhone no hay WebXR, así que se mantiene la RA exterior de Quick Look.
export default function VisorCasa(props: ComponentProps<typeof Visor3D>) {
    const [interior, setInterior] = useState(false);
    const [soportaAr, setSoportaAr] = useState(false);
    const [sesionAr, setSesionAr] = useState<XRSession | null>(null);
    const [capaAr, setCapaAr] = useState<HTMLDivElement | null>(null);
    const marco = useRef<HTMLDivElement>(null);
    // El iPhone no deja poner un elemento en pantalla completa (solo videos): ahí no se muestra el botón.
    const hayPantallaCompleta = useSyncExternalStore(suscribirPantallaCompleta, () => document.fullscreenEnabled, () => false);
    const completa = useSyncExternalStore(suscribirPantallaCompleta, () => !!marco.current && document.fullscreenElement === marco.current, () => false);
    const altura = completa ? '100dvh' : props.altura ?? 500;

    useEffect(() => {
        navigator.xr?.isSessionSupported('immersive-ar').then(setSoportaAr, () => {});
    }, []);

    function alternarPantallaCompleta() {
        if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
        else marco.current?.requestFullscreen().catch(() => avisar('No se pudo abrir la pantalla completa.', { error: true }));
    }

    // La sesión se pide en el mismo toque porque el navegador no abre la cámara sin un gesto reciente.
    async function entrarAr() {
        try {
            const sesion = await navigator.xr!.requestSession('immersive-ar', {
                requiredFeatures: ['hit-test'],
                optionalFeatures: ['dom-overlay', 'anchors'],
                domOverlay: { root: capaAr! },
            });
            // Al salir se queda en el recorrido. Volver a model-viewer en ese momento hacía caer la pestaña.
            sesion.addEventListener('end', () => { setSesionAr(null); setInterior(true); });
            setSesionAr(sesion);
        } catch {
            avisar('No se pudo abrir la cámara. Revisa que el navegador tenga permiso para usarla.', { error: true });
        }
    }

    return (
        <div className="flex flex-col gap-2">
            <div role="group" aria-label="Modo de vista" className="grid grid-cols-2 gap-1 rounded-lg border p-1 text-sm font-medium">
                {[false, true].map((modo) => (
                    <button key={String(modo)} type="button" aria-pressed={interior === modo} onClick={() => setInterior(modo)}
                        className={`rounded-md py-2 ${interior === modo ? 'bg-marca text-white' : 'text-gray-700 hover:bg-gray-50'}`}>
                        {modo ? 'Recorrido interior' : 'Vista exterior'}
                    </button>
                ))}
            </div>
            <div ref={marco} className="relative bg-white">
                {interior || sesionAr
                    // El alto fijo reserva el espacio mientras baja three.js, así la página no salta.
                    ? <div className="relative" style={{ height: altura }}>
                        <RecorridoInterior modeloUrl={props.modeloUrl} titulo={props.titulo} altura={altura}
                            sesionAr={sesionAr} capaAr={capaAr} />
                    </div>
                    : <Visor3D {...props} altura={altura} alEntrarAr={soportaAr ? entrarAr : undefined} />}
                {hayPantallaCompleta && !sesionAr && (
                    <button type="button" onClick={alternarPantallaCompleta}
                        aria-label={completa ? 'Salir de pantalla completa' : 'Ver en pantalla completa'}
                        title={completa ? 'Salir de pantalla completa' : 'Ver en pantalla completa'}
                        className="absolute left-3 top-3 z-10 flex size-11 items-center justify-center rounded-lg bg-white text-marca shadow hover:bg-gray-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marca">
                        {completa ? <Minimize className="size-5" aria-hidden /> : <Maximize className="size-5" aria-hidden />}
                    </button>
                )}
            </div>
            {/* Durante la RA el navegador muestra esta capa sobre la cámara. */}
            <div ref={setCapaAr} />
        </div>
    );
}
