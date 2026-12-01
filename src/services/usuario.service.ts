import { api } from "@/lib/api";
import type { Rol } from "@/lib/roles";

export type { Rol };

export interface Usuario{
    id:string;
    correo:string;
    nombre:string;
    activo:boolean;
    creadoEn:string;
    fotoUrl:string | null;
    // null solo en cuentas de propietario que aún no confirman su correo.
    correoConfirmadoEn:string | null;
    rol:{id:number; nombre:Rol};
}

export const EVENTO_PERFIL_ACTUALIZADO = 'perfil-actualizado';

export async function getMiPerfil():Promise<Usuario>{
    const {data} = await api.get('/usuarios/me');
    return data;
}

export async function actualizarMiPerfil(cambios:{nombre?:string; fotoUrl?:string | null}):Promise<Usuario>{
    const {data} = await api.patch('/usuarios/me', cambios);
    window.dispatchEvent(new Event(EVENTO_PERFIL_ACTUALIZADO));
    return data;
}

export async function getUsuarios():Promise<Usuario[]>{
    const {data} = await api.get('/usuarios');
    return data;
}

// Los propietarios se registran solos; el admin solo crea cuentas del personal.
export async function crearUsuario(usuario:{correo:string; nombre:string; contrasena:string; rol:Exclude<Rol, 'PROPIETARIO'>}):Promise<Usuario>{
    const {data} = await api.post('/usuarios', usuario);
    return data;
}

export async function actualizarUsuario(id:string, cambios:{activo?:boolean; contrasena?:string}):Promise<Usuario>{
    const {data} = await api.patch(`/usuarios/${id}`, cambios);
    return data;
}

// El cambio invalida los tokens anteriores. La API deja uno nuevo en la cookie para que esta sesión siga abierta.
export async function cambiarMiContrasena(actual:string, nueva:string):Promise<void>{
    await api.patch('/usuarios/me/contrasena', {actual, nueva});
}
