'use client'

import Link from "next/link";
import { CargandoLista, ErrorCarga } from "@/components/panel/Tablero";
import { useParams, useRouter } from "next/navigation";
import { FormEvent, ReactNode, useCallback, useEffect, useState } from "react";
import { avisar, confirmar } from "@/components/Dialogos";
import { usePanel } from "@/components/panel/PanelLayout";
import { enlaceWhatsApp, formatearFechaHora, formatearNumero, formatearPrecio, normalizarRut, rutValido } from "@/lib/formato";
import { ETIQUETA_ESTADO_LOCAL } from "@/types/proyecto";
import { cambiarEstadoReserva, crearReserva } from "@/services/reserva.service";
import { Reserva } from "@/types/reserva";
import { mensajeError } from "@/lib/errores";
import {
    actualizarVisita, agendarContacto, agregarNota, corregirDatosSolicitud, DatosContacto, descartarSolicitud, destinoSolicitud, eliminarDatosPersona,
    EVENTO_SOLICITUDES_ACTUALIZADAS, FichaSolicitud, getSolicitud, marcarContactado, reactivarSolicitud,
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
    const { modeloCasa: modelo, local } = ficha;
    const destino = destinoSolicitud(ficha);
    const reserva = ficha.reservas?.find((r) => r.estado !== 'ANULADA');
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
                    {reserva && <span className={`${PILDORA} ${TONO.neutro}`}>
                        {reserva.estado === 'VENDIDA' ? 'Vendida' : 'Reservada'}{reserva.lote && ` · ${reserva.lote}`}
                    </span>}
                </div>
                <p className="text-sm text-gray-600 mt-1">
                    {destino.proyecto} — {destino.modelo} · Llegó por {ETIQUETA_ORIGEN[ficha.origen].toLowerCase()} el {formatearFechaHora(ficha.creadoEn)}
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
                                    <input type={tipo} value={datos[campo]} onChange={(e) => setDatos({ ...datos, [campo]: e.target.value })}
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
                                <p className="text-xs text-gray-500 mt-0.5">{n.usuario?.nombre ?? 'Usuario eliminado'} · {formatearFechaHora(n.creadoEn)}</p>
                            </li>
                        ))}
                    </ol>
                )}
            </Seccion>

            {modelo && <>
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

            <SeccionReserva idSolicitud={id} reserva={reserva} descartada={!!ficha.descartadoEn} alCambiar={alCambiar} />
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

const MOTIVOS = Object.entries(ETIQUETA_MOTIVO) as [MotivoDescarte, string][];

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

function SeccionReserva({ idSolicitud, reserva, descartada, alCambiar }: { idSolicitud: string; reserva?: Reserva; descartada: boolean; alCambiar: () => void }) {
    const [abierto, setAbierto] = useState(false);
    const [rut, setRut] = useState('');
    const [lote, setLote] = useState('');
    const [errorRut, setErrorRut] = useState<string | null>(null);
    const [errorReserva, setErrorReserva] = useState<string | null>(null);
    const [guardando, setGuardando] = useState(false);

    async function reservar(e: FormEvent) {
        e.preventDefault();
        const rutNormalizado = normalizarRut(rut);
        if (!rutValido(rutNormalizado)) {
            setErrorRut('RUT inválido, ej.: 12.345.678-5');
            return;
        }
        setGuardando(true);
        setErrorReserva(null);
        try {
            await crearReserva({ id_solicitud: idSolicitud, rut: rutNormalizado, lote: lote.trim() || undefined });
            setAbierto(false);
            alCambiar();
        } catch (err) {
            setErrorReserva(mensajeError(err, 'No se pudo registrar la reserva'));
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

    return (
        <Seccion titulo="Reserva" accion={!reserva && !abierto && !descartada && (
            <button type="button" onClick={() => { setAbierto(true); setRut(''); setLote(''); setErrorRut(null); setErrorReserva(null); }} className={boton}>
                Reservar
            </button>
        )}>
            {reserva ? (
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm">
                        <span className="font-semibold">{reserva.estado === 'VENDIDA' ? 'Vendida' : 'Reservada'}</span>
                        {reserva.lote && ` · Lote ${reserva.lote}`}
                    </p>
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
                    <label className="flex flex-col gap-1 text-sm">
                        RUT del comprador
                        <input value={rut} onChange={(e) => { setRut(e.target.value); setErrorRut(null); }} required maxLength={12} autoFocus
                            placeholder="12.345.678-5" aria-invalid={!!errorRut || undefined} className={CAMPO_PANEL} />
                        {errorRut && <span role="alert" className="text-red-700 text-xs">{errorRut}</span>}
                    </label>
                    <label className="flex flex-col gap-1 text-sm">
                        Lote (opcional)
                        <input value={lote} onChange={(e) => setLote(e.target.value)} maxLength={50} className={CAMPO_PANEL} />
                    </label>
                    <div className="flex gap-2 self-end">
                        <button type="submit" disabled={guardando} className={`${PANEL_PRIMARIO} ${COMPACTO}`}>
                            <TextoBoton ocupado={guardando} texto="Guardar reserva" textoOcupado="Guardando…" />
                        </button>
                        <button type="button" onClick={() => setAbierto(false)} className={boton}>Cancelar</button>
                    </div>
                    {errorReserva && <p role="alert" className="basis-full text-red-700 text-sm">{errorReserva}</p>}
                </form>
            ) : (
                <p className="text-sm text-gray-600">
                    {descartada ? 'Sin reserva. Para reservar, primero reactiva la solicitud.' : 'Sin reserva. Al reservar se descuenta una unidad del modelo.'}
                </p>
            )}
        </Seccion>
    );
}
