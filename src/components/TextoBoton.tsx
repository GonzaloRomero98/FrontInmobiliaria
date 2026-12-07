// Texto de un botón que cambia mientras trabaja ("Guardar" → "Guardando…") sin que el botón cambie de ancho:
// los dos textos ocupan la misma celda y el botón toma el ancho del más largo. El oculto no lo leen los lectores de pantalla.
export default function TextoBoton({ ocupado, texto, textoOcupado }: { ocupado: boolean; texto: string; textoOcupado: string }) {
    return (
        <span className="grid *:col-start-1 *:row-start-1">
            <span className={ocupado ? 'invisible' : undefined}>{texto}</span>
            <span className={ocupado ? undefined : 'invisible'}>{textoOcupado}</span>
        </span>
    );
}
