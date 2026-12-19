'use client'

import SubidaImagen from "@/components/SubidaImagen";
import SubidaModelo3d from "@/components/SubirArchivo";
import Visor3D, { type Vista3d } from "@/components/Visor3D";
import { getCaracteristicas } from "@/services/caracteristica.service";
import { actualizarModeloCasa, crearModeloCasa, nombreModeloDisponible } from "@/services/modeloCasa.service";
import { getNormativa, getProyectos } from "@/services/proyecto.service";
import { obtenerUrlSubida, subirArchivo } from "@/services/s3.service";
import { confirmar } from "@/components/Dialogos";
import { formatearNumero } from "@/lib/formato";
import { revisarNormativa } from "@/lib/normativa";
import { Caracteristica } from "@/types/caracteristicas";
import { ETIQUETA_TIPO_VIVIENDA, ModeloCasa, ModeloCasaInput, Moneda, Operacion, SUBSIDIOS } from "@/types/modeloCasa";
import { Normativa } from "@/types/normativa";
import { Proyecto } from "@/types/proyecto";
import { zodResolver } from "@hookform/resolvers/zod";
import { isAxiosError } from "axios";
import Link from "next/link";
import { useRouter } from "next/navigation"
import { useEffect, useId, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import z from "zod";
import { SUPERFICIE, PANEL_PRIMARIO, PANEL_SECUNDARIO, NORMAL, COMPACTO, CAMPO_PANEL } from "@/lib/estilos";

const esquemaBase = z.object({
    id_proyecto: z.string().min(1, 'Selecciona el proyecto'),
    nombreModelo: z.string().trim().min(1, 'El nombre es obligatorio').max(150),
    tipoOperacion: z.enum(['VENTA', 'ARRIENDO']),
    // Mismas reglas que CrearModeloCasaDto: cantidades enteras y medidas o precio mayores que 0.
    dormitorios: z.string().min(1, 'Campo obligatorio').regex(/^\d{1,2}$/, 'Número entero, 0 o más'),
    banos: z.string().min(1,'Campo obligatorio').regex(/^[1-9]\d?$/, 'Número entero, 1 o más'),
    estacionamiento: z.string().min(1, 'Campo obligatorio').regex(/^\d{1,2}$/, 'Número entero, 0 o más'),
    mascotas: z.boolean(),
    superficieConstruida: z.string().min(1, 'Campo obligatorio').regex(/^\d+(\.\d{1,2})?$/, 'Número con hasta 2 decimales')
        .refine((v) => Number(v) > 0, 'Debe ser mayor que 0'),
    tipoVivienda: z.enum(['CASA', 'DEPARTAMENTO']),
    superficieTerreno: z.string().regex(/^$|^\d+(\.\d{1,2})?$/, 'Número con hasta 2 decimales')
        .refine((v) => v === '' || Number(v) > 0, 'Debe ser mayor que 0').optional(),
    precio: z.string().min(1, 'Campo obligatorio').regex(/^\d+(\.\d{1,4})?$/, 'Número con hasta 4 decimales')
        .refine((v) => Number(v) > 0, 'Debe ser mayor que 0'),
    moneda: z.enum(['UF','CLP']),
    gastosComunes: z.string().regex(/^\d*$/, 'Monto en pesos, sin puntos ni decimales').optional(),
    subsidios: z.array(z.enum(['DS1', 'DS19'])),
    bono: z.string().trim().max(150, 'Máximo 150 caracteres').optional(),
    // Mismos topes que el backend: 30 % de descuento o de préstamo para el pie, pie en hasta 60 cuotas.
    descuentoPct: z.string().regex(/^$|^(30(\.0{1,2})?|[12]?\d(\.\d{1,2})?)$/, 'Entre 0,01 y 30, con hasta 2 decimales').refine((v) => v === '' || Number(v) > 0, 'Debe ser mayor que 0').optional(),
    pieCuotas: z.string().regex(/^$|^([1-9]|[1-5]\d|60)$/, 'Entre 1 y 60 cuotas').optional(),
    prestamoPiePct: z.string().regex(/^$|^(30(\.0{1,2})?|[12]?\d(\.\d{1,2})?)$/, 'Entre 0,01 y 30, con hasta 2 decimales').refine((v) => v === '' || Number(v) > 0, 'Debe ser mayor que 0').optional(),
    quitarPlano: z.boolean().optional(),
    imgPrincipal: z.string().optional(),
    quitarModelo3d: z.boolean().optional(),
    // Las unidades solo se piden al crear; al editar se manejan en la sección Unidades.
    unidades: z.string().optional(),
    pisoDesde: z.string().optional(),
    pisoHasta: z.string().optional(),
    terminacion: z.string().trim().optional(),
    publicado: z.boolean(),
});

type FormValues = z.infer<typeof esquemaBase>;

const PISO_MAXIMO = 200;
const esPisoValido = (valor?: string) => /^\d{1,3}$/.test(valor ?? '') && Number(valor) >= 1 && Number(valor) <= PISO_MAXIMO;

function crearEsquema(editando: boolean) {
    return esquemaBase.superRefine((datos, ctx) => {
        const falla = (path: keyof FormValues, message: string) => ctx.addIssue({ code: 'custom', path: [path], message });
        if (datos.tipoVivienda === 'CASA' && !datos.superficieTerreno) falla('superficieTerreno', 'Campo obligatorio en una casa');
        if (editando) return;
        if (datos.tipoVivienda === 'CASA') {
            if (!/^[1-9]\d{0,3}$/.test(datos.unidades ?? '')) falla('unidades', 'Entre 1 y 9999 unidades');
            return;
        }
        if (!esPisoValido(datos.pisoDesde)) falla('pisoDesde', `Entre 1 y ${PISO_MAXIMO}`);
        if (!esPisoValido(datos.pisoHasta)) falla('pisoHasta', `Entre 1 y ${PISO_MAXIMO}`);
        else if (esPisoValido(datos.pisoDesde) && Number(datos.pisoDesde) > Number(datos.pisoHasta)) falla('pisoHasta', 'No puede ser menor que el piso desde');
        if (!/^[0-9A-Za-z]{1,3}$/.test(datos.terminacion ?? '')) falla('terminacion', 'De 1 a 3 letras o dígitos');
    });
}

const ETIQUETA = "flex flex-col gap-1 text-sm";
const CAMPO = `${CAMPO_PANEL} w-full`;
const SECCION = "flex flex-col gap-4";
const TITULO_SECCION = "font-titulo font-semibold text-marca mb-3";

function valoresIniciales(modelo?: ModeloCasa): Partial<FormValues> {
    if (!modelo) return {mascotas:false, tipoVivienda:'CASA', subsidios:[], unidades:'1', pisoDesde:'', pisoHasta:'', terminacion:'', publicado:true};
    return {
        id_proyecto: modelo.proyecto.id,
        nombreModelo: modelo.nombreModelo,
        tipoOperacion: modelo.tipoOperacion,
        dormitorios: String(modelo.dormitorios),
        banos: String(modelo.banos),
        estacionamiento: String(modelo.estacionamientos),
        mascotas: modelo.mascotas,
        superficieConstruida: String(modelo.superficieConstruida),
        tipoVivienda: modelo.tipoVivienda,
        superficieTerreno: modelo.superficieTerreno == null ? '' : String(modelo.superficieTerreno),
        precio: String(modelo.precio),
        moneda: modelo.moneda,
        gastosComunes: modelo.gastosComunes == null ? '' : String(modelo.gastosComunes),
        subsidios: modelo.subsidios ?? [],
        bono: modelo.bono ?? '',
        descuentoPct: modelo.descuentoPct == null ? '' : String(modelo.descuentoPct),
        pieCuotas: modelo.pieCuotas == null ? '' : String(modelo.pieCuotas),
        prestamoPiePct: modelo.prestamoPiePct == null ? '' : String(modelo.prestamoPiePct),
        quitarModelo3d: false,
        quitarPlano: false,
        publicado: modelo.activo,
    };
}

export default function FormularioModeloCasa({ modelo }: { modelo?: ModeloCasa }){
    const router = useRouter();

    const[proyectos, setProyectos] = useState<Proyecto[]>([]);
    const[caracteristica, setCaracteristica] = useState<Caracteristica[]>([]);
    const[caracteristicaSeleccionadas, setCaracteristicaSeleccionadas] = useState<number[]>(modelo?.caracteristicas.map((c) => c.id) ?? []);
    const [error, setError ] = useState<string | null >(null);

    const [archivoImagen, setArchivoImagen] = useState<File | null>(null);
    const [archivoModelo3D, setArchivoModelo3D] = useState<File | null>(null);
    const [archivoPlano, setArchivoPlano] = useState<File | null>(null);

    const [subiendoImagen, setSubiendoImagen] = useState(false);
    const [subiendoModelo3D, setSubiendoModelo3d]  = useState(false);
    const [subiendoPlano, setSubiendoPlano] = useState(false);

    const [progresoImagen, setProgresoImagen] = useState(0);
    const [progresoModelo3d, setProgresoModelo3d] = useState(0);
    const [progresoPlano, setProgresoPlano] = useState(0);

    // null = encuadre automático del visor.
    const [vista3d, setVista3d] = useState<Vista3d | null>(modelo?.camara3d ? { camara: modelo.camara3d, objetivo: modelo.camaraObjetivo ?? '' } : null);
    // La vista previa muestra el archivo recién elegido (sin subirlo) o el modelo ya guardado.
    const urlLocal3d = useMemo(() => archivoModelo3D ? URL.createObjectURL(archivoModelo3D) : null, [archivoModelo3D]);
    useEffect(() => () => { if (urlLocal3d) URL.revokeObjectURL(urlLocal3d); }, [urlLocal3d]);

    const esquema = useMemo(() => crearEsquema(!!modelo), [modelo]);
    const{register, handleSubmit, watch, setValue, setError:setFormError, formState:{errors,isSubmitting}}=useForm<FormValues>({
        resolver: zodResolver(esquema),
        defaultValues: valoresIniciales(modelo)
    });
    const id = useId();
    // Liga cada campo con su mensaje de error para los lectores de pantalla.
    const conError = (campo: keyof typeof errors) =>
        errors[campo] ? { "aria-invalid": true, "aria-describedby": `${id}-${campo}` } : {};
    const quitarModelo3d = watch('quitarModelo3d');
    const urlPrevia3d = quitarModelo3d ? null : urlLocal3d ?? modelo?.modelo3dUrl ?? null;
    const quitarPlano = watch('quitarPlano');
    const esCasa = watch('tipoVivienda') === 'CASA';
    const esVenta = watch('tipoOperacion') === 'VENTA';
    const idProyecto = watch('id_proyecto');

    // Se guarda junto al id del proyecto para no mostrar la normativa del proyecto anterior mientras carga la nueva.
    const [normativa, setNormativa] = useState<{ idProyecto: string; datos: Normativa | null } | null>(null);
    const normativaActual = idProyecto && normativa?.idProyecto === idProyecto ? normativa.datos : undefined;
    const revision = normativaActual ? revisarNormativa({
        tipoVivienda: watch('tipoVivienda'),
        superficieConstruida: Number(watch('superficieConstruida')),
        superficieTerreno: Number(watch('superficieTerreno')),
    }, normativaActual) : null;
    const sinCoeficientes = normativaActual === null
        || (normativaActual !== undefined && normativaActual.coefConstructibilidad == null && normativaActual.coefOcupacionSuelo == null);

    useEffect(()=>{
        // Un strip center solo tiene locales; la API rechaza un modelo en él.
        getProyectos().then((lista) => setProyectos(lista.filter((p) => !p.esStripCenter))).catch(()=> setError('no se pudo cargar los proyectos'));
        getCaracteristicas().then(setCaracteristica).catch(()=>setError('no se puedo cargar las caracteristicas'));
    },[]);

    useEffect(()=>{
        if(!idProyecto) return;
        let vigente = true;
        // Si falla solo se pierde la ayuda de la normativa, el formulario sigue funcionando.
        getNormativa(idProyecto).then((datos) => { if(vigente) setNormativa({ idProyecto, datos }); }).catch(() => {});
        return () => { vigente = false; };
    },[idProyecto]);

    useEffect(()=>{
        if(modelo && proyectos.length) setValue('id_proyecto', modelo.proyecto.id);
    },[modelo, proyectos, setValue]);

    function mostrarCaracteristicas(id:number){
        setCaracteristicaSeleccionadas((prev)=>prev.includes(id) ? prev.filter((caracteristica) => caracteristica !== id):[...prev, id])
    }

    async function onSubmit(dataForm:FormValues) {
        setError(null);

        if(!archivoImagen && !modelo){
            setFormError('imgPrincipal',{type:'manual', message:'Falta subir la imagen de la propiedad'});
            return;
        }

        try{
            // El nombre se revisa antes de subir la imagen y el .glb, para no subir archivos a S3 si está repetido.
            if(!(await nombreModeloDisponible(dataForm.nombreModelo, modelo?.id))){
                setFormError('nombreModelo', {type:'manual', message:'Ya existe un modelo con ese nombre. Elige otro antes de subir los archivos.'});
                return;
            }

            let imgPrincipal = modelo?.imgPrincipal ?? '';
            if(archivoImagen){
                setSubiendoImagen(true);
                const {uploadUrl: urlImagen, publicUrl: publicUrlImagen, contentType: tipoImagen} = await obtenerUrlSubida(archivoImagen, 'modelosImagenes');
                await subirArchivo(archivoImagen, urlImagen, tipoImagen, setProgresoImagen);
                setSubiendoImagen(false);
                imgPrincipal = publicUrlImagen;
            }

            let modelo3dUrl: string | null = dataForm.quitarModelo3d ? null : modelo?.modelo3dUrl ?? null;
            if(archivoModelo3D && !dataForm.quitarModelo3d){
                setSubiendoModelo3d(true);
                const {uploadUrl: urlModelo3d, publicUrl: publicUrlModelo3d, contentType: tipoModelo3d} = await obtenerUrlSubida(archivoModelo3D, 'modelos3D');
                await subirArchivo(archivoModelo3D, urlModelo3d, tipoModelo3d, setProgresoModelo3d);
                setSubiendoModelo3d(false);
                modelo3dUrl = publicUrlModelo3d;
            }

            let planoUrl: string | null = dataForm.quitarPlano ? null : modelo?.planoUrl ?? null;
            if(archivoPlano && !dataForm.quitarPlano){
                setSubiendoPlano(true);
                const {uploadUrl, publicUrl, contentType} = await obtenerUrlSubida(archivoPlano, 'modelosImagenes');
                await subirArchivo(archivoPlano, uploadUrl, contentType, setProgresoPlano);
                setSubiendoPlano(false);
                planoUrl = publicUrl;
            }

            const inputFormModelo: ModeloCasaInput = {
                id_proyecto: dataForm.id_proyecto,
                nombreModelo: dataForm.nombreModelo,
                tipoOperacion: dataForm.tipoOperacion as Operacion,
                dormitorios: Number(dataForm.dormitorios),
                banos: Number(dataForm.banos),
                estacionamiento: Number(dataForm.estacionamiento),
                mascotas: dataForm.mascotas,
                superficieConstruida: Number(dataForm.superficieConstruida),
                tipoVivienda: dataForm.tipoVivienda,
                superficieTerreno: dataForm.superficieTerreno ? Number(dataForm.superficieTerreno) : null,
                precio: Number(dataForm.precio),
                moneda: dataForm.moneda as Moneda,
                gastosComunes: dataForm.gastosComunes ? Number(dataForm.gastosComunes) : null,
                planoUrl,
                camara3d: vista3d?.camara ?? null,
                camaraObjetivo: vista3d?.objetivo || null,
                subsidios: dataForm.subsidios,
                bono: dataForm.bono || null,
                // En arriendo no aplican: se mandan vacíos y el backend igual los borra.
                descuentoPct: esVenta && dataForm.descuentoPct ? Number(dataForm.descuentoPct) : null,
                pieCuotas: esVenta && dataForm.pieCuotas ? Number(dataForm.pieCuotas) : null,
                prestamoPiePct: esVenta && dataForm.prestamoPiePct ? Number(dataForm.prestamoPiePct) : null,
                imgPrincipal,
                caracteristicasID: caracteristicaSeleccionadas,
                activo: dataForm.publicado,
            };
            // Solo al crear: casa manda la cantidad y departamento los pisos (el backend rechaza mezclarlos).
            if(!modelo){
                if(dataForm.tipoVivienda === 'CASA') inputFormModelo.unidades = Number(dataForm.unidades);
                else{
                    inputFormModelo.pisoDesde = Number(dataForm.pisoDesde);
                    inputFormModelo.pisoHasta = Number(dataForm.pisoHasta);
                    inputFormModelo.terminacion = dataForm.terminacion;
                }
            }
            // Al crear sin 3D el campo no se envía. Al editar, null quita el modelo 3D.
            if(modelo3dUrl !== null || modelo) inputFormModelo.modelo3dUrl = modelo3dUrl;

            const enviar = (confirmarExceso?:boolean) => {
                const datos = confirmarExceso ? {...inputFormModelo, confirmarExceso} : inputFormModelo;
                return modelo ? actualizarModeloCasa(modelo.id, datos) : crearModeloCasa(datos);
            };
            let guardado;
            try{
                guardado = await enviar();
            }catch(e){
                // Solo el 409 con "exceso" es el de la normativa; el otro 409 es el nombre repetido y sigue al catch de abajo.
                if(!(isAxiosError(e) && e.response?.status === 409 && typeof e.response.data?.exceso === 'number')) throw e;
                const acepto = await confirmar({
                    titulo: '¿Guardar excediendo la normativa?',
                    mensaje: e.response.data.message,
                    boton: 'Guardar igual',
                }) !== null;
                if(!acepto){
                    setSubiendoImagen(false);
                    setSubiendoModelo3d(false);
                    setSubiendoPlano(false);
                    return;
                }
                guardado = await enviar(true);
            }
            router.push(!modelo && guardado.activo ? `/modelosCasa/${guardado.id}` : '/admin/modelosCasa');
        }catch(e){
            const status = isAxiosError(e) ? e.response?.status : undefined;
            const mensaje = isAxiosError(e) ? e.response?.data?.message : undefined;
            setError(status === 409
                ? 'Ya existe un modelo con ese nombre'
                : status === 400 && typeof mensaje === 'string' ? mensaje
                : modelo ? 'No se pudo guardar el modelo' : 'No se pudo crear el modelo');
            setSubiendoImagen(false);
            setSubiendoModelo3d(false);
            setSubiendoPlano(false);
        }
    }

    return(
            <form onSubmit={handleSubmit(onSubmit)} className={`${SUPERFICIE} p-5 sm:p-6 flex flex-col gap-8`}>
                <fieldset className={SECCION}>
                    <legend className={TITULO_SECCION}>Identificación</legend>
                    <div>
                        <label className={ETIQUETA}>
                            Proyecto
                            <select {...register('id_proyecto')} {...conError('id_proyecto')} className={CAMPO}>
                                <option value="">Selecciona un proyecto</option>
                                {proyectos.map((p) => (
                                    <option key={p.id} value={p.id}>{p.nombre}</option>
                                ))}
                            </select>
                        </label>
                        {errors.id_proyecto && <p id={`${id}-id_proyecto`} role="alert" className="text-red-700 text-sm mt-1">{errors.id_proyecto.message}</p>}
                    </div>

                    <div>
                        <label className={ETIQUETA}>
                            Nombre del modelo
                            <input {...register('nombreModelo')} {...conError('nombreModelo')} className={CAMPO} />
                        </label>
                        {errors.nombreModelo && <p id={`${id}-nombreModelo`} role="alert" className="text-red-700 text-sm mt-1">{errors.nombreModelo.message}</p>}
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                        <label className={ETIQUETA}>
                            Operación
                            <select {...register('tipoOperacion')} className={CAMPO}>
                                <option value="VENTA">Venta</option>
                                <option value="ARRIENDO">Arriendo</option>
                            </select>
                        </label>
                        <label className={ETIQUETA}>
                            Tipo de vivienda
                            <select {...register('tipoVivienda')} className={CAMPO}>
                                {Object.entries(ETIQUETA_TIPO_VIVIENDA).map(([valor, etiqueta]) => (
                                    <option key={valor} value={valor}>{etiqueta}</option>
                                ))}
                            </select>
                        </label>
                    </div>
                </fieldset>

                <fieldset className={SECCION}>
                    <legend className={TITULO_SECCION}>Programa</legend>
                    <div className="grid grid-cols-1 min-[480px]:grid-cols-3 gap-2">
                        <div>
                            <label className={ETIQUETA}>
                                Dormitorios
                                <input {...register('dormitorios')} {...conError('dormitorios')} type="number" min="0" className={CAMPO} />
                            </label>
                            {errors.dormitorios && <p id={`${id}-dormitorios`} role="alert" className="text-red-700 text-sm mt-1">{errors.dormitorios.message}</p>}
                        </div>
                        <div>
                            <label className={ETIQUETA}>
                                Baños
                                <input {...register('banos')} {...conError('banos')} type="number" min="0" className={CAMPO} />
                            </label>
                            {errors.banos && <p id={`${id}-banos`} role="alert" className="text-red-700 text-sm mt-1">{errors.banos.message}</p>}
                        </div>
                        <div>
                            <label className={ETIQUETA}>
                                Estacionamientos
                                <input {...register('estacionamiento')} {...conError('estacionamiento')} type="number" min="0" className={CAMPO} />
                            </label>
                            {errors.estacionamiento && <p id={`${id}-estacionamiento`} role="alert" className="text-red-700 text-sm mt-1">{errors.estacionamiento.message}</p>}
                        </div>
                    </div>

                    <div className="grid grid-cols-1 min-[480px]:grid-cols-2 gap-2">
                        <div>
                            <label className={ETIQUETA}>
                                Superficie construida (m²)
                                <input {...register('superficieConstruida')} {...conError('superficieConstruida')} type="number" step="0.01" className={CAMPO} />
                            </label>
                            {errors.superficieConstruida && <p id={`${id}-superficieConstruida`} role="alert" className="text-red-700 text-sm mt-1">{errors.superficieConstruida.message}</p>}
                        </div>
                        <div>
                            <label className={ETIQUETA}>
                                {esCasa ? 'Superficie terreno (m²)' : 'Superficie terreno (m², opcional)'}
                                <input {...register('superficieTerreno')} {...conError('superficieTerreno')} type="number" step="0.01" className={CAMPO} />
                            </label>
                            {errors.superficieTerreno && <p id={`${id}-superficieTerreno`} role="alert" className="text-red-700 text-sm mt-1">{errors.superficieTerreno.message}</p>}
                        </div>
                    </div>

                    {esCasa && revision && normativaActual && (
                        <div role="status" className={`rounded-lg border px-3 py-2 text-sm ${revision.exceso > 0 ? 'border-amber-200 bg-amber-50 text-amber-900' : 'text-gray-600'}`}>
                            <p className="font-medium">Plan regulador{normativaActual.zona && ` (zona ${normativaActual.zona})`}</p>
                            <ul className="mt-1">
                                {revision.maximoConstruido !== null && (
                                    <li>
                                        Máximo construido: {formatearNumero(revision.maximoConstruido)} m²
                                        (coef. {formatearNumero(normativaActual.coefConstructibilidad ?? 0)} × {formatearNumero(Number(watch('superficieTerreno')))} m² de terreno)
                                    </li>
                                )}
                                {revision.exceso > 0 && (
                                    <li className="font-medium">Este modelo supera el máximo en {formatearNumero(revision.exceso)} m². Revísalo con el arquitecto antes de publicarlo.</li>
                                )}
                                {revision.maximoPrimerPiso !== null && (
                                    <li>
                                        Primer piso máx.: {formatearNumero(revision.maximoPrimerPiso)} m²
                                        (ocupación de suelo {formatearNumero((normativaActual.coefOcupacionSuelo ?? 0) * 100, 0)} %), solo como referencia
                                    </li>
                                )}
                            </ul>
                        </div>
                    )}
                    {esCasa && sinCoeficientes && (
                        <p className="text-xs text-gray-500">
                            Este proyecto no tiene coeficientes cargados en su normativa, por eso no se puede calcular el máximo construido.{' '}
                            <Link href={`/admin/proyectos/${idProyecto}`} className="underline">Completar la normativa</Link>
                        </p>
                    )}

                    <label className="flex items-center gap-2 text-sm">
                        <input type="checkbox" {...register('mascotas')} />
                        Permite mascotas
                    </label>

                    <div>
                        <p className="text-sm mb-2">Características</p>
                        <div className="grid grid-cols-1 min-[480px]:grid-cols-2 gap-1">
                            {caracteristica.map((c) => (
                                <label key={c.id} className="flex items-center gap-2 text-sm">
                                    <input
                                        type="checkbox"
                                        checked={caracteristicaSeleccionadas.includes(c.id)}
                                        onChange={() => mostrarCaracteristicas(c.id)}
                                    />
                                    {c.nombre}
                                </label>
                            ))}
                        </div>
                    </div>
                </fieldset>

                <fieldset className={SECCION}>
                    <legend className={TITULO_SECCION}>Precio</legend>
                    <div className="grid grid-cols-2 gap-2">
                        <div>
                            <label className={ETIQUETA}>
                                Precio
                                <input {...register('precio')} {...conError('precio')} type="number" step="0.0001" min="0" className={CAMPO} />
                            </label>
                            {errors.precio && <p id={`${id}-precio`} role="alert" className="text-red-700 text-sm mt-1">{errors.precio.message}</p>}
                        </div>
                        <label className={ETIQUETA}>
                            Moneda
                            <select {...register('moneda')} className={CAMPO}>
                                <option value="UF">UF</option>
                                <option value="CLP">CLP</option>
                            </select>
                        </label>
                    </div>

                    <div>
                        <label className={ETIQUETA}>
                            {esCasa ? 'Gastos comunes mensuales en $ (si es condominio)' : 'Gastos comunes mensuales en $ (opcional)'}
                            <input {...register('gastosComunes')} {...conError('gastosComunes')} type="number" min="0" step="1" className={CAMPO} />
                        </label>
                        {errors.gastosComunes && <p id={`${id}-gastosComunes`} role="alert" className="text-red-700 text-sm mt-1">{errors.gastosComunes.message}</p>}
                    </div>

                    <div className="flex flex-wrap gap-4 text-sm" role="group" aria-label="Apto para subsidio">
                        <span>Apto para subsidio:</span>
                        {SUBSIDIOS.map((s) => (
                            <label key={s} className="flex items-center gap-2">
                                <input type="checkbox" value={s} {...register('subsidios')} />
                                {s}
                            </label>
                        ))}
                    </div>

                    <div>
                        <label className={ETIQUETA}>
                            Bono o promoción (opcional)
                            <input {...register('bono')} {...conError('bono')} maxLength={150} placeholder="Ej.: Bono pie 10%" className={CAMPO} />
                        </label>
                        {errors.bono && <p id={`${id}-bono`} role="alert" className="text-red-700 text-sm mt-1">{errors.bono.message}</p>}
                    </div>

                    {esVenta && (
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                            <div>
                                <label className={ETIQUETA}>
                                    Descuento sobre el precio, % (opcional)
                                    <input {...register('descuentoPct')} {...conError('descuentoPct')} type="number" min="0.01" max="30" step="0.01" placeholder="Ej.: 5" className={CAMPO} />
                                </label>
                                {errors.descuentoPct && <p id={`${id}-descuentoPct`} role="alert" className="text-red-700 text-sm mt-1">{errors.descuentoPct.message}</p>}
                            </div>
                            <div>
                                <label className={ETIQUETA}>
                                    Pie en cuotas, n.º de cuotas (opcional)
                                    <input {...register('pieCuotas')} {...conError('pieCuotas')} type="number" min="1" max="60" step="1" placeholder="Ej.: 36" className={CAMPO} />
                                </label>
                                {errors.pieCuotas && <p id={`${id}-pieCuotas`} role="alert" className="text-red-700 text-sm mt-1">{errors.pieCuotas.message}</p>}
                            </div>
                            <div>
                                <label className={ETIQUETA}>
                                    Préstamo para el pie, % del precio (opcional)
                                    <input {...register('prestamoPiePct')} {...conError('prestamoPiePct')} type="number" min="0.01" max="30" step="0.01" placeholder="Ej.: 10" className={CAMPO} />
                                </label>
                                {errors.prestamoPiePct && <p id={`${id}-prestamoPiePct`} role="alert" className="text-red-700 text-sm mt-1">{errors.prestamoPiePct.message}</p>}
                            </div>
                        </div>
                    )}
                </fieldset>

                <fieldset className={SECCION}>
                <legend className={TITULO_SECCION}>Archivos</legend>
                <div>
                    <p className="text-sm mb-2">Imagen principal{modelo && ' (elige una solo si quieres reemplazarla)'}</p>
                    {modelo?.imgPrincipal && !archivoImagen && (
                        <img src={modelo.imgPrincipal} alt="Imagen actual" className="w-32 h-24 object-cover rounded-lg border mb-2" />
                    )}
                    <SubidaImagen archivoSeleccionado={setArchivoImagen} progreso={progresoImagen} subiendo={subiendoImagen} />
                    {errors.imgPrincipal && <p role="alert" className="text-red-700 text-sm mt-1">{errors.imgPrincipal.message}</p>}
                </div>

                <div>
                    <p className="text-sm mb-2">Modelo 3D (.glb o .gltf, opcional)</p>
                    {modelo?.modelo3dUrl && (
                        <label className="flex items-center gap-2 text-sm mb-2">
                            <input type="checkbox" {...register('quitarModelo3d')} />
                            Quitar el modelo 3D actual
                        </label>
                    )}
                    {!quitarModelo3d && (
                        <SubidaModelo3d archivoSeleccionado={setArchivoModelo3D} progreso={progresoModelo3d} subiendo={subiendoModelo3D} />
                    )}
                    <p className="text-xs text-gray-500 mt-1">Sin modelo 3D la ficha muestra la imagen principal.</p>
                    {urlPrevia3d && (
                        <div className="mt-4 flex flex-col gap-2">
                            <p className="text-sm font-medium">Vista inicial del 3D</p>
                            <p className="text-xs text-gray-600">Gira y acerca el modelo hasta que la casa se vea bien. Para moverlo de lado usa clic derecho o dos dedos. Luego presiona «Usar esta vista».</p>
                            <Visor3D key={urlPrevia3d} idModelo={modelo?.id ?? ''} modeloUrl={urlPrevia3d} titulo={watch('nombreModelo') || 'el modelo'}
                                altura={320} rotarAutomatico={false} camara={vista3d?.camara} objetivo={vista3d?.objetivo} alUsarVista={setVista3d} />
                            <div className="flex flex-wrap items-center gap-2 text-sm">
                                <span role="status" className="text-gray-700">
                                    {vista3d ? <>Vista elegida: <code>{vista3d.camara}</code>. Se guarda junto con el modelo.</> : 'Vista automática.'}
                                </span>
                                {vista3d && (
                                    <button type="button" onClick={() => setVista3d(null)} className={`${PANEL_SECUNDARIO} ${COMPACTO}`}>
                                        Volver a la automática
                                    </button>
                                )}
                            </div>
                        </div>
                    )}
                </div>

                <div>
                    <p className="text-sm mb-2">Plano de planta (imagen, opcional)</p>
                    {modelo?.planoUrl && (
                        <>
                            {!archivoPlano && !quitarPlano && <img src={modelo.planoUrl} alt="Plano actual" className="w-32 h-24 object-contain rounded-lg border mb-2" />}
                            <label className="flex items-center gap-2 text-sm mb-2">
                                <input type="checkbox" {...register('quitarPlano')} />
                                Quitar el plano actual
                            </label>
                        </>
                    )}
                    {!quitarPlano && (
                        <SubidaImagen archivoSeleccionado={setArchivoPlano} progreso={progresoPlano} subiendo={subiendoPlano} />
                    )}
                </div>
                </fieldset>

                <fieldset className={SECCION}>
                <legend className={TITULO_SECCION}>Publicación</legend>
                {!modelo && esCasa && (
                    <div>
                        <label className={ETIQUETA}>
                            Unidades
                            <input type="number" min={1} max={9999} step={1} {...register('unidades')} {...conError('unidades')}
                                className={`${CAMPO} min-[480px]:max-w-xs`} />
                        </label>
                        {errors.unidades && <p id={`${id}-unidades`} role="alert" className="text-red-700 text-sm mt-1">{errors.unidades.message}</p>}
                    </div>
                )}
                {!modelo && !esCasa && (
                    <div className="grid grid-cols-1 min-[480px]:grid-cols-3 gap-2">
                        <div>
                            <label className={ETIQUETA}>
                                Piso desde
                                <input type="number" min={1} max={PISO_MAXIMO} step={1} {...register('pisoDesde')} {...conError('pisoDesde')} className={CAMPO} />
                            </label>
                            {errors.pisoDesde && <p id={`${id}-pisoDesde`} role="alert" className="text-red-700 text-sm mt-1">{errors.pisoDesde.message}</p>}
                        </div>
                        <div>
                            <label className={ETIQUETA}>
                                Piso hasta
                                <input type="number" min={1} max={PISO_MAXIMO} step={1} {...register('pisoHasta')} {...conError('pisoHasta')} className={CAMPO} />
                            </label>
                            {errors.pisoHasta && <p id={`${id}-pisoHasta`} role="alert" className="text-red-700 text-sm mt-1">{errors.pisoHasta.message}</p>}
                        </div>
                        <div>
                            <label className={ETIQUETA}>
                                Terminación
                                <input {...register('terminacion')} {...conError('terminacion')} maxLength={3} placeholder="Ej.: 01" className={CAMPO} />
                            </label>
                            {errors.terminacion && <p id={`${id}-terminacion`} role="alert" className="text-red-700 text-sm mt-1">{errors.terminacion.message}</p>}
                        </div>
                        <p className="text-xs text-gray-500 min-[480px]:col-span-3">
                            Del piso 1 al 10 con terminación 01 se crean el 101, 201 y así hasta el 1001. Para otra terminación, agrega otra tanda en la sección Unidades.
                        </p>
                    </div>
                )}
                {modelo && (
                    <p className="text-sm text-gray-600">Las unidades de este modelo se agregan, renumeran y eliminan en la sección Unidades, arriba.</p>
                )}
                <label className="flex items-center gap-2 text-sm">
                    <input type="checkbox" {...register('publicado')} />
                    Publicado en el catálogo
                </label>
                <p className="text-xs text-gray-500 -mt-2">
                    El estado (disponible, reservado o vendido) se calcula con las reservas.
                    Sin publicar queda como borrador: solo se ve en este panel.
                </p>
                </fieldset>

                {error && <p role="alert" className="text-red-700 text-sm">{error}</p>}

                <button
                    type="submit"
                    disabled={isSubmitting || subiendoImagen || subiendoModelo3D || subiendoPlano}
                    className={`${PANEL_PRIMARIO} ${NORMAL}`}
                >
                    {subiendoImagen ? 'Subiendo imagen…' : subiendoModelo3D ? 'Subiendo modelo 3D…' : subiendoPlano ? 'Subiendo plano…' : isSubmitting ? 'Guardando…' : modelo ? 'Guardar cambios' : 'Crear modelo de casa'}
                </button>
            </form>
    )
}
