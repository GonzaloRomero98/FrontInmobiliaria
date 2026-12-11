import { isAxiosError } from "axios";
import { api } from "@/lib/api";
import { Reserva } from "@/types/reserva";

// Con otroModelo la reserva cae en una solicitud nueva: idSolicitud es la de la reserva, que puede no ser la que se mandó.
export async function crearReserva(input: { id_solicitud: string; rut: string; id_unidad: string; otroModelo?: boolean }): Promise<{ reserva: Reserva; idSolicitud: string }> {
    const { data } = await api.post('/reservas', input);
    return data;
}

// Si el error es el 409 de "esa unidad es de otro modelo", devuelve el modelo de la unidad; si no, null.
export function modeloDelConflicto(err: unknown): { id: string; nombreModelo: string } | null {
    if (!isAxiosError(err) || err.response?.status !== 409 || err.response.data?.codigo !== 'OTRO_MODELO') return null;
    return err.response.data.modelo;
}

// Solo ADMIN. La respuesta trae la solicitud y el modelo de antes de devolver: hay que recargar la ficha.
export async function devolverReserva(id: string): Promise<Reserva> {
    const { data } = await api.patch(`/reservas/${id}/devolver`);
    return data;
}

export async function cambiarEstadoReserva(id: string, estado: 'VENDIDA' | 'ANULADA'): Promise<Reserva> {
    const { data } = await api.patch(`/reservas/${id}/estado`, { estado });
    return data;
}
