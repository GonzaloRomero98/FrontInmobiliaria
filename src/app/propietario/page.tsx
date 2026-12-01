import type { Metadata } from "next";
import Link from "next/link";
import { PANEL_PAGINA, SUPERFICIE } from "@/lib/estilos";

export const metadata: Metadata = { title: "Mis casas" };

// Por ahora solo confirma que la cuenta está activa; publicar casas llega en el siguiente incremento.
export default function InicioPropietario() {
    return (
        <main className={PANEL_PAGINA}>
            <h1 className="text-2xl font-bold mb-6">Mis casas</h1>
            <section className={`${SUPERFICIE} p-6 flex flex-col gap-2 max-w-2xl`}>
                <p className="font-medium">Tu cuenta de propietario está activa.</p>
                <p className="text-sm text-gray-600">
                    Aquí verás las casas que publiques en arriendo, su estado y cuántas consultas reciben.
                    Mientras tanto puedes revisar tus datos en <Link href="/cuenta" className="underline">Mi perfil</Link>.
                </p>
            </section>
        </main>
    );
}
