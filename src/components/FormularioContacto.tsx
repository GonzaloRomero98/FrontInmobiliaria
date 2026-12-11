'use client'

import { BOTON_PRIMARIO } from "@/lib/estilos";
import { isAxiosError } from "axios";
import Link from "next/link";
import { crearSolicitud } from "@/services/solicitud.service";
import { zodResolver } from "@hookform/resolvers/zod";
import { useId, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import z from "zod";
import { CELULAR_VALIDO, formatearCLP, formatearNumero, formatearPrecio, normalizarCelular } from "@/lib/formato";
import type { Local } from "@/types/proyecto";
import type { ArriendoPublico } from "@/types/modeloCasa";
import { HorariosSala } from "@/lib/horarioSala";
import SelectorVisita, { visitaCompleta } from "@/components/SelectorVisita";

const esquemFormulario = z.object({
    nombre: z.string().min(1, 'El nombre es obligatorio'),
    apellido: z.string().min(1, 'El apellido es obligatorio'),
    correo: z.string().email('Ingresa un correo válido'),
    celular: z.string().min(1, 'El celular es obligatorio').transform(normalizarCelular)
        .refine((v) => CELULAR_VALIDO.test(v), 'Ingresa un celular chileno válido, ej.: +56 9 1234 5678'),
    mensaje: z.string().optional().default(''),
    aceptaPrivacidad: z.boolean().refine((v) => v, 'Debes aceptar la política de privacidad'),
});

type FormValues = z.input<typeof esquemFormulario>;

// Mismo tope que el backend (CrearSolicitudDto).
const MAX_MENSAJE = 2000;
const ETIQUETA ="flex flex-col gap-1 text-sm font-medium text-gray-700";
// text-base porque con letra menor a 16 px el iPhone hace zoom al tocar el campo.
const CAMPO = "w-full min-h-11 border border-borde-campo rounded-lg px-3 py-2 text-base font-normal text-gray-900";

function MensajeError({ id, mensaje }: { id: string; mensaje?: string }) {
    return mensaje ? <p id={id} role="alert" className="text-red-700 text-sm mt-1">{mensaje}</p> : null;
}

interface FormularioContactoProps {
    // Uno de los dos: un modelo, o los locales disponibles de un strip center (sin visita; se coordina por teléfono).
    idModeloCasa?: string;
    local?: { disponibles: Local[]; elegido: string; elegir: (id: string) => void };
    // Con idModeloCasa: las casas del modelo en arriendo. Sin casa elegida la consulta es por el modelo.
    casa?: { disponibles: ArriendoPublico[]; elegida: string; elegir: (id: string) => void };
    conVisita?: boolean;
    sala?: { direccion: string; horario: string | null; horarios: HorariosSala | null } | null;
    // En /agendar la casilla de visita parte marcada.
    visitaInicial?: boolean;
}

// Los botones "Consultar" de la lista de locales enfocan este selector.
export const ID_SELECTOR_LOCAL = 'consulta-local';
// Los botones "Consultar" de la lista de casas en arriendo enfocan este selector.
export const ID_SELECTOR_CASA = 'consulta-casa';

export default function FormularioContacto({ idModeloCasa, local, casa, conVisita = false, sala, visitaInicial = false }: FormularioContactoProps) {
    const [enviado, setEnviado] = useState<{ nombre: string; celular: string; correo: string; conVisita: boolean } | null>(null);
    const [error, setError] = useState<string | null>(null);

    const {
        register,
        handleSubmit,
        reset,
        control,
        formState: { errors, isSubmitting },
    } = useForm<FormValues>({
        resolver: zodResolver(esquemFormulario),
        defaultValues: { aceptaPrivacidad: false },
    });
    const mensaje = useWatch({ control, name: 'mensaje' }) ?? '';
    // null = no quiere visita; si no, el valor de SelectorVisita.
    const [visita, setVisita] = useState<string | null>(visitaInicial ? '' : null);
    const id = useId();
    // Liga cada campo con su mensaje de error para los lectores de pantalla.
    const conError = (campo: keyof typeof errors) =>
        errors[campo] ? { 'aria-invalid': true, 'aria-describedby': `${id}-${campo}` } : {};

    async function onSubmit(dataForm: FormValues) {
        setError(null);
        if (conVisita && visita !== null && !visitaCompleta(visita)) {
            setError('Elige el día y la hora de la visita, o desmarca la casilla.');
            return;
        }
        if (local && !local.elegido) {
            setError('Elige el local por el que quieres consultar.');
            document.getElementById(ID_SELECTOR_LOCAL)?.focus();
            return;
        }

        try {
            await crearSolicitud({
                ...dataForm,
                mensaje: dataForm.mensaje ?? '',
                ...(local ? { id_local: local.elegido } : { id_modelo_casa: idModeloCasa, ...(casa?.elegida && { id_unidad: casa.elegida }) }),
                // "AAAA-MM-DDTHH:MM" sin zona se interpreta en la hora local del navegador.
                ...(conVisita && visita && { visitaPreferida: new Date(visita).toISOString() }),
            });
            setEnviado({ nombre: dataForm.nombre.trim(), celular: dataForm.celular, correo: dataForm.correo, conVisita: conVisita && !!visita });
            reset();
            setVisita(null);
        } catch (e) {
            const status = isAxiosError(e) ? e.response?.status : undefined;
            const detalle = isAxiosError(e) ? e.response?.data?.message : undefined;
            setError(status === 429
                ? 'Enviaste demasiadas solicitudes seguidas. Espera un minuto e inténtalo de nuevo.'
                // El backend explica por qué rechaza la visita (fecha pasada o muy lejana) o el local (ya arrendado).
                : (status === 400 || status === 409) && typeof detalle === 'string'
                    ? detalle
                    : 'No pudimos enviar tu solicitud. Revisa tu conexión e inténtalo de nuevo.');
        }
    }

    const casaElegida = casa?.disponibles.find((c) => c.id === casa.elegida);

    // Se promete contacto en 48 horas porque es el plazo en que el panel del secretario marca una solicitud como atrasada.
    if (enviado) {
        return (
            <div role="status" className="p-4 bg-green-50 border border-green-200 rounded-xl text-green-900 flex flex-col gap-2">
                <p className="font-semibold">Listo, {enviado.nombre}. {enviado.conVisita ? 'Recibimos tu solicitud de visita.' : 'Recibimos tu solicitud.'}</p>
                <p>
                    {enviado.conVisita ? 'Te confirmaremos el día y la hora de la visita dentro de 48 horas hábiles al' : 'Te contactaremos dentro de 48 horas hábiles al'} {enviado.celular.replace(/^\+569(\d{4})(\d{4})$/, '+56 9 $1 $2')} o
                    a {enviado.correo}.
                </p>
                {sala && (
                    <p className="text-sm">
                        {enviado.conVisita ? 'La sala de ventas queda en' : 'Si prefieres, visítanos en la sala de ventas:'} {sala.direccion}{sala.horario ? `, ${sala.horario}` : ''}.
                    </p>
                )}
            </div>
        );
    }

    return (
        // noValidate para que los mensajes sean los de zod y no los del navegador.
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-4">
            <h2 className="font-semibold text-lg">{visitaInicial ? 'Agenda tu visita a la sala de ventas' : local ? 'Consulta por un local' : casaElegida ? `Consulta por el arriendo de la casa ${casaElegida.numero}` : '¿Tienes dudas? Escríbenos'}</h2>

            {casa && casa.disponibles.length > 0 && (
                <label className={ETIQUETA}>
                    Casa en arriendo (opcional)
                    <select id={ID_SELECTOR_CASA} value={casaElegida?.id ?? ''} onChange={(e) => casa.elegir(e.target.value)} className={CAMPO}>
                        <option value="">Consulta general por el modelo</option>
                        {casa.disponibles.map((c) => (
                            <option key={c.id} value={c.id}>Casa {c.numero} · {formatearCLP(c.renta)} al mes</option>
                        ))}
                    </select>
                </label>
            )}

            {local && (
                <label className={ETIQUETA}>
                    Local
                    <select id={ID_SELECTOR_LOCAL} value={local.elegido} onChange={(e) => local.elegir(e.target.value)} className={CAMPO}>
                        <option value="">Elige un local</option>
                        {local.disponibles.map((l) => (
                            <option key={l.id} value={l.id}>Local {l.numero} · {formatearNumero(l.superficie)} m² · {formatearPrecio(l.renta, l.moneda)} al mes</option>
                        ))}
                    </select>
                </label>
            )}

            <div>
                <label className={ETIQUETA}>
                    Nombre
                    <input {...register('nombre')} autoComplete="given-name" {...conError('nombre')} className={CAMPO} />
                </label>
                <MensajeError id={`${id}-nombre`} mensaje={errors.nombre?.message} />
            </div>

            <div>
                <label className={ETIQUETA}>
                    Apellido
                    <input {...register('apellido')} autoComplete="family-name" {...conError('apellido')} className={CAMPO} />
                </label>
                <MensajeError id={`${id}-apellido`} mensaje={errors.apellido?.message} />
            </div>

            <div>
                <label className={ETIQUETA}>
                    Correo electrónico
                    <input {...register('correo')} type="email" autoComplete="email" placeholder="ejemplo@correo.cl"
                        {...conError('correo')} className={CAMPO} />
                </label>
                <MensajeError id={`${id}-correo`} mensaje={errors.correo?.message} />
            </div>

            <div>
                <label className={ETIQUETA}>
                    Celular (WhatsApp)
                    <input {...register('celular')} type="tel" inputMode="tel" autoComplete="tel" maxLength={20}
                        placeholder="+56 9 1234 5678" {...conError('celular')} className={CAMPO} />
                </label>
                <MensajeError id={`${id}-celular`} mensaje={errors.celular?.message} />
            </div>

            <label className={ETIQUETA}>
                Mensaje (opcional)
                <textarea {...register('mensaje')} rows={3} maxLength={MAX_MENSAJE} className={CAMPO} />
                <span className="self-end text-xs font-normal text-gray-500">{mensaje.length}/{MAX_MENSAJE}</span>
            </label>

            {conVisita && (
                <div className="flex flex-col gap-3">
                    <label className="flex items-center gap-2 text-sm font-medium text-gray-700">
                        <input type="checkbox" checked={visita !== null} onChange={(e) => setVisita(e.target.checked ? '' : null)} className="w-5 h-5 shrink-0" />
                        Quiero visitar la sala de ventas
                    </label>
                    {visita !== null && (
                        <div className="flex flex-col gap-2 pl-7">
                            <SelectorVisita horarios={sala?.horarios ?? null} horario={sala?.horario} valor={visita} onCambio={setVisita}
                                claseEtiqueta={ETIQUETA} claseCampo={CAMPO} />
                            <p className="text-xs text-gray-500">Te confirmaremos la visita por teléfono o WhatsApp.</p>
                        </div>
                    )}
                </div>
            )}

            <div>
                <label className="flex items-start gap-2 text-sm">
                    <input type="checkbox" {...register('aceptaPrivacidad')} {...conError('aceptaPrivacidad')} className="mt-0.5 w-5 h-5 shrink-0" />
                    <span>
                        Acepto que mis datos se usen para responder esta solicitud, según la{' '}
                        <Link href="/privacidad" target="_blank" className="underline">política de privacidad</Link>.
                    </span>
                </label>
                <MensajeError id={`${id}-aceptaPrivacidad`} mensaje={errors.aceptaPrivacidad?.message} />
            </div>

            {error && <p role="alert" className="text-red-700 text-sm">{error}</p>}

            <button
                type="submit"
                disabled={isSubmitting}
                className={`${BOTON_PRIMARIO} min-h-12 px-5`}
            >
                {isSubmitting ? 'Enviando…' : conVisita && visita !== null ? 'Agendar visita' : 'Enviar consulta'}
            </button>
        </form>
    );
}