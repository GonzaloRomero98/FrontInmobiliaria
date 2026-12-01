'use client'

import { BOTON_PRIMARIO } from "@/lib/estilos";
import { confirmarCorreo } from "@/services/auth.service";
import { isAxiosError } from "axios";
import Link from "next/link";
import { FormEvent, useState } from "react";

const CAMPO = "w-full min-h-11 border border-borde-campo rounded-lg px-3 py-2 text-base font-normal text-gray-900";

// La contraseña se pide para que solo active la cuenta quien la creó: abrir el enlace no basta.
export default function FormularioConfirmar({ token }: { token: string }) {
    const [contrasena, setContrasena] = useState('');
    const [enviando, setEnviando] = useState(false);
    const [listo, setListo] = useState(false);
    const [error, setError] = useState<string | null>(null);

    async function confirmar(e: FormEvent) {
        e.preventDefault();
        setError(null);
        setEnviando(true);
        try {
            await confirmarCorreo(token, contrasena);
            setListo(true);
        } catch (err) {
            const status = isAxiosError(err) ? err.response?.status : undefined;
            setError(status === 429
                ? 'Hiciste demasiados intentos. Espera un minuto e inténtalo de nuevo.'
                : status === 400
                    ? 'No pudimos confirmar tu cuenta: la contraseña no coincide o el enlace venció. Si pasaron más de 24 horas, regístrate de nuevo para recibir otro enlace.'
                    : 'No pudimos conectar con el servidor. Revisa tu conexión e inténtalo de nuevo.');
        } finally {
            setEnviando(false);
        }
    }

    if (listo) {
        return (
            <div role="status" className="p-4 bg-green-50 border border-green-200 rounded-xl text-green-900 flex flex-col gap-3">
                <p className="font-semibold">Tu cuenta quedó confirmada.</p>
                <Link href="/login" className={`${BOTON_PRIMARIO} min-h-12 px-5`}>Iniciar sesión</Link>
            </div>
        );
    }

    return (
        <form onSubmit={confirmar} className="flex flex-col gap-4">
            <p className="text-gray-700">Para activar tu cuenta, ingresa la contraseña que elegiste al registrarte.</p>
            <label className="flex flex-col gap-1 text-sm font-medium text-gray-700">
                Contraseña
                <input type="password" required autoComplete="current-password" value={contrasena}
                    onChange={(e) => setContrasena(e.target.value)} aria-invalid={!!error || undefined}
                    aria-describedby={error ? 'error-confirmar' : undefined} className={CAMPO} />
            </label>
            {error && <p id="error-confirmar" role="alert" className="text-red-700 text-sm">{error}</p>}
            <button type="submit" disabled={enviando || !contrasena} className={`${BOTON_PRIMARIO} min-h-12 px-5`}>
                {enviando ? 'Confirmando…' : 'Confirmar cuenta'}
            </button>
            <p className="text-sm text-gray-600">¿Olvidaste la contraseña? <Link href="/registro" className="underline">Regístrate de nuevo</Link> con el mismo correo y usa el enlace del nuevo correo.</p>
        </form>
    );
}
