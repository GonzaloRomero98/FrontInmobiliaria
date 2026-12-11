'use client'

import { useCallback, useEffect, useState, type FormEvent, type KeyboardEvent } from "react";
import { actualizarUnidad, agregarUnidades, cambiarEstadoArriendo, eliminarUnidad, fijarArriendo, listarUnidades, sacarDelArriendo } from "@/services/unidad.service";
import { formatearCLP } from "@/lib/formato";
import { rentaDeTexto } from "@/lib/unidades";
import { ETIQUETA_ESTADO_UNIDAD, EstadoUnidad, PedidoUnidades, UnidadConEstado } from "@/types/unidad";
import { avisar, confirmar } from "@/components/Dialogos";
import TextoBoton from "@/components/TextoBoton";
import { mensajeError } from "@/lib/errores";
import { CAMPO_PANEL, COMPACTO, NORMAL, PANEL_PELIGRO, PANEL_PRIMARIO, PANEL_SECUNDARIO, PILDORA, SUPERFICIE, TONO } from "@/lib/estilos";

const TONO_ESTADO: Record<EstadoUnidad, string> = {
    LIBRE: TONO.exito,
    RESERVADA: TONO.aviso,
    VENDIDA: TONO.neutro,
    EN_ARRIENDO: TONO.exito,
    ARRENDADA: TONO.neutro,
};

const PISO_MAXIMO = 200;

// Unidades de un modelo: número del loteo (o del departamento), piso y estado. El estado sale de las reservas, no se edita aquí.
export default function UnidadesModelo({ idModelo, esDepartamento }: { idModelo: string; esDepartamento: boolean }) {
    const [unidades, setUnidades] = useState<UnidadConEstado[] | null>(null);
    const [errorCarga, setErrorCarga] = useState<string | null>(null);
    const [cantidad, setCantidad] = useState('1');
    const [pisoDesde, setPisoDesde] = useState('');
    const [pisoHasta, setPisoHasta] = useState('');
    const [terminacion, setTerminacion] = useState('');
    const [errorAgregar, setErrorAgregar] = useState<string | null>(null);
    const [agregando, setAgregando] = useState(false);
    const [editando, setEditando] = useState<{ id: string; numero: string; piso: string } | null>(null);
    const [errorEdicion, setErrorEdicion] = useState<string | null>(null);
    const [guardando, setGuardando] = useState(false);

    const cargar = useCallback(() => listarUnidades(idModelo).then(setUnidades).catch(() => setErrorCarga('No se pudieron cargar las unidades')), [idModelo]);
    useEffect(() => { void cargar(); }, [cargar]);

    async function agregar(e: FormEvent) {
        e.preventDefault();
        let pedido: PedidoUnidades;
        if (esDepartamento) {
            const desde = Number(pisoDesde);
            const hasta = Number(pisoHasta);
            const pisosValidos = [desde, hasta].every((p) => Number.isInteger(p) && p >= 1 && p <= PISO_MAXIMO);
            if (!pisosValidos || desde > hasta || !/^[0-9A-Za-z]{1,3}$/.test(terminacion.trim())) {
                setErrorAgregar(`Indica el piso desde y el piso hasta (entre 1 y ${PISO_MAXIMO}, el primero no mayor que el segundo) y una terminación de 1 a 3 letras o dígitos.`);
                return;
            }
            pedido = { pisoDesde: desde, pisoHasta: hasta, terminacion: terminacion.trim() };
        } else {
            const n = Number(cantidad);
            if (!Number.isInteger(n) || n < 1 || n > 9999) {
                setErrorAgregar('La cantidad debe ser un número entre 1 y 9999.');
                return;
            }
            pedido = { cantidad: n };
        }
        setErrorAgregar(null);
        setAgregando(true);
        try {
            setUnidades(await agregarUnidades(idModelo, pedido));
            avisar('Unidades agregadas.');
        } catch (err) {
            avisar(mensajeError(err, 'No se pudieron agregar las unidades'), { error: true });
        } finally {
            setAgregando(false);
        }
    }

    function editar(u: UnidadConEstado) {
        setEditando({ id: u.id, numero: u.numero, piso: u.piso === null ? '' : String(u.piso) });
        setErrorEdicion(null);
    }

    function cancelarEdicion() {
        setEditando(null);
        setErrorEdicion(null);
    }

    async function guardarEdicion() {
        if (!editando) return;
        const numero = editando.numero.trim();
        const piso = editando.piso.trim() === '' ? null : Number(editando.piso);
        if (!numero) {
            setErrorEdicion('El número no puede quedar vacío.');
            return;
        }
        if (piso !== null && (!Number.isInteger(piso) || piso < 1 || piso > PISO_MAXIMO)) {
            setErrorEdicion(`El piso debe estar entre 1 y ${PISO_MAXIMO}, o vacío.`);
            return;
        }
        setGuardando(true);
        try {
            await actualizarUnidad(editando.id, { numero, ...(esDepartamento && { piso }) });
            cancelarEdicion();
            await cargar();
            avisar(`Unidad ${numero} actualizada.`);
        } catch (err) {
            avisar(mensajeError(err, 'No se pudo guardar la unidad'), { error: true });
        } finally {
            setGuardando(false);
        }
    }

    function teclasEdicion(e: KeyboardEvent) {
        if (e.key === 'Enter') { e.preventDefault(); void guardarEdicion(); }
        if (e.key === 'Escape') cancelarEdicion();
    }

    async function eliminar(u: UnidadConEstado) {
        const confirmado = await confirmar({
            titulo: `Eliminar la unidad ${u.numero}`,
            mensaje: <p>El modelo tendrá una unidad menos. No se puede deshacer.</p>,
            boton: 'Eliminar unidad',
            peligroso: true,
        });
        if (confirmado === null) return;
        try {
            await eliminarUnidad(u.id);
            if (editando?.id === u.id) cancelarEdicion();
            await cargar();
            avisar(`Unidad ${u.numero} eliminada.`);
        } catch (err) {
            avisar(mensajeError(err, 'No se pudo eliminar la unidad'), { error: true });
        }
    }

    // Tras cualquier cambio de arriendo se vuelve a listar; si falla (por ejemplo, otro usuario ya la reservó) también, para no mostrar un estado viejo.
    async function cambiarArriendo(accion: () => Promise<unknown>, exito: string, porDefecto: string) {
        try {
            await accion();
            avisar(exito);
        } catch (err) {
            avisar(mensajeError(err, porDefecto), { error: true });
        }
        await cargar();
    }

    // Una libre pasa a estar en arriendo; si ya lo está, solo cambia la renta.
    async function pedirRenta(u: UnidadConEstado) {
        const enArriendo = u.renta !== null;
        await confirmar({
            titulo: enArriendo ? `Cambiar la renta de la unidad ${u.numero}` : `Poner la unidad ${u.numero} en arriendo`,
            mensaje: <p>Renta mensual en pesos, sin decimales: de {formatearCLP(1)} a {formatearCLP(100_000_000)}.</p>,
            campo: { etiqueta: 'Renta mensual en pesos', inicial: u.renta === null ? '' : String(u.renta) },
            boton: enArriendo ? 'Guardar renta' : 'Poner en arriendo',
            accion: async (valor) => {
                const renta = rentaDeTexto(valor);
                if (renta === null) return `La renta debe ser un número entero de pesos, de ${formatearCLP(1)} a ${formatearCLP(100_000_000)}.`;
                await cambiarArriendo(() => fijarArriendo(u.id, renta), enArriendo ? `Renta de la unidad ${u.numero} actualizada.` : `Unidad ${u.numero} en arriendo.`,
                    'No se pudo guardar la renta');
            },
        });
    }

    async function sacar(u: UnidadConEstado) {
        // Una casa arrendada tiene un arriendo en curso: se confirma. Una disponible vuelve a la venta sin preguntar.
        if (u.estado === 'ARRENDADA' && await confirmar({
            titulo: `Sacar del arriendo la unidad ${u.numero}`,
            mensaje: <p>La casa está arrendada. Al sacarla del arriendo vuelve a quedar libre, a la venta.</p>,
            boton: 'Sacar del arriendo',
            peligroso: true,
        }) === null) return;
        await cambiarArriendo(() => sacarDelArriendo(u.id), `Unidad ${u.numero} fuera del arriendo.`, 'No se pudo sacar la unidad del arriendo');
    }

    const celda = "px-3 py-2";
    const campoLinea = `${CAMPO_PANEL} w-full min-h-11`;
    return (
        <section className={`${SUPERFICIE} flex flex-col gap-4 p-5`} aria-labelledby="titulo-unidades">
            <div>
                <h2 id="titulo-unidades" className="text-xl font-semibold">Unidades</h2>
                <p className="text-sm text-gray-600 mt-1">
                    Cada unidad tiene su número, como en el plano. El estado sale de las reservas y del arriendo, y solo se pueden eliminar las libres.
                </p>
            </div>

            {unidades === null ? (
                errorCarga
                    ? <p role="alert" className="text-sm text-red-700">{errorCarga}</p>
                    : <p className="text-sm text-gray-500" role="status">Cargando unidades…</p>
            ) : unidades.length === 0 ? (
                <p className="text-sm text-gray-600">Este modelo no tiene unidades. Agrega las primeras abajo.</p>
            ) : (
                <>
                    <p className="text-sm text-gray-600" role="status">{unidades.length} {unidades.length === 1 ? 'unidad' : 'unidades'}</p>
                    <div className="overflow-auto max-h-96">
                        <table className="w-full text-left text-sm">
                            <thead className="text-gray-600 border-b sticky top-0 bg-white">
                                <tr>
                                    <th scope="col" className={celda}>N.º</th>
                                    {esDepartamento && <th scope="col" className={celda}>Piso</th>}
                                    <th scope="col" className={celda}>Estado</th>
                                    <th scope="col" className={celda}>Renta</th>
                                    <th scope="col" className={celda}><span className="sr-only">Acciones</span></th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-200">
                                {unidades.map((u) => {
                                    const enEdicion = editando?.id === u.id;
                                    return (
                                        <tr key={u.id}>
                                            {enEdicion ? (
                                                <>
                                                    <td className={celda}>
                                                        <input value={editando.numero} onChange={(e) => setEditando({ ...editando, numero: e.target.value })}
                                                            onKeyDown={teclasEdicion} maxLength={20} aria-label={`Número de la unidad ${u.numero}`} className={`${campoLinea} min-w-24`} autoFocus />
                                                    </td>
                                                    {esDepartamento && (
                                                        <td className={celda}>
                                                            <input type="number" inputMode="numeric" min={1} max={PISO_MAXIMO} step={1} value={editando.piso}
                                                                onChange={(e) => setEditando({ ...editando, piso: e.target.value })} onKeyDown={teclasEdicion}
                                                                aria-label={`Piso de la unidad ${u.numero}`} className={`${campoLinea} min-w-20`} />
                                                        </td>
                                                    )}
                                                </>
                                            ) : (
                                                <>
                                                    <th scope="row" className={`${celda} font-semibold`}>{u.numero}</th>
                                                    {esDepartamento && <td className={celda}>{u.piso ?? 'Sin piso'}</td>}
                                                </>
                                            )}
                                            <td className={celda}>
                                                <span className={`${PILDORA} ${TONO_ESTADO[u.estado]}`}>{ETIQUETA_ESTADO_UNIDAD[u.estado]}</span>
                                            </td>
                                            <td className={`${celda} whitespace-nowrap`}>{u.renta === null ? '—' : `${formatearCLP(u.renta)} al mes`}</td>
                                            <td className={celda}>
                                                <div className="flex flex-wrap justify-end gap-2">
                                                    {enEdicion ? (
                                                        <>
                                                            <button type="button" onClick={guardarEdicion} disabled={guardando} className={`${PANEL_PRIMARIO} ${COMPACTO} min-h-11`}>
                                                                <TextoBoton ocupado={guardando} texto="Guardar" textoOcupado="Guardando…" />
                                                            </button>
                                                            <button type="button" onClick={cancelarEdicion} className={`${PANEL_SECUNDARIO} ${COMPACTO} min-h-11`}>Cancelar</button>
                                                        </>
                                                    ) : (
                                                        <>
                                                            <button type="button" onClick={() => editar(u)} className={`${PANEL_SECUNDARIO} ${COMPACTO} min-h-11`}
                                                                aria-label={`Editar la unidad ${u.numero}`}>Editar</button>
                                                            {u.estado === 'LIBRE' && (
                                                                <button type="button" onClick={() => pedirRenta(u)} className={`${PANEL_SECUNDARIO} ${COMPACTO} min-h-11`}
                                                                    aria-label={`Poner la unidad ${u.numero} en arriendo`}>Poner en arriendo</button>
                                                            )}
                                                            {(u.estado === 'EN_ARRIENDO' || u.estado === 'ARRENDADA') && (
                                                                <>
                                                                    <button type="button" onClick={() => pedirRenta(u)} className={`${PANEL_SECUNDARIO} ${COMPACTO} min-h-11`}
                                                                        aria-label={`Cambiar la renta de la unidad ${u.numero}`}>Cambiar renta</button>
                                                                    {u.estado === 'ARRENDADA' && (
                                                                        <button type="button" className={`${PANEL_SECUNDARIO} ${COMPACTO} min-h-11`} aria-label={`Volver a disponible la unidad ${u.numero}`}
                                                                            onClick={() => cambiarArriendo(() => cambiarEstadoArriendo(u.id, 'DISPONIBLE'), `Unidad ${u.numero} disponible para arriendo.`, 'No se pudo cambiar el estado')}>
                                                                            Volver a disponible
                                                                        </button>
                                                                    )}
                                                                    <button type="button" onClick={() => sacar(u)} className={`${PANEL_PELIGRO} ${COMPACTO} min-h-11`}
                                                                        aria-label={`Sacar del arriendo la unidad ${u.numero}`}>Sacar del arriendo</button>
                                                                </>
                                                            )}
                                                            {u.estado === 'LIBRE' && (
                                                                <button type="button" onClick={() => eliminar(u)} className={`${PANEL_PELIGRO} ${COMPACTO} min-h-11`}
                                                                    aria-label={`Eliminar la unidad ${u.numero}`}>Eliminar</button>
                                                            )}
                                                        </>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                    {errorEdicion && <p role="alert" className="text-sm text-red-700">{errorEdicion}</p>}
                </>
            )}

            <form onSubmit={agregar} className="flex flex-col gap-3 border-t pt-4" aria-label="Agregar unidades">
                <h3 className="font-semibold">Agregar unidades</h3>
                {esDepartamento ? (
                    <div className="grid grid-cols-1 min-[480px]:grid-cols-3 gap-2">
                        <label className="flex flex-col gap-1 text-sm">
                            Piso desde
                            <input type="number" inputMode="numeric" min={1} max={PISO_MAXIMO} step={1} value={pisoDesde}
                                onChange={(e) => setPisoDesde(e.target.value)} className={`${CAMPO_PANEL} w-full`} />
                        </label>
                        <label className="flex flex-col gap-1 text-sm">
                            Piso hasta
                            <input type="number" inputMode="numeric" min={1} max={PISO_MAXIMO} step={1} value={pisoHasta}
                                onChange={(e) => setPisoHasta(e.target.value)} className={`${CAMPO_PANEL} w-full`} />
                        </label>
                        <label className="flex flex-col gap-1 text-sm">
                            Terminación
                            <input value={terminacion} onChange={(e) => setTerminacion(e.target.value)} maxLength={3}
                                placeholder="Ej.: 01" className={`${CAMPO_PANEL} w-full`} />
                        </label>
                    </div>
                ) : (
                    <label className="flex flex-col gap-1 text-sm max-w-xs">
                        Cantidad
                        <input type="number" inputMode="numeric" min={1} max={9999} step={1} value={cantidad}
                            onChange={(e) => setCantidad(e.target.value)} className={`${CAMPO_PANEL} w-full`} />
                    </label>
                )}
                <p className="text-xs text-gray-500">
                    {esDepartamento
                        ? 'El piso 1 al 10 con terminación 01 crea el 101, 201 y así hasta el 1001. Para otra terminación, agrega otra tanda.'
                        : 'Reciben los siguientes números libres del proyecto.'}
                </p>
                {errorAgregar && <p role="alert" className="text-sm text-red-700">{errorAgregar}</p>}
                <div>
                    <button type="submit" disabled={agregando} className={`${PANEL_PRIMARIO} ${NORMAL} min-h-11`}>
                        <TextoBoton ocupado={agregando} texto="Agregar unidades" textoOcupado="Agregando…" />
                    </button>
                </div>
            </form>
        </section>
    );
}
