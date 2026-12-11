// Mismos nombres y forma que el módulo `unidad` del backend.
export type EstadoUnidad = 'LIBRE' | 'RESERVADA' | 'VENDIDA' | 'EN_ARRIENDO' | 'ARRENDADA';
// El estado de arriendo de una unidad que está en arriendo; sin arriendo es null.
export type EstadoArriendo = 'DISPONIBLE' | 'ARRENDADA';

export const ETIQUETA_ESTADO_UNIDAD: Record<EstadoUnidad, string> = {
    LIBRE: 'Libre',
    RESERVADA: 'Reservada',
    VENDIDA: 'Vendida',
    EN_ARRIENDO: 'En arriendo',
    ARRENDADA: 'Arrendada',
};

export interface UnidadConEstado {
    id: string;
    numero: string;
    piso: number | null;
    estado: EstadoUnidad;
    // Pesos al mes; solo con la unidad en arriendo.
    renta: number | null;
    modelo: { id: string; nombreModelo: string; tipoVivienda: string; activo: boolean };
}

export interface PlanoProyecto {
    planoUrl: string | null;
    unidades: UnidadConEstado[];
}

// Casa: solo cantidad. Departamento: pisos y terminación.
export type PedidoUnidades = { cantidad: number } | { pisoDesde: number; pisoHasta: number; terminacion: string };

export interface CambiosUnidad {
    numero?: string;
    piso?: number | null;
}
