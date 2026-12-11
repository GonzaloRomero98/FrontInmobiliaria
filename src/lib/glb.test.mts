import { test } from "node:test";
import assert from "node:assert/strict";
import { analizarModelo3d, avisosModelo3d, revisarArchivoModelo3d } from "./glb.ts";

const GLTF = {
    nodes: [{ name: 'Casa' }, { name: 'Entrada' }],
    meshes: [{ primitives: [{ indices: 0, attributes: { POSITION: 1 } }, { mode: 1, indices: 2 }] }, { primitives: [{ attributes: { POSITION: 3 } }] }],
    accessors: [{ count: 300 }, { count: 120 }, { count: 999 }, { count: 30 }],
    extensionsUsed: ['KHR_draco_mesh_compression'],
};

// Arma un .glb: cabecera de 12 bytes y el bloque JSON relleno con espacios hasta múltiplo de 4.
function glb(json: object): ArrayBuffer {
    let texto = JSON.stringify(json);
    while (texto.length % 4) texto += ' ';
    const cuerpo = new TextEncoder().encode(texto);
    const datos = new DataView(new ArrayBuffer(20 + cuerpo.length));
    datos.setUint32(0, 0x46546c67, true);
    datos.setUint32(4, 2, true);
    datos.setUint32(8, 20 + cuerpo.length, true);
    datos.setUint32(12, cuerpo.length, true);
    datos.setUint32(16, 0x4e4f534a, true);
    new Uint8Array(datos.buffer, 20).set(cuerpo);
    return datos.buffer;
}

test('lee el JSON de un .glb: entrada, triángulos (sin contar líneas) y Draco', () => {
    assert.deepEqual(analizarModelo3d(glb(GLTF)), { tieneEntrada: true, triangulos: 110, draco: true });
});

test('lee un .gltf de texto', () => {
    const texto = new TextEncoder().encode(JSON.stringify({ nodes: [{ name: 'Piso2' }] }));
    assert.deepEqual(analizarModelo3d(texto.buffer as ArrayBuffer), { tieneEntrada: false, triangulos: 0, draco: false });
});

test('un archivo que no es glTF devuelve null', () => {
    assert.equal(analizarModelo3d(new TextEncoder().encode('no soy un modelo').buffer as ArrayBuffer), null);
    const roto = new DataView(glb(GLTF));
    roto.setUint32(12, 1_000_000, true);
    assert.equal(analizarModelo3d(roto.buffer), null);
});

test('avisos: sin entrada, pesado y sin Draco; ninguno si está bien', () => {
    assert.equal(avisosModelo3d({ tieneEntrada: false, triangulos: 200_000, draco: false }, 1024).length, 3);
    assert.equal(avisosModelo3d({ tieneEntrada: true, triangulos: 5_000, draco: false }, 11 * 1024 * 1024).length, 2);
    assert.deepEqual(avisosModelo3d({ tieneEntrada: true, triangulos: 5_000, draco: true }, 1024), []);
});

test('desde un archivo: lee solo el bloque JSON aunque venga el binario detrás', async () => {
    const archivo = new Blob([glb(GLTF), new Uint8Array(1000)]);
    assert.deepEqual(await revisarArchivoModelo3d(archivo), { tieneEntrada: true, triangulos: 110, draco: true });
});
