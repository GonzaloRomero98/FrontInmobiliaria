export type EstadoReserva = 'RESERVADA' | 'VENDIDA' | 'ANULADA' | 'DEVUELTA';

export const ETIQUETA_ESTADO_RESERVA: Record<EstadoReserva, string> = {
    RESERVADA: 'Reservada', VENDIDA: 'Vendida', ANULADA: 'Anulada', DEVUELTA: 'Devuelta por no pago',
};

export interface Reserva {
    id: string;
    rut: string;
    // La API rellena lote con el número de la unidad.
    lote: string | null;
    unidad?: { id: string; numero: string } | null;
    estado: EstadoReserva;
    creadoEn: string;
}
