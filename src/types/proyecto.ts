import { Ciudad } from "./ubicacion";
import type { Moneda } from "./modeloCasa";
import type { HorariosSala } from "@/lib/horarioSala";

export type EtapaProyecto = 'EN_VERDE' | 'EN_BLANCO' | 'ENTREGA_INMEDIATA';

export const ETIQUETA_ETAPA: Record<EtapaProyecto, string> = {
    EN_VERDE: 'En verde',
    EN_BLANCO: 'En blanco',
    ENTREGA_INMEDIATA: 'Entrega inmediata',
};

// Se arma el texto sin pasar por UTC, que podía correr la fecha un día.
export function formatearMesEntrega(fecha: string): string {
    const [anio, mes] = fecha.split('-').map(Number);
    return new Date(anio, mes - 1, 1).toLocaleDateString('es-CL', { month: 'long', year: 'numeric' });
}

export interface Proyecto{
    id:string;
    nombre:string;
    descripcion: string;
    imagenPortada: string;
    direccion: string | null;
    latitud: number | null;
    longitud: number | null;
    etapa: EtapaProyecto | null;
    fechaEntrega: string | null;
    salaDireccion: string | null;
    salaHorario: string | null;
    salaHorarios: HorariosSala | null;
    salaTelefono: string | null;
    salaLatitud: number | null;
    salaLongitud: number | null;
    activo:boolean;
    // Fila de locales comerciales en arriendo. Se fija al crear.
    esStripCenter:boolean;
    planoUrl: string | null;
    creadoEn:string;
    ciudad:Ciudad;
}

export type EstadoLocal = 'DISPONIBLE' | 'ARRENDADO';

export const ETIQUETA_ESTADO_LOCAL: Record<EstadoLocal, string> = {
    DISPONIBLE: 'Disponible',
    ARRENDADO: 'Arrendado',
};

export interface LocalInput{
    numero:string;
    superficie:number;
    renta:number;
    moneda:Moneda;
}

export interface Local extends LocalInput{
    id:string;
    estado:EstadoLocal;
}

export interface CrearPoyectoInput{
    nombre:string;
    id_ciudad:number
    descripcion?: string;
    imagenPortada?: string;
    direccion?: string;
    latitud?: number;
    longitud?: number;
    etapa?: EtapaProyecto | null;
    fechaEntrega?: string | null;
    salaDireccion?: string | null;
    salaHorario?: string | null;
    salaHorarios?: HorariosSala | null;
    salaTelefono?: string | null;
    salaLatitud?: number | null;
    salaLongitud?: number | null;
    confirmarCercania?: boolean;
    esStripCenter?: boolean;
    planoUrl?: string | null;
}

// Enlace de Google Maps sin API ni clave. Usa las coordenadas si existen.
export function urlComoLlegar(p: Pick<Proyecto, 'salaDireccion' | 'salaLatitud' | 'salaLongitud'>): string {
    const destino = p.salaLatitud !== null && p.salaLongitud !== null ? `${p.salaLatitud},${p.salaLongitud}` : p.salaDireccion ?? '';
    return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destino)}`;
}

export type ActualizarProyectoInput = Partial<Omit<CrearPoyectoInput, 'esStripCenter'>>;
