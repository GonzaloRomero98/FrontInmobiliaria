import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { REGISTRO_PROPIETARIOS_ABIERTO } from "@/lib/sitio";
import FormularioConfirmar from "./FormularioConfirmar";

export const metadata: Metadata = {
    title: "Confirmar cuenta",
    robots: { index: false },
};

export default async function Confirmar({ searchParams }: { searchParams: Promise<{ token?: string | string[] }> }) {
    if (!REGISTRO_PROPIETARIOS_ABIERTO) notFound();
    const { token } = await searchParams;
    const valido = typeof token === 'string' && /^[0-9a-f]{64}$/.test(token);

    return (
        <main className="max-w-md mx-auto px-4 py-12 sm:py-20">
            <h1 className="text-2xl font-bold mb-6">Confirma tu cuenta</h1>
            {valido ? <FormularioConfirmar token={token} /> : (
                <div role="alert" className="flex flex-col gap-3">
                    <p className="text-red-700">El enlace no es válido. Ábrelo tal como llegó en el correo, o <Link href="/registro" className="underline">regístrate de nuevo</Link> para recibir otro.</p>
                </div>
            )}
        </main>
    );
}
