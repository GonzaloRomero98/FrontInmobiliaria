import { Caracteristica } from "./caracteristicas";
import { Proyecto } from "./proyecto";

export type Moneda = 'UF'|'CLP'
export type Operacion = 'VENTA'|'ARRIENDO'
export type EstadoModelo = 'DISPONIBLE'|'RESERVADO'|'VENDIDO'
export type TipoVivienda = 'CASA'|'DEPARTAMENTO'
export type Subsidio = 'DS1'|'DS19'

export const ETIQUETA_TIPO_VIVIENDA: Record<TipoVivienda, string> = {
    CASA: 'Casa',
    DEPARTAMENTO: 'Departamento',
};

export const SUBSIDIOS: Subsidio[] = ['DS1', 'DS19'];

// Primero la foto principal y luego la galería en orden, sin repetir la principal.
export function imagenesModelo(modelo: Pick<ModeloCasa, 'imgPrincipal' | 'fotos'>): string[] {
    return [...new Set([modelo.imgPrincipal, ...(modelo.fotos ?? []).map((f) => f.urlImagen)].filter(Boolean))];
}

export const ETIQUETA_ESTADO: Record<EstadoModelo, string> = {
    DISPONIBLE: 'Disponible',
    RESERVADO: 'Reservado',
    VENDIDO: 'Vendido',
};

export interface FotoGaleria{
    id:string;
    urlImagen:string;
    orden:number;
}

// Casa del modelo disponible en arriendo; la renta son pesos al mes.
export interface ArriendoPublico{
    id:string;
    numero:string;
    renta:number;
}

export interface ModeloCasa{
    id:string;
    nombreModelo:string;
    tipoOperacion:Operacion;
    dormitorios:number;
    banos:number;
    estacionamientos: number;
    mascotas:boolean;
    tipoVivienda:TipoVivienda;
    superficieConstruida:number;
    superficieTerreno:number | null;
    precio:number;
    moneda:Moneda;
    gastosComunes:number | null;
    modelo3dUrl:string | null;
    // Vista inicial del visor 3D (camera-orbit y camera-target); null = encuadre por defecto.
    camara3d:string | null;
    camaraObjetivo:string | null;
    planoUrl:string | null;
    subsidios:Subsidio[];
    bono:string | null;
    // Beneficios de la venta; null = sin ese beneficio.
    descuentoPct:number | null;
    pieCuotas:number | null;
    prestamoPiePct:number | null;
    imgPrincipal: string;
    estado:EstadoModelo;
    unidades:number;
    unidadesReservadas:number;
    unidadesVendidas:number;
    unidadesArriendo:number;
    arriendos:ArriendoPublico[];
    activo:boolean;
    creadoEn:string;
    proyecto: Proyecto;
    caracteristicas:Caracteristica[];
    fotos:FotoGaleria[];
}

export interface ModeloCasaInput{
    id_proyecto:string;
    nombreModelo:string;
    tipoOperacion:Operacion;
    dormitorios:number;
    banos:number;
    estacionamiento:number;
    mascotas:boolean;
    tipoVivienda:TipoVivienda;
    superficieConstruida:number;
    superficieTerreno:number | null;
    precio:number;
    moneda:Moneda;
    gastosComunes:number | null;
    modelo3dUrl?:string | null;
    camara3d?:string | null;
    camaraObjetivo?:string | null;
    planoUrl?:string | null;
    subsidios:Subsidio[];
    bono:string | null;
    descuentoPct?:number | null;
    pieCuotas?:number | null;
    prestamoPiePct?:number | null;
    imgPrincipal: string;
    caracteristicasID:number[];
    unidades?:number;
    pisoDesde?:number;
    pisoHasta?:number;
    terminacion?:string;
    activo?:boolean;
    confirmarExceso?:boolean;
}
export type OrdenBusqueda = 'precio_asc' | 'precio_desc' | 'superficie_desc' | 'recientes';

export interface FiltrosBusqueda{
    tipoOperacion?:Operacion;
    id_region?:string;
    id_ciudad?:string;
    tipoVivienda?:TipoVivienda;
    moneda?:Moneda;
    precioMin?:string;
    precioMax?:string;
    dormitorios?:string;
    banos?:string;
    superficieMin?:string;
    mascotas?:'true';
    orden?:OrdenBusqueda;
}
