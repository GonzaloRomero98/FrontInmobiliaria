import { api } from "@/lib/api";
import { CambiosUnidad, EstadoArriendo, PedidoUnidades, PlanoProyecto, UnidadConEstado } from "@/types/unidad";

export async function obtenerPlano(idProyecto: string): Promise<PlanoProyecto> {
    const { data } = await api.get(`/proyectos/${idProyecto}/unidades`);
    return data;
}

export async function listarUnidades(idModelo: string): Promise<UnidadConEstado[]> {
    const { data } = await api.get(`/modeloCasa/admin/${idModelo}/unidades`);
    return data;
}

export async function agregarUnidades(idModelo: string, pedido: PedidoUnidades): Promise<UnidadConEstado[]> {
    const { data } = await api.post(`/modeloCasa/admin/${idModelo}/unidades`, pedido);
    return data;
}

// El backend devuelve la unidad sin estado ni modelo: el llamador vuelve a listar.
export async function actualizarUnidad(id: string, cambios: CambiosUnidad): Promise<void> {
    await api.patch(`/unidades/${id}`, cambios);
}

export async function eliminarUnidad(id: string): Promise<void> {
    await api.delete(`/unidades/${id}`);
}

// Renta en pesos enteros. Pone la casa en arriendo o, si ya lo está, solo cambia la renta. Solo ADMIN.
export async function fijarArriendo(id: string, renta: number): Promise<UnidadConEstado> {
    const { data } = await api.patch(`/unidades/${id}/arriendo`, { renta });
    return data;
}

// Vuelve a LIBRE, a la venta. Solo ADMIN.
export async function sacarDelArriendo(id: string): Promise<UnidadConEstado> {
    const { data } = await api.delete(`/unidades/${id}/arriendo`);
    return data;
}

// Marcar arrendada o volver a disponible. También lo puede hacer el ejecutivo.
export async function cambiarEstadoArriendo(id: string, estado: EstadoArriendo): Promise<UnidadConEstado> {
    const { data } = await api.patch(`/unidades/${id}/arriendo/estado`, { estado });
    return data;
}
