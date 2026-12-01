export type Rol = 'ADMIN' | 'SECRETARIO' | 'PROPIETARIO';

// Página de inicio de cada rol: la usan el proxy, el login, el menú del sitio y el panel.
export const INICIO_POR_ROL: Record<Rol, string> = {
    ADMIN: '/admin',
    SECRETARIO: '/secretario',
    PROPIETARIO: '/propietario',
};

export const NOMBRE_ROL: Record<Rol, string> = {
    ADMIN: 'Administrador',
    SECRETARIO: 'Ejecutivo de ventas',
    PROPIETARIO: 'Propietario',
};

export const esRol = (valor: string | null | undefined): valor is Rol => !!valor && Object.hasOwn(INICIO_POR_ROL, valor);
