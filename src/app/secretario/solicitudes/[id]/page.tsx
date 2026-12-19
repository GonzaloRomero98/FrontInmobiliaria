'use client'

import Link from "next/link";
import { CargandoLista, ErrorCarga } from "@/components/panel/Tablero";
import { useParams, useRouter } from "next/navigation";
import { FormEvent, ReactNode, useCallback, useEffect, useState } from "react";
import { avisar, confirmar } from "@/components/Dialogos";
import { usePanel } from "@/components/panel/PanelLayout";
import { CELULAR_VALIDO, enlaceWhatsApp, formatearCLP, formatearFechaHora, formatearNumero, formatearPrecio, MENSAJE_CELULAR, normalizarCelular, normalizarRut, rutValido } from "@/lib/formato";
import { ETIQUETA_ESTADO_LOCAL } from "@/types/proyecto";
import { cambiarEstadoReserva, crearReserva, devolverReserva, modeloDelConflicto } from "@/services/reserva.service";
import { cambiarEstadoArriendo, obtenerPlano } from "@/services/unidad.service";
import PlanoUnidades from "@/components/panel/PlanoUnidades";
import { ETIQUETA_ESTADO_UNIDAD, PlanoProyecto, UnidadConEstado } from "@/types/unidad";
import { ETIQUETA_ESTADO_RESERVA, Reserva } from "@/types/reserva";
import type { ModeloCasa } from "@/types/modeloCasa";
import { mensajeError } from "@/lib/errores";
import {
    actualizarVisita, agendarContacto, agregarNota, corregirDatosSolicitud, DatosContacto, descartarSolicitud, destinoSolicitud, eliminarDatosPersona,
    etiquetaDestino, EVENTO_SOLICITUDES_ACTUALIZADAS, FichaSolicitud, getSolicitud, marcarContactado, reactivarSolicitud,
} from "@/services/solicitud.service";
import {
    CLAVE_ULTIMA_BANDEJA, COLOR_VISITA, ETIQUETA_ETAPA, ETIQUETA_MOTIVO, ETIQUETA_ORIGEN, ETIQUETA_VISITA, folioCotizacion, MotivoDescarte,
    textoMotivo, TONO_ETAPA, visitaAbierta as estaAbierta,
} from "@/types/solicitud";
import SelectorVisita, { visitaCompleta } from "@/components/SelectorVisita";
import TextoBoton from "@/components/TextoBoton";
import { diaChile, sumarDias, textoProximoContacto } from "@/lib/horarioSala";
import { PANEL_PAGINA, SUPERFICIE, PANEL_PRIMARIO, PANEL_SECUNDARIO, PANEL_PELIGRO, PANEL_EXITO, COMPACTO, PILDORA, TONO, CAMPO_PANEL } from "@/lib/estilos";

function Seccion({ titulo, accion, children }: { titulo: string; accion?: ReactNode; children: ReactNode }) {
    return (
        <section className={`${SUPERFICIE} p-5 flex flex-col gap-3`} aria-label={titulo}>
            <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-semibold">{titulo}</h2>
                {accion}
            </div>
            {children}
        </section>
    );
}

const boton = `${PANEL_SECUNDARIO} ${COMPACTO}`;

const CAMPOS_CONTACTO: [keyof DatosContacto, string, string][] = [
    ['nombre', 'Nombre', 'text'], ['apellido', 'Apellido', 'text'], ['correo', 'Correo', 'email'], ['celular', 'Celular', 'tel'],
];

export default function FichaCliente() {
    const { id } = useParams<{ id: string }>();
    const [ficha, setFicha] = useState<FichaSolicitud | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [ocupado, setOcupado] = useState(false);
    const [nota, setNota] = useState('');
    const [nuevaFecha, setNuevaFecha] = useState<string | null>(null);
    // null mientras no se están corrigiendo los datos de contacto.
    const [datos, setDatos] = useState<DatosContacto | null>(null);
    const router = useRouter();
    const esAdmin = usePanel().perfil?.rol.nombre === 'ADMIN';

    const [ahora, setAhora] = useState(0);
    // Para volver a la misma vista de la bandeja. Se lee después de montar para evitar errores de hidratación.
    const [volver, setVolver] = useState('/secretario/solicitudes');
    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect -- sessionStorage solo existe en el navegador, por eso se lee después de montar
        try { setVolver(sessionStorage.getItem(CLAVE_ULTIMA_BANDEJA) ?? '/secretario/solicitudes'); } catch { /* Sin almacenamiento se usa la bandeja por defecto. */ }
    }, []);

    const cargar = useCallback(() =>
        getSolicitud(id).then((f) => { setFicha(f); setAhora(Date.now()); }).catch(() => setError('No se pudo cargar la solicitud')), [id]);
    useEffect(() => { cargar(); }, [cargar]);

    const alCambiar = () => { cargar(); window.dispatchEvent(new Event(EVENTO_SOLICITUDES_ACTUALIZADAS)); };

    // Ejecuta la acción, recarga la ficha y avisa al menú, porque el contador de pendientes puede cambiar.
    async function hacer(accion: () => Promise<unknown>, porDefecto: string) {
        setOcupado(true);
        try {
            await accion();
            await cargar();
            window.dispatchEvent(new Event(EVENTO_SOLICITUDES_ACTUALIZADAS));
            return true;
        } catch (err) {
            avisar(mensajeError(err, porDefecto), { error: true });
            return false;
        } finally {
            setOcupado(false);
        }
    }

    async function guardarNota(e: FormEvent) {
        e.preventDefault();
        const texto = nota.trim();
        await hacer(async () => {
            await agregarNota(id, texto);
            setNota((actual) => actual.trim() === texto ? '' : actual);
        }, 'No se pudo guardar la nota');
    }

    async function guardarFecha(e: FormEvent) {
        e.preventDefault();
        // El valor viene en hora local del navegador y la API la recibe en UTC.
        if (nuevaFecha && visitaCompleta(nuevaFecha) && await hacer(() => actualizarVisita(id, { fecha: new Date(nuevaFecha).toISOString() }), 'No se pudo guardar la visita')) {
            setNuevaFecha(null);
        }
    }

    // Solo se envían los campos que cambiaron; la API normaliza el celular y deja la nota.
    async function guardarDatos(e: FormEvent) {
        e.preventDefault();
        if (!ficha || !datos) return;
        const cambios = Object.fromEntries(CAMPOS_CONTACTO
            .map(([campo]) => [campo, datos[campo].trim()])
            .filter(([campo, valor]) => valor !== ficha[campo as keyof DatosContacto]));
        if (Object.keys(cambios).length === 0 || await hacer(() => corregirDatosSolicitud(id, cambios), 'No se pudieron corregir los datos')) {
            setDatos(null);
        }
    }

    // Derecho de supresión: borra todas las solicitudes de la persona, no solo esta.
    async function eliminarPersona() {
        if (!ficha) return;
        const { correo } = ficha;
        await confirmar({
            titulo: 'Eliminar los datos de esta persona',
            mensaje: `Se eliminarán todas las solicitudes de ${correo}, con sus notas y cotizaciones. No se puede deshacer.`,
            boton: 'Eliminar datos',
            peligroso: true,
            accion: async () => {
                try {
                    const eliminadas = await eliminarDatosPersona(correo);
                    window.dispatchEvent(new Event(EVENTO_SOLICITUDES_ACTUALIZADAS));
                    avisar(eliminadas === 1 ? `Se eliminó la solicitud de ${correo}.` : `Se eliminaron ${eliminadas} solicitudes de ${correo}.`);
                    router.push(volver);
                } catch (err) {
                    return mensajeError(err, 'No se pudieron eliminar los datos');
                }
            },
        });
    }

    if (error) return <ErrorCarga volverHref={volver} volverTexto="Solicitudes" mensaje={error} />;
    if (!ficha) return <main className={PANEL_PAGINA}><Link href={volver} className="text-sm text-gray-600 hover:underline">← Solicitudes</Link><div className="mt-4"><CargandoLista filas={3} alto="h-40" etiqueta="Cargando la solicitud" /></div></main>;

    // Una consulta por un local de strip center no tiene visita, cotización ni reserva: su estado se cambia en Locales.
    // Una consulta de arriendo por una casa (unidad) tampoco se cotiza ni se reserva.
    const { modeloCasa: modelo, local, unidad } = ficha;
    const destino = destinoSolicitud(ficha);
    // Una venta devuelta ya no cuenta como reserva: la casa quedó libre y se puede reservar de nuevo.
    const reserva = ficha.reservas?.find((r) => r.estado === 'RESERVADA' || r.estado === 'VENDIDA');
    const devuelta = reserva ? undefined : ficha.reservas?.find((r) => r.estado === 'DEVUELTA');
    const reservaMostrada = reserva ?? devuelta;
    const visitaPasada = ficha.visitaPreferida !== null && new Date(ficha.visitaPreferida).getTime() <= ahora;
    const visitaAbierta = estaAbierta(ficha.visitaEstado);
    const conSala = !!modelo?.proyecto.salaDireccion;

    return (
        <main className={`${PANEL_PAGINA} flex flex-col gap-5`}>
            <div>
                <Link href={volver} className="text-sm text-gray-500 hover:underline">← Solicitudes</Link>
                <div className="flex flex-wrap items-center gap-3 mt-1">
                    <h1 className="text-2xl font-bold">{ficha.nombre} {ficha.apellido}</h1>
                    <span className={`${PILDORA} ${TONO_ETAPA[ficha.etapa]}`}>
                        <span className="sr-only">Etapa: </span>{ETIQUETA_ETAPA[ficha.etapa]}
                    </span>
                    {reservaMostrada && <span className={`${PILDORA} ${TONO.neutro}`}>
                        {ETIQUETA_ESTADO_RESERVA[reservaMostrada.estado]}{reservaMostrada.lote && ` · Lote ${reservaMostrada.lote}`}
                    </span>}
                </div>
                <p className="text-sm text-gray-600 mt-1">
                    {destino.proyecto} — {etiquetaDestino(ficha)} · Llegó por {ETIQUETA_ORIGEN[ficha.origen].toLowerCase()} el {formatearFechaHora(ficha.creadoEn)}
                </p>
            </div>

            <SeccionProximoContacto ficha={ficha} ahora={ahora} ocupado={ocupado} reservada={!!reserva} hacer={hacer} alCambiar={alCambiar} />

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <Seccion titulo="Contacto" accion={datos === null && (
                    <div className="flex flex-wrap gap-2">
                        <button type="button" onClick={() => setDatos({ nombre: ficha.nombre, apellido: ficha.apellido, correo: ficha.correo, celular: ficha.celular })}
                            className={boton}>
                            Editar datos
                        </button>
                        {!ficha.contactado && (
                            <button type="button" disabled={ocupado} onClick={() => hacer(() => marcarContactado(id), 'No se pudo marcar como contactada')} className={boton}>
                                Marcar contactada
                            </button>
                        )}
                    </div>
                )}>
                    {datos === null ? (
                        <>
                            <a href={`mailto:${ficha.correo}`} className="underline">{ficha.correo}</a>
                            <a href={enlaceWhatsApp({ ...ficha, ...destino })} target="_blank" rel="noreferrer"
                                className="text-green-700 underline">WhatsApp {ficha.celular}</a>
                        </>
                    ) : (
                        <form onSubmit={guardarDatos} className="flex flex-col gap-2">
                            {CAMPOS_CONTACTO.map(([campo, etiqueta, tipo], i) => (
                                <label key={campo} className="flex flex-col gap-1 text-sm">
                                    {etiqueta}
                                    <input type={tipo} value={datos[campo]} onChange={(e) => {
                                        // El navegador bloquea el envío y marca el campo, igual que con required.
                                        if (campo === 'celular') e.target.setCustomValidity(CELULAR_VALIDO.test(normalizarCelular(e.target.value)) ? '' : MENSAJE_CELULAR);
                                        setDatos({ ...datos, [campo]: e.target.value });
                                    }}
                                        required maxLength={200} autoFocus={i === 0} className={CAMPO_PANEL} />
                                </label>
                            ))}
                            <p className="text-xs text-gray-500">Queda una nota en el seguimiento con los campos corregidos, sin el valor anterior.</p>
                            <div className="flex gap-2 self-end">
                                <button type="submit" disabled={ocupado} className={`${PANEL_PRIMARIO} ${COMPACTO}`}>
                                    <TextoBoton ocupado={ocupado} texto="Guardar" textoOcupado="Guardando…" />
                                </button>
                                <button type="button" onClick={() => setDatos(null)} className={boton}>Cancelar</button>
                            </div>
                        </form>
                    )}
                    {ficha.mensaje && <p className="text-sm text-gray-700 border-l-4 border-gray-200 pl-3 whitespace-pre-line wrap-anywhere">{ficha.mensaje}</p>}
                </Seccion>

                {local ? (
                    <Seccion titulo={`Local ${local.numero}`} accion={<Link href="/secretario/locales" className={boton}>Ir a Locales</Link>}>
                        <p className="flex flex-wrap items-center gap-2 text-sm">
                            <span className={`${PILDORA} ${local.estado === 'DISPONIBLE' ? TONO.exito : TONO.neutro}`}>{ETIQUETA_ESTADO_LOCAL[local.estado]}</span>
                            {formatearNumero(local.superficie)} m² · {formatearPrecio(local.renta, local.moneda)} al mes
                        </p>
                        <p className="text-sm text-gray-600">
                            Los locales no se cotizan ni se reservan, y la visita se coordina por teléfono. Cuando el arriendo se cierre, márcalo arrendado en Locales.
                        </p>
                    </Seccion>
                ) : (
                <Seccion titulo="Visita a la sala de ventas">
                    {ficha.visitaPreferida && ficha.visitaEstado ? (
                        <>
                            <p className="flex flex-wrap items-center gap-2">
                                <span className="font-medium">{formatearFechaHora(ficha.visitaPreferida)}</span>
                                <span className={`${PILDORA} ${COLOR_VISITA[ficha.visitaEstado]}`}>{ETIQUETA_VISITA[ficha.visitaEstado]}</span>
                            </p>
                            {nuevaFecha === null && (
                                <div className="flex flex-wrap gap-2">
                                    {ficha.visitaEstado === 'POR_CONFIRMAR' && !visitaPasada && (
                                        <button type="button" disabled={ocupado} className={boton}
                                            onClick={() => hacer(() => actualizarVisita(id, { estado: 'CONFIRMADA' }), 'No se pudo confirmar la visita')}>
                                            Confirmar visita
                                        </button>
                                    )}
                                    {visitaPasada && visitaAbierta && (
                                        <>
                                            <button type="button" disabled={ocupado} className={boton}
                                                onClick={() => hacer(() => actualizarVisita(id, { estado: 'ASISTIO' }), 'No se pudo guardar la asistencia')}>
                                                Asistió
                                            </button>
                                            <button type="button" disabled={ocupado} className={boton}
                                                onClick={() => hacer(() => actualizarVisita(id, { estado: 'NO_ASISTIO' }), 'No se pudo guardar la asistencia')}>
                                                No asistió
                                            </button>
                                        </>
                                    )}
                                    {ficha.visitaEstado !== 'ASISTIO' && (
                                        <button type="button" onClick={() => setNuevaFecha('')} className={boton}>Reagendar</button>
                                    )}
                                </div>
                            )}
                        </>
                    ) : conSala ? (
                        nuevaFecha === null && (
                            <div className="flex flex-wrap items-center gap-2">
                                <p className="text-sm text-gray-600">Sin visita agendada.</p>
                                <button type="button" onClick={() => setNuevaFecha('')} className={boton}>Agendar visita</button>
                            </div>
                        )
                    ) : (
                        <p className="text-sm text-gray-600">El proyecto no tiene sala de ventas.</p>
                    )}
                    {nuevaFecha !== null && (
                        <form onSubmit={guardarFecha} className="flex flex-col gap-3">
                            <p className="text-sm font-medium">Nueva fecha (queda confirmada)</p>
                            <SelectorVisita horarios={modelo?.proyecto.salaHorarios ?? null} horario={modelo?.proyecto.salaHorario} valor={nuevaFecha}
                                onCambio={setNuevaFecha} otraHora claseEtiqueta="flex flex-col gap-1 text-sm" claseCampo="border border-borde-campo rounded-lg px-3 py-1.5" />
                            <div className="flex gap-2">
                                <button type="submit" disabled={ocupado} className={`${PANEL_PRIMARIO} ${COMPACTO}`}>Guardar</button>
                                <button type="button" onClick={() => setNuevaFecha(null)} className={boton}>Cancelar</button>
                            </div>
                        </form>
                    )}
                </Seccion>
                )}
            </div>

            {unidad && <SeccionArriendo idSolicitud={id} unidad={unidad} alCambiar={alCambiar} />}

            <Seccion titulo="Seguimiento">
                <form onSubmit={guardarNota} className="flex flex-col gap-2">
                    <label htmlFor="nota" className="sr-only">Nueva nota</label>
                    <textarea id="nota" value={nota} onChange={(e) => setNota(e.target.value)} rows={2} maxLength={2000} required
                        placeholder="Ej.: llamé y no contestó; pidió cotización con 20 % de pie" className={CAMPO_PANEL} />
                    <button type="submit" disabled={ocupado || !nota.trim()} className={`self-end ${PANEL_PRIMARIO} ${COMPACTO}`}>
                        Agregar nota
                    </button>
                </form>
                {ficha.notas.length === 0 ? (
                    <p className="text-sm text-gray-500">Todavía no hay notas. Las notas no se editan: para corregir, agrega otra.</p>
                ) : (
                    <ol className="flex flex-col gap-3">
                        {ficha.notas.map((n) => (
                            <li key={n.id} className="text-sm border-l-4 border-marca/30 pl-3">
                                <p className="whitespace-pre-line wrap-anywhere">{n.texto}</p>
                                {n.solicitudRelacionada && (
                                    <Link href={`/secretario/solicitudes/${n.solicitudRelacionada.id}`} className="inline-block py-1 text-acento underline">Ver solicitud</Link>
                                )}
                                <p className="text-xs text-gray-500 mt-0.5">{n.usuario?.nombre ?? 'Usuario eliminado'} · {formatearFechaHora(n.creadoEn)}</p>
                            </li>
                        ))}
                    </ol>
                )}
            </Seccion>

            {modelo && !unidad && <>
            <Seccion titulo="Cotizaciones" accion={
                <Link href={`/secretario/cotizacion/${id}`} className={boton}>Nueva cotización</Link>
            }>
                {ficha.cotizaciones.length === 0 ? (
                    <p className="text-sm text-gray-500">Aún no se le ha enviado ninguna cotización.</p>
                ) : (
                    <ul className="divide-y">
                        {ficha.cotizaciones.map((c) => (
                            <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                                <span>
                                    <span className="font-semibold">{folioCotizacion(c.folio)}</span>
                                    {' · '}{c.datos.nombreModelo} · {formatearPrecio(c.datos.precio, c.datos.moneda)}
                                    <span className="block text-xs text-gray-500">{c.usuario?.nombre ?? 'Usuario eliminado'} · {formatearFechaHora(c.creadoEn)}</span>
                                </span>
                                <Link href={`/secretario/cotizacion/${id}?folio=${c.id}`} className={boton}>Ver o reimprimir</Link>
                            </li>
                        ))}
                    </ul>
                )}
            </Seccion>

            <SeccionReserva idSolicitud={id} modelo={modelo} nombreCliente={ficha.nombre} reserva={reserva} devuelta={devuelta} esAdmin={esAdmin} descartada={!!ficha.descartadoEn} alCambiar={alCambiar} />
            </>}

            {esAdmin && (
                <Seccion titulo="Datos personales">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <p className="text-sm text-gray-600 max-w-prose">
                            Si la persona pide borrar sus datos, se eliminan todas sus solicitudes ({ficha.correo}) con sus notas y cotizaciones.
                            Si alguna tiene una reserva o una venta, no se borra nada.
                        </p>
                        <button type="button" onClick={eliminarPersona}
                            className={`${PANEL_PELIGRO} ${COMPACTO}`}>
                            Eliminar datos de esta persona
                        </button>
                    </div>
                </Seccion>
            )}
        </main>
    );
}

// DEVUELTA lo pone solo la devolución de una venta, no se elige al descartar.
const MOTIVOS = Object.entries(ETIQUETA_MOTIVO).filter(([valor]) => valor !== 'DEVUELTA') as [MotivoDescarte, string][];

// Próximo contacto y descarte. Una descartada muestra su motivo y se puede reactivar; no se le agenda contacto.
function SeccionProximoContacto({ ficha, ahora, ocupado, reservada, hacer, alCambiar }: {
    ficha: FichaSolicitud; ahora: number; ocupado: boolean; reservada: boolean;
    hacer: (accion: () => Promise<unknown>, porDefecto: string) => Promise<boolean>; alCambiar: () => void;
}) {
    const [fecha, setFecha] = useState(ficha.proximoContacto ?? '');
    const hoy = diaChile(new Date(ahora));
    const contacto = ficha.proximoContacto ? textoProximoContacto(ficha.proximoContacto, ahora) : null;

    async function guardar(e: FormEvent) {
        e.preventDefault();
        await hacer(() => agendarContacto(ficha.id, fecha), 'No se pudo guardar el próximo contacto');
    }

    async function quitar() {
        if (await hacer(() => agendarContacto(ficha.id, null), 'No se pudo quitar el próximo contacto')) setFecha('');
    }

    async function descartar() {
        await confirmar({
            titulo: 'Descartar la solicitud',
            mensaje: (
                // El texto de "Otro" solo se muestra si ese motivo está elegido.
                <div className="group flex flex-col gap-3">
                    <p>Sale de la bandeja de pendientes. Puedes reactivarla después.</p>
                    <fieldset className="flex flex-col gap-1">
                        <legend className="font-medium text-gray-900 mb-1">Motivo</legend>
                        {MOTIVOS.map(([valor, etiqueta], i) => (
                            <label key={valor} className="flex items-center gap-2 min-h-11 md:min-h-8">
                                <input type="radio" name="motivo" value={valor} required={i === 0} className="w-4 h-4" />
                                {etiqueta}
                            </label>
                        ))}
                    </fieldset>
                    <label className="hidden group-has-[input[value=OTRO]:checked]:flex flex-col gap-1 font-medium text-gray-900">
                        ¿Cuál fue el motivo?
                        <input name="detalle" maxLength={200} className={CAMPO_PANEL} />
                    </label>
                </div>
            ),
            boton: 'Descartar',
            peligroso: true,
            accion: async (_valor, datos) => {
                const motivo = datos.get('motivo') as MotivoDescarte;
                const detalle = String(datos.get('detalle') ?? '').trim();
                if (motivo === 'OTRO' && !detalle) return 'Escribe el motivo del descarte.';
                try {
                    await descartarSolicitud(ficha.id, motivo, detalle);
                } catch (err) {
                    return mensajeError(err, 'No se pudo descartar la solicitud');
                }
                setFecha('');
                alCambiar();
            },
        });
    }

    if (ficha.descartadoEn && ficha.motivoDescarte) {
        return (
            <Seccion titulo="Solicitud descartada" accion={
                <button type="button" disabled={ocupado} onClick={() => hacer(() => reactivarSolicitud(ficha.id), 'No se pudo reactivar la solicitud')}
                    className={`${PANEL_EXITO} ${COMPACTO}`}>
                    Reactivar
                </button>
            }>
                <p className="text-sm">
                    <span className="font-medium">{textoMotivo(ficha.motivoDescarte, ficha.motivoDescarteDetalle)}</span>
                    <span className="text-gray-600"> · el {formatearFechaHora(ficha.descartadoEn)}</span>
                </p>
            </Seccion>
        );
    }

    return (
        <Seccion titulo="Próximo contacto" accion={!reservada && (
            <button type="button" disabled={ocupado} onClick={descartar} className={`${PANEL_PELIGRO} ${COMPACTO}`}>Descartar</button>
        )}>
            <form onSubmit={guardar} className="flex flex-wrap items-end gap-2">
                <label className="flex flex-col gap-1 text-sm">
                    Día para volver a llamar
                    <input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} required
                        min={hoy} max={sumarDias(hoy, 180)} className={CAMPO_PANEL} />
                </label>
                <button type="submit" disabled={ocupado || !fecha || fecha === ficha.proximoContacto} className={`${PANEL_PRIMARIO} ${COMPACTO}`}>Guardar</button>
                {ficha.proximoContacto && (
                    <button type="button" disabled={ocupado} onClick={quitar} className={boton}>Quitar</button>
                )}
            </form>
            {contacto && (
                <p className={`text-sm ${contacto.atrasado ? 'font-semibold text-amber-800' : 'text-gray-600'}`}>{contacto.texto}</p>
            )}
        </Seccion>
    );
}

// Consulta de arriendo por una casa: sin cotización ni reserva. Al cerrar el arriendo se marca arrendada y queda una nota.
function SeccionArriendo({ idSolicitud, unidad, alCambiar }: {
    idSolicitud: string; unidad: NonNullable<FichaSolicitud['unidad']>; alCambiar: () => void;
}) {
    const arrendar = unidad.arriendo === 'DISPONIBLE';

    async function cambiar() {
        await confirmar({
            titulo: arrendar ? `Marcar la casa ${unidad.numero} como arrendada` : `Volver a poner la casa ${unidad.numero} disponible`,
            mensaje: arrendar ? 'La casa deja de mostrarse en el sitio y de recibir consultas.' : 'La casa vuelve a mostrarse en el sitio y a recibir consultas de arriendo.',
            boton: arrendar ? 'Marcar arrendada' : 'Volver a disponible',
            accion: async () => {
                try {
                    await cambiarEstadoArriendo(unidad.id, arrendar ? 'ARRENDADA' : 'DISPONIBLE');
                } catch (err) {
                    return mensajeError(err, 'No se pudo cambiar el estado de la casa');
                }
                // La casa ya cambió: si falla solo la nota, se avisa en vez de dejar el diálogo abierto y repetir el cambio.
                try {
                    await agregarNota(idSolicitud, arrendar ? `Casa ${unidad.numero} marcada como arrendada.` : `Casa ${unidad.numero} vuelve a estar disponible para arriendo.`);
                } catch (err) {
                    avisar(`La casa cambió de estado, pero no se guardó la nota. ${mensajeError(err, '')}`.trim(), { error: true });
                }
                alCambiar();
            },
        });
    }

    return (
        <Seccion titulo={`Arriendo · Casa ${unidad.numero}`} accion={unidad.arriendo && (
            <button type="button" onClick={cambiar} className={boton}>{arrendar ? 'Marcar arrendada' : 'Volver a disponible'}</button>
        )}>
            <p className="flex flex-wrap items-center gap-2 text-sm">
                <span className={`${PILDORA} ${arrendar ? TONO.exito : TONO.neutro}`}>
                    {unidad.arriendo ? ETIQUETA_ESTADO_UNIDAD[arrendar ? 'EN_ARRIENDO' : 'ARRENDADA'] : 'Fuera del arriendo'}
                </span>
                {unidad.renta !== null && `${formatearCLP(unidad.renta)} al mes`}
            </p>
            <p className="text-sm text-gray-600">
                {unidad.arriendo ? 'No se cotiza ni se reserva. El contrato se firma fuera del sistema.' : 'La casa ya no está en arriendo. Esta consulta quedó solo como registro.'}
            </p>
        </Seccion>
    );
}

function SeccionReserva({ idSolicitud, modelo, nombreCliente, reserva, devuelta, esAdmin, descartada, alCambiar }: {
    idSolicitud: string; modelo: ModeloCasa; nombreCliente: string; reserva?: Reserva; devuelta?: Reserva; esAdmin: boolean; descartada: boolean; alCambiar: () => void;
}) {
    const router = useRouter();
    const [abierto, setAbierto] = useState(false);
    const [rut, setRut] = useState('');
    const [plano, setPlano] = useState<PlanoProyecto | null>(null);
    const [errorPlano, setErrorPlano] = useState(false);
    const [elegida, setElegida] = useState<UnidadConEstado | null>(null);
    const [errorRut, setErrorRut] = useState<string | null>(null);
    const [errorReserva, setErrorReserva] = useState<string | null>(null);
    const [guardando, setGuardando] = useState(false);

    const cargarPlano = useCallback(() => {
        setErrorPlano(false);
        return obtenerPlano(modelo.proyecto.id).then(setPlano).catch(() => setErrorPlano(true));
    }, [modelo.proyecto.id]);

    function abrir() {
        setAbierto(true); setRut(''); setElegida(null); setErrorRut(null); setErrorReserva(null);
        setPlano(null);
        cargarPlano();
    }

    // Con otro modelo la reserva queda en una solicitud nueva: se navega a ella. Si no, se recarga esta ficha.
    function terminar(idDestino: string) {
        setAbierto(false);
        window.dispatchEvent(new Event(EVENTO_SOLICITUDES_ACTUALIZADAS));
        if (idDestino === idSolicitud) alCambiar(); else router.push(`/secretario/solicitudes/${idDestino}`);
    }

    async function reservar(e: FormEvent) {
        e.preventDefault();
        if (!elegida) {
            setErrorReserva('Elige una unidad en el plano.');
            return;
        }
        const rutNormalizado = normalizarRut(rut);
        if (!rutValido(rutNormalizado)) {
            setErrorRut('RUT inválido, ej.: 12.345.678-5');
            return;
        }
        const pedido = { id_solicitud: idSolicitud, rut: rutNormalizado, id_unidad: elegida.id };
        setGuardando(true);
        setErrorReserva(null);
        try {
            terminar((await crearReserva(pedido)).idSolicitud);
        } catch (err) {
            const otro = modeloDelConflicto(err);
            if (otro) {
                await confirmar({
                    titulo: 'Reservar un lote de otro modelo',
                    mensaje: `El lote ${elegida.numero} es del modelo ${otro.nombreModelo}, no ${modelo.nombreModelo}. Se creará una solicitud nueva para ${otro.nombreModelo} con los datos de ${nombreCliente}.`,
                    boton: 'Crear solicitud y reservar',
                    accion: async () => {
                        try {
                            terminar((await crearReserva({ ...pedido, otroModelo: true })).idSolicitud);
                        } catch (err2) {
                            cargarPlano();
                            const mensaje = mensajeError(err2, 'No se pudo registrar la reserva');
                            // En borrador el lote sigue libre y la elección vale; en cualquier otro caso se suelta, como arriba.
                            if (mensaje !== 'Ese modelo está en borrador') setElegida(null);
                            return mensaje;
                        }
                    },
                });
            } else {
                setErrorReserva(mensajeError(err, 'No se pudo registrar la reserva'));
                // Si otro ejecutivo tomó la unidad, el plano debe mostrarla ocupada.
                cargarPlano();
                setElegida(null);
            }
        } finally {
            setGuardando(false);
        }
    }

    async function cambiar(actual: Reserva, estado: 'VENDIDA' | 'ANULADA') {
        const vender = estado === 'VENDIDA';
        // Ninguna de las dos se puede deshacer: una venta no se anula desde aquí y anular libera la unidad para otro cliente.
        await confirmar({
            titulo: vender ? 'Marcar la reserva como vendida' : 'Anular la reserva',
            mensaje: vender ? 'Ya no se podrá anular desde aquí.' : 'La unidad vuelve a quedar disponible para otro cliente.',
            boton: vender ? 'Marcar vendida' : 'Anular reserva',
            peligroso: !vender,
            accion: async () => {
                try {
                    await cambiarEstadoReserva(actual.id, estado);
                    alCambiar();
                } catch (err) {
                    return mensajeError(err, 'No se pudo actualizar la reserva');
                }
            },
        });
    }

    // Solo ADMIN. La respuesta trae la solicitud de antes de devolver, así que se recarga la ficha en vez de usarla.
    async function devolver(actual: Reserva) {
        await confirmar({
            titulo: 'Devuelta por no pago',
            mensaje: `La casa${actual.lote ? ` ${actual.lote}` : ''} vuelve a quedar libre y deja de contar como vendida. La venta queda en el historial.`,
            boton: 'Marcar devuelta',
            peligroso: true,
            accion: async () => {
                try {
                    await devolverReserva(actual.id);
                    alCambiar();
                } catch (err) {
                    return mensajeError(err, 'No se pudo marcar la venta como devuelta');
                }
            },
        });
    }

    return (
        <Seccion titulo="Reserva" accion={!reserva && !abierto && !descartada && (
            <button type="button" onClick={abrir} className={boton}>
                Reservar
            </button>
        )}>
            {reserva ? (
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm">
                        <span className="font-semibold">{ETIQUETA_ESTADO_RESERVA[reserva.estado]}</span>
                        {reserva.lote && ` · Lote ${reserva.lote}`}
                    </p>
                    {reserva.estado === 'VENDIDA' && esAdmin && (
                        <button type="button" onClick={() => devolver(reserva)} className={`${PANEL_PELIGRO} ${COMPACTO}`}>Devuelta por no pago</button>
                    )}
                    {reserva.estado === 'RESERVADA' && (
                        <div className="flex flex-wrap gap-2">
                            <button type="button" onClick={() => cambiar(reserva, 'VENDIDA')} className={boton}>Marcar vendida</button>
                            <button type="button" onClick={() => cambiar(reserva, 'ANULADA')}
                                className={`${PANEL_PELIGRO} ${COMPACTO}`}>
                                Anular reserva
                            </button>
                        </div>
                    )}
                </div>
            ) : abierto ? (
                <form onSubmit={reservar} className="flex flex-wrap items-start gap-3">
                    <div className="basis-full">
                        {errorPlano ? (
                            <p role="alert" className="text-sm text-red-700">
                                No se pudo cargar el plano.{' '}
                                <button type="button" onClick={cargarPlano} className="underline">Reintentar</button>
                            </p>
                        ) : plano ? (
                            <PlanoUnidades plano={plano} idModeloSolicitud={modelo.id} elegida={elegida?.id ?? null} alElegir={setElegida} />
                        ) : (
                            <CargandoLista filas={1} alto="h-32" etiqueta="Cargando el plano" />
                        )}
                    </div>
                    <p className="basis-full text-sm font-medium" aria-live="polite">
                        {elegida
                            ? `Unidad elegida: ${elegida.modelo.id === modelo.id ? elegida.numero : `Lote ${elegida.numero}, modelo ${elegida.modelo.nombreModelo}`}`
                            : 'Elige una unidad libre en el plano.'}
                    </p>
                    <label className="flex flex-col gap-1 text-sm">
                        RUT del comprador
                        <input value={rut} onChange={(e) => { setRut(e.target.value); setErrorRut(null); }} required maxLength={12} autoFocus
                            placeholder="12.345.678-5" aria-invalid={!!errorRut || undefined} className={CAMPO_PANEL} />
                        {errorRut && <span role="alert" className="text-red-700 text-xs">{errorRut}</span>}
                    </label>
                    <div className="flex gap-2 self-end">
                        <button type="submit" disabled={guardando || !elegida} className={`${PANEL_PRIMARIO} ${COMPACTO}`}>
                            <TextoBoton ocupado={guardando} texto="Guardar reserva" textoOcupado="Guardando…" />
                        </button>
                        <button type="button" onClick={() => setAbierto(false)} className={boton}>Cancelar</button>
                    </div>
                    {errorReserva && <p role="alert" className="basis-full text-red-700 text-sm">{errorReserva}</p>}
                </form>
            ) : (
                <p className="text-sm text-gray-600">
                    {devuelta && <span className="block font-semibold text-gray-900">{ETIQUETA_ESTADO_RESERVA.DEVUELTA}{devuelta.lote && ` · Lote ${devuelta.lote}`}. La venta queda en el historial.</span>}
                    {descartada ? 'Sin reserva. Para reservar, primero reactiva la solicitud.' : 'Sin reserva. Al reservar se descuenta una unidad del modelo.'}
                </p>
            )}
        </Seccion>
    );
}
