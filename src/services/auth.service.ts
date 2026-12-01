import { api } from "@/lib/api";
import type { Rol } from "@/lib/roles";

interface loginData{
    correo:string;
    contrasena:string;
}

interface loginResponse{
    usuario:{
        id:string;
        correo:string;
        rol:Rol
    };
}
export async function login(data:loginData):Promise<loginResponse> {
    const {data: response} = await api.post('/auth/login',data);
    return response
}

export async function logout():Promise<void>{
    await api.post('/auth/logout');
}

export interface DatosRegistro{
    nombre:string;
    correo:string;
    contrasena:string;
    rut:string;
    celular:string;
    aceptaPrivacidad:boolean;
}

// La API responde siempre el mismo mensaje, exista o no la cuenta.
export async function registrarPropietario(datos:DatosRegistro):Promise<{mensaje:string}>{
    const {data} = await api.post('/auth/registro', datos);
    return data;
}

export async function confirmarCorreo(token:string, contrasena:string):Promise<void>{
    await api.post('/auth/confirmar', {token, contrasena});
}
