import { api } from "@/lib/api";
import { ActualizarProyectoInput, CrearPoyectoInput, EstadoLocal, Local, LocalInput, Proyecto } from "@/types/proyecto";
import { Normativa, NormativaGuardada, NormativaInput } from "@/types/normativa";
import { EntornoProyecto } from "@/types/entorno";
import { isAxiosError } from "axios";

export async function getProyectos():Promise<Proyecto[]>{
    const {data} = await api.get('/proyectos');
    return data;
}

export async function getProyectoPorId(id:string):Promise<Proyecto> {
    const {data} = await api.get(`/proyectos/${id}`);
    return data;
    
}

export async function crearPoryecto(dataFor:CrearPoyectoInput):Promise<Proyecto> {
    const {data}  = await api.post('/proyectos', dataFor)
    return data
}

export async function actualizarProyecto(id:string, cambios:ActualizarProyectoInput):Promise<Proyecto> {
    const {data} = await api.patch(`/proyectos/${id}`, cambios);
    return data;
}

async function getOpcional<T>(url:string):Promise<T | null> {
    try {
        const {data} = await api.get(url);
        return data;
    } catch (error) {
        if (isAxiosError(error) && error.response?.status === 404) return null;
        throw error;
    }
}

export function getNormativa(id:string):Promise<Normativa | null> {
    return getOpcional(`/proyectos/${id}/normativa`);
}

export async function guardarNormativa(id:string, normativa:NormativaInput):Promise<NormativaGuardada> {
    const {data} = await api.put(`/proyectos/${id}/normativa`, normativa);
    return data;
}

export function getEntorno(id:string):Promise<EntornoProyecto | null> {
    return getOpcional(`/proyectos/${id}/entorno`);
}

export async function actualizarEntorno(id:string):Promise<EntornoProyecto> {
    const {data} = await api.post(`/proyectos/${id}/entorno`);
    return data;
}

export async function despublicarProyecto(id:string):Promise<void> {
    await api.delete(`/proyectos/${id}`);
}

export async function eliminarProyecto(id:string):Promise<void> {
    await api.delete(`/proyectos/${id}/definitivo`);
}

export async function publicarProyecto(id:string):Promise<void> {
    await api.patch(`/proyectos/${id}/publicar`);
}

export async function getProyectosAdmin():Promise<Proyecto[]>{
    const {data} = await api.get('/proyectos/admin');
    return data;
}

// Locales de un strip center publicado, en orden natural por número.
export async function getLocalesPublicos(idProyecto:string):Promise<Local[]>{
    const {data} = await api.get(`/proyectos/${idProyecto}/locales`);
    return data;
}

export type LocalPanel = Local & {proyecto: Pick<Proyecto, 'id' | 'nombre' | 'activo'>};

// Panel: también los de strip centers despublicados. Sin idProyecto, los de todos, ordenados por strip center y número.
export async function getLocales(idProyecto?:string):Promise<LocalPanel[]>{
    const {data} = await api.get('/locales', {params:{id_proyecto:idProyecto}});
    return data;
}

// Lo usa el ejecutivo cuando el arriendo se cierra (o se cae) fuera del sistema.
export async function cambiarEstadoLocal(id:string, estado:EstadoLocal):Promise<void>{
    await api.patch(`/locales/${id}/estado`, {estado});
}

export async function crearLocal(idProyecto:string, local:LocalInput):Promise<Local>{
    const {data} = await api.post(`/proyectos/${idProyecto}/locales`, local);
    return data;
}

export async function actualizarLocal(id:string, cambios:Partial<LocalInput>):Promise<Local>{
    const {data} = await api.patch(`/locales/${id}`, cambios);
    return data;
}

export async function eliminarLocal(id:string):Promise<void>{
    await api.delete(`/locales/${id}`);
}
