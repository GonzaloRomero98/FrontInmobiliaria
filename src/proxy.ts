import { NextRequest, NextResponse } from "next/server";
import { esRol, INICIO_POR_ROL, Rol } from "@/lib/roles";

// Qué roles entran a cada sección. Es solo para no mostrar pantallas ajenas: los permisos los revisa la API.
const ACCESO: [prefijo: string, roles: Rol[]][] = [
    ['/admin', ['ADMIN']],
    ['/secretario', ['ADMIN', 'SECRETARIO']],
    ['/propietario', ['PROPIETARIO']],
    ['/cuenta', ['ADMIN', 'SECRETARIO', 'PROPIETARIO']],
];

export function proxy(request:NextRequest){
    const token = request.cookies.get('auth_token')?.value;
    const rol = request.cookies.get('rol_usuario')?.value;
    const {pathname} = request.nextUrl;

    const permitidos = ACCESO.find(([prefijo]) => pathname === prefijo || pathname.startsWith(`${prefijo}/`))?.[1];
    if(!permitidos){
        return NextResponse.next();
    }
    if(!token || !esRol(rol)){
        return NextResponse.redirect(new URL('/login', request.url));
    }
    // Con el rol equivocado se lleva a cada uno a su inicio en vez de al login.
    if(!permitidos.includes(rol)){
        return NextResponse.redirect(new URL(INICIO_POR_ROL[rol], request.url));
    }
    return NextResponse.next();
 }

 export const config = {
    matcher:['/admin/:path*', '/secretario/:path*', '/propietario/:path*', '/cuenta/:path*']
 }
