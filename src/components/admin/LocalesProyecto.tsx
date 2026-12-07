'use client'

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { actualizarLocal, crearLocal, eliminarLocal, getLocales } from "@/services/proyecto.service";
import { ETIQUETA_ESTADO_LOCAL, Local } from "@/types/proyecto";
import { Moneda } from "@/types/modeloCasa";
import { avisar, confirmar } from "@/components/Dialogos";
import TextoBoton from "@/components/TextoBoton";
import { mensajeError } from "@/lib/errores";
import { formatearNumero, formatearPrecio } from "@/lib/formato";
import { CAMPO_PANEL, COMPACTO, NORMAL, PANEL_PELIGRO, PANEL_PRIMARIO, PANEL_SECUNDARIO, PILDORA, SUPERFICIE, TONO } from "@/lib/estilos";

const VACIO = { numero: '', superficie: '', renta: '', moneda: 'UF' as Moneda };

// Locales de un strip center: número del plano, m², renta mensual y moneda. El estado lo cambia el ejecutivo de ventas.
export default function LocalesProyecto({ idProyecto }: { idProyecto: string }) {
    const [locales, setLocales] = useState<Local[] | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [form, setForm] = useState(VACIO);
    const [editando, setEditando] = useState<Local | null>(null);
    const [guardando, setGuardando] = useState(false);

    const cargar = useCallback(() => getLocales(idProyecto).then(setLocales).catch(() => setError('No se pudieron cargar los locales')), [idProyecto]);
    useEffect(() => { void cargar(); }, [cargar]);

    function editar(local: Local) {
        setEditando(local);
        setForm({ numero: local.numero, superficie: String(local.superficie), renta: String(local.renta), moneda: local.moneda });
        setError(null);
    }

    function cancelar() {
        setEditando(null);
        setForm(VACIO);
        setError(null);
    }

    async function guardar(e: FormEvent) {
        e.preventDefault();
        const datos = { numero: form.numero.trim(), superficie: Number(form.superficie), renta: Number(form.renta), moneda: form.moneda };
        if (!datos.numero || !(datos.superficie > 0) || !(datos.renta > 0)) {
            setError('Completa el número, la superficie y la renta (mayores que 0).');
            return;
        }
        setGuardando(true);
        setError(null);
        try {
            if (editando) await actualizarLocal(editando.id, datos);
            else await crearLocal(idProyecto, datos);
            avisar(editando ? `Local ${datos.numero} actualizado.` : `Local ${datos.numero} agregado.`);
            cancelar();
            await cargar();
        } catch (err) {
            setError(mensajeError(err, 'No se pudo guardar el local'));
        } finally {
            setGuardando(false);
        }
    }

    async function eliminar(local: Local) {
        const confirmado = await confirmar({
            titulo: `Eliminar el local ${local.numero}`,
            mensaje: <p>Deja de verse en la página del strip center. No se puede deshacer.</p>,
            boton: 'Eliminar local',
            peligroso: true,
            accion: async () => {
                try {
                    await eliminarLocal(local.id);
                } catch (err) {
                    return mensajeError(err, 'No se pudo eliminar el local');
                }
            },
        });
        if (confirmado === null) return;
        if (editando?.id === local.id) cancelar();
        setLocales((lista) => lista?.filter((l) => l.id !== local.id) ?? null);
        avisar(`Local ${local.numero} eliminado.`);
    }

    const celda = "px-3 py-2";
    return (
        <section className={`${SUPERFICIE} flex flex-col gap-4 p-5`} aria-labelledby="titulo-locales">
            <h2 id="titulo-locales" className="text-xl font-semibold">Locales</h2>

            {locales === null ? (
                !error && <p className="text-sm text-gray-500" role="status">Cargando locales…</p>
            ) : locales.length === 0 ? (
                <p className="text-sm text-gray-600">Todavía no hay locales. Agrega el primero con los datos del plano.</p>
            ) : (
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                        <thead className="text-gray-600 border-b">
                            <tr>
                                <th scope="col" className={celda}>N.º</th>
                                <th scope="col" className={celda}>Superficie</th>
                                <th scope="col" className={celda}>Renta mensual</th>
                                <th scope="col" className={celda}>Estado</th>
                                <th scope="col" className={celda}><span className="sr-only">Acciones</span></th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-200">
                            {locales.map((local) => (
                                <tr key={local.id}>
                                    <th scope="row" className={`${celda} font-semibold`}>{local.numero}</th>
                                    <td className={`${celda} whitespace-nowrap`}>{formatearNumero(local.superficie)} m²</td>
                                    <td className={`${celda} whitespace-nowrap`}>{formatearPrecio(local.renta, local.moneda)}</td>
                                    <td className={celda}>
                                        <span className={`${PILDORA} ${local.estado === 'DISPONIBLE' ? TONO.exito : TONO.neutro}`}>{ETIQUETA_ESTADO_LOCAL[local.estado]}</span>
                                    </td>
                                    <td className={`${celda} flex flex-wrap justify-end gap-2`}>
                                        <button type="button" onClick={() => editar(local)} className={`${PANEL_SECUNDARIO} ${COMPACTO}`}
                                            aria-label={`Editar el local ${local.numero}`}>Editar</button>
                                        <button type="button" onClick={() => eliminar(local)} className={`${PANEL_PELIGRO} ${COMPACTO}`}
                                            aria-label={`Eliminar el local ${local.numero}`}>Eliminar</button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}

            <form onSubmit={guardar} className="flex flex-col gap-3 border-t pt-4" aria-label={editando ? `Editar el local ${editando.numero}` : 'Agregar un local'}>
                <h3 className="font-semibold">{editando ? `Editar el local ${editando.numero}` : 'Agregar un local'}</h3>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    <label className="flex flex-col gap-1 text-sm">
                        N.º en el plano
                        <input value={form.numero} onChange={(e) => setForm({ ...form, numero: e.target.value })} maxLength={10} required
                            placeholder="Ej.: 2A" className={`${CAMPO_PANEL} w-full`} />
                    </label>
                    <label className="flex flex-col gap-1 text-sm">
                        Superficie (m²)
                        <input type="number" inputMode="decimal" min="0.01" step="0.01" required value={form.superficie}
                            onChange={(e) => setForm({ ...form, superficie: e.target.value })} className={`${CAMPO_PANEL} w-full`} />
                    </label>
                    <label className="flex flex-col gap-1 text-sm">
                        Renta mensual
                        <input type="number" inputMode="decimal" min="0.0001" step="any" required value={form.renta}
                            onChange={(e) => setForm({ ...form, renta: e.target.value })} className={`${CAMPO_PANEL} w-full`} />
                    </label>
                    <label className="flex flex-col gap-1 text-sm">
                        Moneda
                        <select value={form.moneda} onChange={(e) => setForm({ ...form, moneda: e.target.value as Moneda })} className={`${CAMPO_PANEL} w-full`}>
                            <option value="UF">UF</option>
                            <option value="CLP">Pesos (CLP)</option>
                        </select>
                    </label>
                </div>
                {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
                <div className="flex flex-wrap gap-2">
                    <button type="submit" disabled={guardando} className={`${PANEL_PRIMARIO} ${NORMAL}`}>
                        <TextoBoton ocupado={guardando} texto={editando ? 'Guardar cambios' : 'Agregar local'} textoOcupado="Guardando…" />
                    </button>
                    {editando && <button type="button" onClick={cancelar} className={`${PANEL_SECUNDARIO} ${NORMAL}`}>Cancelar</button>}
                </div>
            </form>
        </section>
    );
}
