export const NOMBRE_SITIO = 'Inmocap';
export const DESCRIPCION_SITIO = 'Proyectos inmobiliarios en Chile con recorridos 3D, realidad aumentada y toda la información para decidir.';
export const URL_SITIO = (process.env.NEXT_PUBLIC_PAGE_URL || 'http://localhost:3000').replace(/\/$/, '');
export const WHATSAPP_NUMERO = (process.env.NEXT_PUBLIC_WHATSAPP_NUMERO ?? '').replace(/\D/g, '');

// Registro público de propietarios, cerrado salvo "abierto". Se fija al compilar; la API usa REGISTRO_PROPIETARIOS.
export const REGISTRO_PROPIETARIOS_ABIERTO = process.env.NEXT_PUBLIC_REGISTRO_PROPIETARIOS === 'abierto';

export const MAXIMO_COMPARAR = 3;

// Contacto general de la empresa, se muestra en el pie de página.
export const CONTACTO = {
    direccion: 'Carmen 459',
    telefono: '+56 9 8234 1513',
    telefonoEnlace: 'tel:+56982341513',
    correo: 'contacto@inmocap.cl',
};
