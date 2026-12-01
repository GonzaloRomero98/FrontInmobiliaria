'use client'

import { BOTON_PRIMARIO } from "@/lib/estilos";
import { CELULAR_VALIDO, normalizarCelular, normalizarRut, rutValido } from "@/lib/formato";
import { registrarPropietario } from "@/services/auth.service";
import { zodResolver } from "@hookform/resolvers/zod";
import { isAxiosError } from "axios";
import Link from "next/link";
import { useId, useState } from "react";
import { useForm } from "react-hook-form";
import z from "zod";

// Mismas reglas que RegistroDto en el backend.
const esquema = z.object({
    nombre: z.string().trim().min(1, 'El nombre es obligatorio').max(100, 'Máximo 100 caracteres'),
    correo: z.string().trim().toLowerCase().email('Ingresa un correo válido'),
    contrasena: z.string()
        .min(10, 'Mínimo 10 caracteres')
        .regex(/[a-z]/, 'Debe tener una minúscula')
        .regex(/[A-Z]/, 'Debe tener una mayúscula')
        .regex(/\d/, 'Debe tener un número'),
    repetida: z.string(),
    rut: z.string().min(1, 'El RUT es obligatorio').transform(normalizarRut).refine(rutValido, 'Revisa el RUT y su dígito verificador'),
    celular: z.string().min(1, 'El celular es obligatorio').transform(normalizarCelular)
        .refine((v) => CELULAR_VALIDO.test(v), 'Ingresa un celular chileno válido, ej: +56 9 1234 5678'),
    aceptaPrivacidad: z.boolean().refine((v) => v, 'Debes aceptar la política de privacidad'),
}).refine((d) => d.contrasena === d.repetida, { path: ['repetida'], message: 'Las contraseñas no coinciden' });

type Entrada = z.input<typeof esquema>;
type Salida = z.output<typeof esquema>;

const ETIQUETA = "flex flex-col gap-1 text-sm font-medium text-gray-700";
// text-base porque con letra menor a 16 px el iPhone hace zoom al tocar el campo.
const CAMPO = "w-full min-h-11 border border-borde-campo rounded-lg px-3 py-2 text-base font-normal text-gray-900";

export default function Registro() {
    const [mensaje, setMensaje] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);
    const id = useId();
    const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<Entrada, unknown, Salida>({
        resolver: zodResolver(esquema),
        defaultValues: { aceptaPrivacidad: false },
    });
    // Liga cada campo con su ayuda y su mensaje de error para los lectores de pantalla.
    const conError = (campo: keyof Entrada, ayuda = false) => {
        const ids = [ayuda && `${id}-${campo}-ayuda`, errors[campo] && `${id}-${campo}`].filter(Boolean).join(' ');
        return { 'aria-invalid': errors[campo] ? true : undefined, 'aria-describedby': ids || undefined };
    };
    const mensajeDe = (campo: keyof Entrada) => errors[campo]
        ? <p id={`${id}-${campo}`} role="alert" className="text-red-700 text-sm mt-1">{errors[campo]?.message}</p>
        : null;

    // "repetida" solo se revisa aquí y no viaja a la API.
    async function enviar({ nombre, correo, contrasena, rut, celular, aceptaPrivacidad }: Salida) {
        setError(null);
        try {
            setMensaje((await registrarPropietario({ nombre, correo, contrasena, rut, celular, aceptaPrivacidad })).mensaje);
        } catch (e) {
            const status = isAxiosError(e) ? e.response?.status : undefined;
            const detalle = isAxiosError(e) ? e.response?.data?.message : undefined;
            setError(status === 429
                ? 'Hiciste demasiados intentos. Espera una hora e inténtalo de nuevo.'
                : status === 400 && detalle
                    ? [detalle].flat().join('. ')
                    : 'No pudimos enviar tus datos. Revisa tu conexión e inténtalo de nuevo.');
        }
    }

    if (mensaje) {
        return (
            <main className="max-w-md mx-auto px-4 py-20">
                <h1 className="text-2xl font-bold mb-6">Revisa tu correo</h1>
                <div role="status" className="p-4 bg-green-50 border border-green-200 rounded-xl text-green-900 flex flex-col gap-2">
                    <p>{mensaje}</p>
                    <p className="text-sm">El enlace vence en 24 horas. Al abrirlo te pediremos la contraseña que elegiste.</p>
                </div>
                <p className="mt-6 text-sm"><Link href="/login" className="underline">Ir a iniciar sesión</Link></p>
            </main>
        );
    }

    return (
        <main className="max-w-md mx-auto px-4 py-12 sm:py-20">
            <h1 className="text-2xl font-bold mb-2">Crea tu cuenta de propietario</h1>
            <p className="text-gray-600 mb-6">Para publicar tu casa en arriendo con Inmocap. Te enviaremos un correo para confirmar tu cuenta.</p>
            {/* noValidate para que los mensajes sean los de zod y no los del navegador. */}
            <form onSubmit={handleSubmit(enviar)} noValidate className="flex flex-col gap-4">
                <div>
                    <label className={ETIQUETA}>
                        Nombre completo
                        <input {...register('nombre')} autoComplete="name" {...conError('nombre')} className={CAMPO} />
                    </label>
                    {mensajeDe('nombre')}
                </div>
                <div>
                    <label className={ETIQUETA}>
                        Correo electrónico
                        <input {...register('correo')} type="email" autoComplete="email" {...conError('correo')} className={CAMPO} />
                    </label>
                    {mensajeDe('correo')}
                </div>
                <div>
                    <label className={ETIQUETA}>
                        Contraseña
                        <input {...register('contrasena')} type="password" autoComplete="new-password" {...conError('contrasena', true)} className={CAMPO} />
                    </label>
                    <p id={`${id}-contrasena-ayuda`} className="text-xs text-gray-600 mt-1">Mínimo 10 caracteres, con mayúscula, minúscula y número.</p>
                    {mensajeDe('contrasena')}
                </div>
                <div>
                    <label className={ETIQUETA}>
                        Repite la contraseña
                        <input {...register('repetida')} type="password" autoComplete="new-password" {...conError('repetida')} className={CAMPO} />
                    </label>
                    {mensajeDe('repetida')}
                </div>
                <div>
                    <label className={ETIQUETA}>
                        RUT
                        <input {...register('rut')} autoComplete="off" placeholder="12.345.678-5" {...conError('rut')} className={CAMPO} />
                    </label>
                    {mensajeDe('rut')}
                </div>
                <div>
                    <label className={ETIQUETA}>
                        Celular
                        <input {...register('celular')} type="tel" autoComplete="tel" placeholder="+56 9 1234 5678" {...conError('celular', true)} className={CAMPO} />
                    </label>
                    <p id={`${id}-celular-ayuda`} className="text-xs text-gray-600 mt-1">Lo usamos para coordinar las visitas a tu casa.</p>
                    {mensajeDe('celular')}
                </div>
                <div>
                    <label className="flex items-start gap-3 text-sm text-gray-700">
                        <input type="checkbox" {...register('aceptaPrivacidad')} {...conError('aceptaPrivacidad')} className="mt-0.5 w-5 h-5 shrink-0" />
                        <span>
                            Acepto la{' '}
                            <Link href="/privacidad" target="_blank" className="underline">política de privacidad</Link>.
                        </span>
                    </label>
                    {mensajeDe('aceptaPrivacidad')}
                </div>

                {error && <p role="alert" className="text-red-700 text-sm">{error}</p>}
                <button type="submit" disabled={isSubmitting} className={`${BOTON_PRIMARIO} min-h-12 px-5`}>
                    {isSubmitting ? 'Enviando…' : 'Crear cuenta'}
                </button>
            </form>
            <p className="mt-8 text-sm text-gray-700">¿Ya tienes cuenta? <Link href="/login" className="font-medium text-marca underline">Inicia sesión</Link></p>
        </main>
    );
}
