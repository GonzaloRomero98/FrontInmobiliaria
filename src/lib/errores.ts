import { isAxiosError } from "axios";

// NestJS envía las reglas de negocio como texto y las validaciones como lista, a veces en inglés:
// de la lista se muestra el texto propio de la pantalla.
export function mensajeError(err: unknown, porDefecto: string): string {
    const mensaje = isAxiosError(err) ? err.response?.data?.message : null;
    return typeof mensaje === 'string' ? mensaje : porDefecto;
}
