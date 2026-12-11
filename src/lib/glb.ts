// Revisa un modelo 3D en el navegador antes de subirlo, sin librerías: solo se lee el JSON del glTF.
// Un .glb es una cabecera de 12 bytes ("glTF", versión, largo) y luego bloques; el primero es el JSON.

export interface AnalisisModelo3d {
    tieneEntrada: boolean;
    triangulos: number;
    draco: boolean;
}

interface GltfJson {
    nodes?: { name?: string }[];
    meshes?: { primitives?: { mode?: number; indices?: number; attributes?: { POSITION?: number } }[] }[];
    accessors?: { count?: number }[];
    extensionsUsed?: string[];
}

export const MAX_BYTES_SUGERIDO = 10 * 1024 * 1024;
export const MAX_TRIANGULOS_SUGERIDO = 100_000;

const MAGIA_GLTF = 0x46546c67; // "glTF" en little endian
const BLOQUE_JSON = 0x4e4f534a; // "JSON"

// De un .glb solo lee la cabecera y el bloque JSON, para no cargar en memoria un archivo de 100 MB.
export async function revisarArchivoModelo3d(archivo: Blob): Promise<AnalisisModelo3d | null> {
    const cabecera = new DataView(await archivo.slice(0, 20).arrayBuffer());
    const esGlb = cabecera.byteLength === 20 && cabecera.getUint32(0, true) === MAGIA_GLTF;
    return analizarModelo3d(await (esGlb ? archivo.slice(0, 20 + cabecera.getUint32(12, true)) : archivo).arrayBuffer());
}

// Devuelve null si el archivo no es un glTF que se pueda leer.
export function analizarModelo3d(contenido: ArrayBuffer): AnalisisModelo3d | null {
    try {
        return analizarJson(JSON.parse(leerTextoJson(contenido)) as GltfJson);
    } catch {
        return null;
    }
}

function leerTextoJson(contenido: ArrayBuffer): string {
    const datos = new DataView(contenido);
    // Un .gltf ya es el JSON.
    if (contenido.byteLength < 20 || datos.getUint32(0, true) !== MAGIA_GLTF) return new TextDecoder().decode(contenido);
    const largo = datos.getUint32(12, true);
    if (datos.getUint32(16, true) !== BLOQUE_JSON || 20 + largo > contenido.byteLength) throw new Error('GLB sin bloque JSON');
    return new TextDecoder().decode(new Uint8Array(contenido, 20, largo));
}

function analizarJson(gltf: GltfJson): AnalisisModelo3d {
    const cantidad = (i?: number) => (i === undefined ? 0 : gltf.accessors?.[i]?.count ?? 0);
    const triangulos = (gltf.meshes ?? []).flatMap((m) => m.primitives ?? [])
        // Modo 4 (o sin modo) son triángulos; líneas y puntos no cuentan.
        .filter((p) => (p.mode ?? 4) === 4)
        .reduce((total, p) => total + Math.floor((p.indices !== undefined ? cantidad(p.indices) : cantidad(p.attributes?.POSITION)) / 3), 0);
    return {
        tieneEntrada: (gltf.nodes ?? []).some((n) => n.name === 'Entrada'),
        triangulos,
        draco: (gltf.extensionsUsed ?? []).includes('KHR_draco_mesh_compression'),
    };
}

// Avisos que no bloquean la subida.
export function avisosModelo3d(analisis: AnalisisModelo3d, bytes: number): string[] {
    const avisos: string[] = [];
    if (!analisis.tieneEntrada) avisos.push('El recorrido interior empezará en el centro de la planta; agrega un Empty llamado Entrada en la puerta.');
    if (bytes > MAX_BYTES_SUGERIDO || analisis.triangulos > MAX_TRIANGULOS_SUGERIDO) avisos.push('Optimiza el modelo con el script (npm run optimizar-glb en el backend) para que cargue rápido en el celular.');
    if (!analisis.draco) avisos.push('El modelo no está comprimido con Draco; el script de optimización lo comprime.');
    return avisos;
}
