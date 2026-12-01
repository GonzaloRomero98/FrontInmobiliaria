import { ReactNode } from "react";
import PanelLayout from "@/components/panel/PanelLayout";

// Solo llega el PROPIETARIO, porque proxy.ts ya revisa el rol antes.
export default function PropietarioLayout({ children }: { children: ReactNode }) {
    return <PanelLayout rol="PROPIETARIO">{children}</PanelLayout>;
}
