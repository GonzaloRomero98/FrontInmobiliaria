import { REGISTRO_PROPIETARIOS_ABIERTO } from "@/lib/sitio";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";

export default function LayoutRegistro({ children }: { children: ReactNode }) {
    if (!REGISTRO_PROPIETARIOS_ABIERTO) notFound();
    return children;
}
