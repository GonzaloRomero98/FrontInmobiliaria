'use client'

import { Ciudad, Region } from "@/types/ubicacion";
import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { gerRegiones, getCiudades } from "@/services/ubicacion.service";
import z from "zod";
import { crearPoryecto } from "@/services/proyecto.service";
import { obtenerUrlSubida, subirArchivo } from "@/services/s3.service";
import SubidaImagen from "@/components/SubidaImagen";
import { SelectorUbicacion } from "@/components/mapas";
import { useDireccionDelMapa } from "@/components/admin/useDireccionDelMapa";
import AvisoCercania, { confirmarSiDuplicado, DISTANCIA_DUPLICADO_M, guardarConfirmandoCercania, proyectosCercanos, RADIO_ENTORNO_M, useProyectosEnMapa } from "@/components/admin/AvisoCercania";
import { ETIQUETA_ETAPA, EtapaProyecto } from "@/types/proyecto";
import { PANEL_PAGINA, SUPERFICIE, PANEL_PRIMARIO, NORMAL, CAMPO_PANEL } from "@/lib/estilos";

const esquemaProyecto = z.object({
    nombre: z.string().min(1, 'El nombre es obligatorio').max(150),
    id_region: z.string().min(1, 'Selecciona una región'),
    id_ciudad: z.string().min(1, 'Selecciona una comuna'),
    descripcion: z.string().optional(),
    direccion: z.string().max(200).optional(),
    etapa: z.string().optional(),
    fechaEntrega: z.string().optional(),
    imagenPortada: z.string().optional(),
    tipo: z.enum(['VIVIENDAS', 'STRIP_CENTER']),
});

type FormValues = z.infer<typeof esquemaProyecto>;

export default function NuevoProyecto() {
    const router = useRouter();
    const [regiones, setRegiones] = useState<Region[]>([]);
    const [ciudades, setCiudades] = useState<Ciudad[]>([]);
    const [error, setError] = useState<string | null>(null);

    const [archivoImagen, setArchivoImagen] = useState<File | null>(null);
    const [subiendoImagen, setSubiendoImagen] = useState(false);
    const [progreso, setProgreso] = useState(0);
    const [latitud, setLatitud] = useState<number | null>(null);
    const [longitud, setLongitud] = useState<number | null>(null);
    const otrosProyectos = useProyectosEnMapa();
    const cercanos = useMemo(() => proyectosCercanos(latitud, longitud, otrosProyectos), [latitud, longitud, otrosProyectos]);

    const {
        register,
        handleSubmit,
        watch,
        setValue,
        setError: setFormError, // se renombra para no chocar con el estado "error" de más arriba
        formState: { errors, isSubmitting },
    } = useForm<FormValues>({ resolver: zodResolver(esquemaProyecto), defaultValues: { tipo: 'VIVIENDAS' } });

    const idRegionSeleccionada = watch('id_region');
    const esStripCenter = watch('tipo') === 'STRIP_CENTER';
    const [archivoPlano, setArchivoPlano] = useState<File | null>(null);
    const { buscando: buscandoDireccion, aviso: avisoDireccion, buscar: buscarDireccion } = useDireccionDelMapa((direccion) => setValue('direccion', direccion));

    useEffect(() => {
        gerRegiones().then(setRegiones).catch(() => setError('No se pudieron cargar las regiones'));
    }, []);

    useEffect(() => {
        if (!idRegionSeleccionada) {
            setCiudades([]);
            return;
        }
        setValue('id_ciudad', '');
        getCiudades(Number(idRegionSeleccionada)).then(setCiudades).catch(() => setError('No se pudieron cargar las comunas'));
    }, [idRegionSeleccionada, setValue]);

    async function onSubmit(dataForm: FormValues) {
        setError(null);

        if (!archivoImagen) {
            setFormError('imagenPortada', { type: 'manual', message: 'Falta subir la imagen' });
            return;
        }

        // Se pregunta antes de subir la imagen, para no dejar archivos sin usar en S3 si el admin cancela.
        if (!(await confirmarSiDuplicado(cercanos))) return;
        const yaConfirmado = cercanos.some((p) => p.distancia < DISTANCIA_DUPLICADO_M);

        try {
            setSubiendoImagen(true);
            setProgreso(0);

            const { uploadUrl, publicUrl, contentType } = await obtenerUrlSubida(archivoImagen, 'proyectos');
            await subirArchivo(archivoImagen, uploadUrl, contentType, setProgreso);
            let planoUrl: string | undefined;
            if (archivoPlano) {
                const subida = await obtenerUrlSubida(archivoPlano, 'proyectos');
                await subirArchivo(archivoPlano, subida.uploadUrl, subida.contentType, setProgreso);
                planoUrl = subida.publicUrl;
            }

            const proyecto = await guardarConfirmandoCercania((confirmarCercania) => crearPoryecto({
                nombre: dataForm.nombre,
                id_ciudad: Number(dataForm.id_ciudad),
                descripcion: dataForm.descripcion || undefined,
                imagenPortada: publicUrl,
                direccion: dataForm.direccion?.trim() || undefined,
                // Un strip center no tiene etapa ni entrega.
                planoUrl,
                ...(esStripCenter ? { esStripCenter } : {
                    etapa: (dataForm.etapa || undefined) as EtapaProyecto | undefined,
                    fechaEntrega: dataForm.fechaEntrega || undefined,
                }),
                ...(latitud !== null && longitud !== null && { latitud, longitud }),
                ...(confirmarCercania && { confirmarCercania }),
            }), yaConfirmado);
            if (!proyecto) {
                setError('No se creó el proyecto. Revisa la ubicación en el mapa.');
                return;
            }

            router.push(`/admin/proyectos/${proyecto.id}`);
        } catch {
            setError('No se pudo crear el proyecto. Revisa los datos e inténtalo de nuevo.');
        } finally {
            setSubiendoImagen(false);
        }
    }

    return (
        <main className={PANEL_PAGINA}>
            <Link href="/admin/proyectos" className="text-sm text-gray-500 hover:underline">← Proyectos</Link>
            <h1 className="text-2xl font-bold mb-6">Crear proyecto</h1>
            <form onSubmit={handleSubmit(onSubmit)} className={`${SUPERFICIE} p-5 sm:p-6 max-w-2xl flex flex-col gap-4`}>
                <fieldset className="flex flex-col gap-2 text-sm">
                    <legend className="mb-1">Tipo</legend>
                    <label className="flex items-center gap-2 min-h-11">
                        <input type="radio" value="VIVIENDAS" {...register('tipo')} className="w-4 h-4" />
                        Proyecto de viviendas (casas o departamentos)
                    </label>
                    <label className="flex items-center gap-2 min-h-11">
                        <input type="radio" value="STRIP_CENTER" {...register('tipo')} className="w-4 h-4" />
                        Strip center (locales comerciales en arriendo)
                    </label>
                    <p className="text-gray-500">El tipo no se puede cambiar después.</p>
                </fieldset>

                <div>
                    <label className="flex flex-col gap-1 text-sm">
                        Nombre del proyecto
                        <input {...register('nombre')} aria-invalid={!!errors.nombre || undefined} className={`${CAMPO_PANEL} w-full`} />
                    </label>
                    {errors.nombre && <p role="alert" className="text-red-700 text-sm mt-1">{errors.nombre.message}</p>}
                </div>

                <div className="flex flex-col gap-4">
                    <div>
                        <label className="flex flex-col gap-1 text-sm">
                            Región
                            <select {...register('id_region')} aria-invalid={!!errors.id_region || undefined} className={`${CAMPO_PANEL} w-full`}>
                                <option value="">Selecciona una región</option>
                                {regiones.map((r) => (
                                    <option key={r.id} value={r.id}>{r.nombre}</option>
                                ))}
                            </select>
                        </label>
                        {errors.id_region && <p role="alert" className="text-red-700 text-sm mt-1">{errors.id_region.message}</p>}
                    </div>

                    <div>
                        <label className="flex flex-col gap-1 text-sm">
                            Comuna
                            <select
                                {...register('id_ciudad')} aria-invalid={!!errors.id_ciudad || undefined}
                                className={`${CAMPO_PANEL} w-full`}
                                disabled={!idRegionSeleccionada}
                            >
                                <option value="">{idRegionSeleccionada ? 'Selecciona una comuna' : 'Primero elige la región'}</option>
                                {ciudades.map((c) => (
                                    <option key={c.id} value={c.id}>{c.nombre}</option>
                                ))}
                            </select>
                        </label>
                        {errors.id_ciudad && <p role="alert" className="text-red-700 text-sm mt-1">{errors.id_ciudad.message}</p>}
                    </div>
                </div>

                <label className="flex flex-col gap-1 text-sm">
                    Descripción (opcional)
                    <textarea {...register('descripcion')} className={`${CAMPO_PANEL} w-full`} rows={3} />
                </label>

                {!esStripCenter && (
                <div className="grid grid-cols-2 gap-2">
                    <label className="flex flex-col gap-1 text-sm">
                        Etapa
                        <select {...register('etapa')} className={`${CAMPO_PANEL} w-full`}>
                            <option value="">Sin informar</option>
                            {Object.entries(ETIQUETA_ETAPA).map(([valor, etiqueta]) => (
                                <option key={valor} value={valor}>{etiqueta}</option>
                            ))}
                        </select>
                    </label>
                    <label className="flex flex-col gap-1 text-sm">
                        Fecha de entrega (opcional)
                        <input type="date" {...register('fechaEntrega')} className={`${CAMPO_PANEL} w-full`} />
                    </label>
                </div>
                )}

                <div className="flex flex-col gap-2">
                    <label className="flex flex-col gap-1 text-sm">
                        Dirección (opcional)
                        <input {...register('direccion')} placeholder="Ej.: 1 Sur 1234" className={`${CAMPO_PANEL} w-full`} />
                    </label>
                    {(buscandoDireccion || avisoDireccion) && (
                        <p role="status" className={`text-xs ${avisoDireccion ? 'text-amber-700' : 'text-gray-500'}`}>
                            {buscandoDireccion ? 'Buscando la dirección…' : avisoDireccion}
                        </p>
                    )}
                    <p className="text-sm text-gray-500">
                        Ubicación en el mapa (opcional): haz clic donde está el proyecto y la dirección se completa sola; puedes corregirla.
                        {latitud !== null && longitud !== null && <> Seleccionado: {latitud}, {longitud}</>}
                    </p>
                    <SelectorUbicacion latitud={latitud} longitud={longitud}
                        onCambio={(lat, lng) => { setLatitud(lat); setLongitud(lng); void buscarDireccion(lat, lng); }}
                        otros={otrosProyectos} radioOtros={RADIO_ENTORNO_M} />
                    {otrosProyectos.length > 0 && <p className="text-xs text-gray-500">En gris, los proyectos ya registrados y su radio de {RADIO_ENTORNO_M / 1000} km.</p>}
                    <AvisoCercania cercanos={cercanos} />
                </div>

                <div>
                    <p className="text-sm mb-2">Imagen de portada</p>
                    <SubidaImagen
                        archivoSeleccionado={setArchivoImagen}
                        progreso={progreso}
                        subiendo={subiendoImagen}
                    />
                    {errors.imagenPortada && <p role="alert" className="text-red-700 text-sm mt-1">{errors.imagenPortada.message}</p>}
                </div>

                <div>
                    <p className="text-sm mb-2">
                        {esStripCenter ? 'Plano de locales (opcional): imagen con los locales numerados' : 'Plano del loteo (imagen con los lotes numerados), opcional'}
                    </p>
                    <SubidaImagen archivoSeleccionado={setArchivoPlano} progreso={progreso} subiendo={subiendoImagen} />
                </div>

                {error && <p role="alert" className="text-red-700 text-sm">{error}</p>}

                <button
                    type="submit"
                    disabled={isSubmitting || subiendoImagen}
                    className={`${PANEL_PRIMARIO} ${NORMAL}`}
                >
                    {subiendoImagen ? 'Subiendo imagen…' : isSubmitting ? 'Creando…' : 'Crear proyecto'}
                </button>
            </form>
        </main>
    )
}