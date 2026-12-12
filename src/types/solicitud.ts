import type { Moneda } from "./modeloCasa";
import { TONO } from "@/lib/estilos";

export interface CrearSolicitudInput{
    nombre:string;
    apellido:string;
    correo:string;
    celular:string;
    mensaje?:string;
    // Exactamente uno de los dos: un modelo o un local de strip center (este último sin visita).
    id_modelo_casa?:string;
    id_local?:string;
    // Con id_modelo_casa: consulta por el arriendo de esa casa del modelo.
    id_unidad?:string;
    visitaPreferida?:string;
    aceptaPrivacidad:boolean;
}
export type OrigenSolicitud = 'WEB' | 'SALA_VENTAS' | 'TELEFONO' | 'WHATSAPP';
// Última vista de la bandeja, para volver a ella desde la ficha.
export const CLAVE_ULTIMA_BANDEJA = 'inmocap:ultima-bandeja';

export const ETIQUETA_ORIGEN: Record<OrigenSolicitud, string> = {
    WEB: 'Web', SALA_VENTAS: 'Sala de ventas', TELEFONO: 'Teléfono', WHATSAPP: 'WhatsApp',
};

export type EstadoVisita = 'POR_CONFIRMAR' | 'CONFIRMADA' | 'ASISTIO' | 'NO_ASISTIO';
export const ETIQUETA_VISITA: Record<EstadoVisita, string> = {
    POR_CONFIRMAR: 'Por confirmar', CONFIRMADA: 'Confirmada', ASISTIO: 'Asistió', NO_ASISTIO: 'No asistió',
};
export const COLOR_VISITA: Record<EstadoVisita, string> = {
    POR_CONFIRMAR: TONO.aviso, CONFIRMADA: TONO.exito, ASISTIO: TONO.neutro, NO_ASISTIO: TONO.peligro,
};
// La etapa la calcula la API; el panel solo la muestra.
export type EtapaSolicitud = 'NUEVO' | 'CONTACTADO' | 'VISITO' | 'COTIZADO' | 'RESERVO' | 'DESCARTADO';
export const ETIQUETA_ETAPA: Record<EtapaSolicitud, string> = {
    NUEVO: 'Nuevo', CONTACTADO: 'Contactado', VISITO: 'Visitó', COTIZADO: 'Cotizado', RESERVO: 'Reservó', DESCARTADO: 'Descartado',
};
export const TONO_ETAPA: Record<EtapaSolicitud, string> = {
    NUEVO: TONO.aviso, CONTACTADO: TONO.exito, VISITO: TONO.exito, COTIZADO: TONO.exito, RESERVO: TONO.exito, DESCARTADO: TONO.neutro,
};

// DEVUELTA solo lo pone la devolución de una venta: no se ofrece al descartar a mano.
export type MotivoDescarte = 'PRECIO' | 'CREDITO' | 'UBICACION' | 'OTRA_OPCION' | 'NO_RESPONDE' | 'OTRO' | 'DEVUELTA';
export const ETIQUETA_MOTIVO: Record<MotivoDescarte, string> = {
    PRECIO: 'Precio', CREDITO: 'No califica al crédito', UBICACION: 'Ubicación',
    OTRA_OPCION: 'Compró o arrendó en otro lado', NO_RESPONDE: 'No responde', OTRO: 'Otro', DEVUELTA: 'Devuelta por no pago',
};
export const textoMotivo = (motivo: MotivoDescarte, detalle: string | null) => motivo === 'OTRO' && detalle ? `Otro: ${detalle}` : ETIQUETA_MOTIVO[motivo];

// Una visita que ya pasó sin marcar asistencia sigue "abierta" y hay que cerrarla.
export const visitaAbierta = (estado: EstadoVisita | null) => estado === 'POR_CONFIRMAR' || estado === 'CONFIRMADA';
// La píldora de estado vive en lib/estilos para que todo el panel use la misma.
export { PILDORA } from "@/lib/estilos";

export type CrearSolicitudPanelInput = Omit<CrearSolicitudInput, 'aceptaPrivacidad'> & {
    origen: Exclude<OrigenSolicitud, 'WEB'>;
    clienteInformado: boolean;
};

export interface NotaSolicitud {
    id: string;
    texto: string;
    creadoEn: string;
    usuario: { id: string; nombre: string } | null;
    // La otra solicitud que menciona la nota (al reservar un lote de otro modelo).
    solicitudRelacionada?: { id: string } | null;
}

// Valores guardados al emitir la cotización.
export interface DatosCotizacion {
    nombreModelo: string;
    precio: number;
    moneda: Moneda;
    tipoOperacion: string;
    uf: { valor: number; fecha: string } | null;
    pie: number;
    tasa: number;
    plazo: number;
    validez: number;
    nota: string;
    // Beneficios al emitir; las cotizaciones anteriores a la Fase 2 no los traen.
    bono?: string | null;
    descuentoPct?: number | null;
    pieCuotas?: number | null;
    prestamoPiePct?: number | null;
}

export interface CotizacionEmitida {
    id: string;
    folio: number;
    datos: DatosCotizacion;
    creadoEn: string;
    usuario?: { id: string; nombre: string } | null;
}

export const folioCotizacion = (folio: number) => `COT-${String(folio).padStart(6, '0')}`;
