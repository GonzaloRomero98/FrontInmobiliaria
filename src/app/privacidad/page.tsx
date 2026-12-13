import type { Metadata } from "next";
import { REGISTRO_PROPIETARIOS_ABIERTO } from "@/lib/sitio";

export const metadata: Metadata = {
    title: "Política de privacidad",
};

const RESPONSABLE = "Inmocap";
const CORREO_CONTACTO = "contacto@inmocap.cl";
// Cambiar la versión y la fecha cada vez que cambie el contenido (Ley 21.719, art. 14 ter a).
const VERSION = "2";
const FECHA_VERSION = "13 de diciembre de 2026";
const DIAS_RETENCION = 365;
// Igual que DIAS_SIN_CONFIRMAR en el backend (auth.service.ts).
const DIAS_CUENTA_SIN_CONFIRMAR = 7;

export default function PoliticaPrivacidad() {
    const correo = <a href={`mailto:${CORREO_CONTACTO}`} className="underline">{CORREO_CONTACTO}</a>;
    return (
        <main className="max-w-3xl mx-auto px-4 py-10 flex flex-col gap-6">
            <div className="flex flex-col gap-1">
                <h1 className="text-3xl font-bold">Política de privacidad</h1>
                <p className="text-sm text-gray-500">Versión {VERSION}, vigente desde el {FECHA_VERSION}.</p>
            </div>

            <section className="flex flex-col gap-2">
                <h2 className="text-xl font-semibold">Quién trata tus datos y qué ley aplica</h2>
                <p>
                    El responsable de tus datos es {RESPONSABLE}. Para cualquier consulta o solicitud sobre tus
                    datos escríbenos a {correo}.
                </p>
                <p>
                    Tratamos tus datos según la Ley 19.628 sobre protección de la vida privada. Desde el 15 de
                    octubre de 2027 aplicaremos además los cambios de la Ley 21.719, que entra en vigencia ese día.
                </p>
            </section>

            <section className="flex flex-col gap-2">
                <h2 className="text-xl font-semibold">Qué datos tratamos y de dónde vienen</h2>
                <p>
                    Todos los datos nos los entregas tú. No usamos fuentes de acceso público ni compramos bases
                    de datos. Tratamos datos de personas que consultan por una propiedad, visitan una sala de
                    ventas, piden una cotización o reservan.
                </p>
                <ul className="list-disc pl-6 flex flex-col gap-1">
                    <li>
                        <strong>Consulta:</strong> nombre, apellido, correo electrónico, número de celular, el mensaje
                        que escribas (opcional), la propiedad, casa o local consultado y la fecha en que aceptaste
                        esta política. Si consultas en la sala de ventas, por teléfono o por WhatsApp, el ejecutivo
                        registra los mismos datos después de informarte esta política.
                    </li>
                    <li><strong>Visita:</strong> la fecha y hora que pediste y si asististe.</li>
                    <li>
                        <strong>Seguimiento:</strong> las notas del ejecutivo sobre la atención, la fecha del próximo
                        contacto y, si dejas de estar interesado, el motivo.
                    </li>
                    <li><strong>Cotización:</strong> los valores cotizados (precio, pie, plazo y tasa).</li>
                    <li><strong>Reserva o compra:</strong> además, tu RUT y la casa o departamento reservado.</li>
                    <li>
                        <strong>Registro de seguridad:</strong> la fecha, la acción y la dirección IP de cada envío del
                        formulario y de cada acceso del personal a tus datos.
                    </li>
                </ul>
            </section>

            <section className="flex flex-col gap-2">
                <h2 className="text-xl font-semibold">Para qué los usamos y con qué base legal</h2>
                <ul className="list-disc pl-6 flex flex-col gap-1">
                    <li>
                        <strong>Responder tu consulta, coordinar visitas y cotizar:</strong> con tu consentimiento, que
                        das al aceptar esta política.
                    </li>
                    <li>
                        <strong>Registrar y cumplir una reserva o compra:</strong> porque es necesario para el contrato
                        que firmas con nosotros.
                    </li>
                    <li>
                        <strong>Registro de seguridad:</strong> por nuestro interés legítimo en proteger el sistema y
                        poder demostrar quién accedió a tus datos.
                    </li>
                </ul>
                <p>
                    No usamos tus datos para publicidad, no elaboramos perfiles y no tomamos decisiones
                    automatizadas sobre ti. Solo te escribimos por la consulta que hiciste, por ejemplo, para
                    confirmar o recordarte una visita.
                </p>
            </section>

            <section className="flex flex-col gap-2">
                <h2 className="text-xl font-semibold">Quién más recibe tus datos</h2>
                <p>
                    No vendemos ni cedemos tus datos. Para operar el sitio usamos dos proveedores que los tratan por
                    encargo nuestro y solo para ese fin:
                </p>
                <ul className="list-disc pl-6 flex flex-col gap-1">
                    <li>
                        <strong>Amazon Web Services:</strong> guarda la base de datos y los archivos del sitio en
                        servidores ubicados en Estados Unidos.
                    </li>
                    <li><strong>Google (Gmail):</strong> envía los correos de confirmación y recordatorio de visitas.</li>
                </ul>
                <p>
                    Por ahora ninguna autoridad chilena ha declarado si Estados Unidos ofrece un nivel adecuado de
                    protección de datos. Esa lista la publicará la Agencia de Protección de Datos Personales cuando
                    entre en funciones.
                </p>
                <p>
                    Los mapas se cargan desde OpenStreetMap, que recibe tu dirección IP al mostrar el mapa,
                    como ocurre con cualquier sitio web que visitas.
                </p>
            </section>

            <section className="flex flex-col gap-2">
                <h2 className="text-xl font-semibold">Cuánto tiempo los guardamos</h2>
                <p>
                    Tus datos se eliminan automáticamente {DIAS_RETENCION} días después de enviada la
                    solicitud, o antes si lo pides.
                </p>
                <p>
                    Si reservas o compras, tus datos se conservan mientras dure la relación contractual y los
                    plazos legales que correspondan, aunque pidas eliminarlos. Si eso ocurre, te explicamos el motivo.
                </p>
                <p>El registro de seguridad se conserva 2 años y luego se elimina automáticamente.</p>
            </section>

            <section className="flex flex-col gap-2">
                <h2 className="text-xl font-semibold">Cómo los protegemos</h2>
                <p>
                    Solo el personal autorizado de {RESPONSABLE} que atiende las solicitudes puede ver tus datos, y
                    cada persona ve únicamente lo que su cargo necesita. El acceso requiere usuario y contraseña, las
                    contraseñas se guardan cifradas y cada acceso queda en un registro que no se puede modificar.
                    Los datos viajan siempre por conexiones cifradas (HTTPS).
                </p>
            </section>

            {REGISTRO_PROPIETARIOS_ABIERTO && (
                <section className="flex flex-col gap-2">
                    <h2 className="text-xl font-semibold">Cuentas de propietarios</h2>
                    <p>
                        Si creas una cuenta para publicar tu casa en arriendo guardamos tu nombre, correo electrónico,
                        RUT, número de celular, tu contraseña cifrada (nunca la contraseña tal cual) y la fecha en que
                        aceptaste esta política.
                    </p>
                    <p>
                        Los usamos, con tu consentimiento, para identificarte como dueño, permitirte entrar a tu cuenta y
                        coordinar contigo las visitas a tu casa. Tu correo recibe solo los mensajes de tu cuenta, como el
                        enlace para confirmarla. Solo el personal autorizado de {RESPONSABLE} puede ver estos datos.
                    </p>
                    <p>
                        Si no confirmas tu correo, la cuenta y sus datos se eliminan automáticamente
                        {' '}{DIAS_CUENTA_SIN_CONFIRMAR} días después de tu último registro. Una cuenta confirmada se
                        conserva hasta que pidas eliminarla.
                    </p>
                </section>
            )}

            <section className="flex flex-col gap-2">
                <h2 className="text-xl font-semibold">Cookies y almacenamiento en tu navegador</h2>
                <p>
                    Este sitio no usa cookies de publicidad, analítica ni seguimiento. Si solo navegas el
                    catálogo, no guardamos ninguna cookie.
                </p>
                <p>
                    Si inicias sesión, usamos dos cookies técnicas necesarias para mantenerla abierta: una
                    con tu credencial de acceso y otra con tu tipo de cuenta. Se borran al cerrar sesión o
                    al cerrar el navegador, y la sesión vence 8 horas después de iniciarla. Sin ellas no es posible
                    ingresar, por eso no requieren tu aceptación.
                </p>
                <p>
                    Las propiedades que agregas al comparador se guardan solo en tu navegador
                    (almacenamiento local) y no se envían a nuestros servidores. Puedes quitarlas desde el
                    comparador o borrando los datos del sitio en tu navegador.
                </p>
            </section>

            <section className="flex flex-col gap-2">
                <h2 className="text-xl font-semibold">Tus derechos</h2>
                <p>Sobre tus datos puedes pedirnos:</p>
                <ul className="list-disc pl-6 flex flex-col gap-1">
                    <li><strong>Acceso:</strong> saber qué datos tenemos, de dónde vienen, para qué los usamos, a quién se entregan y por cuánto tiempo.</li>
                    <li><strong>Rectificación:</strong> corregirlos si están mal o incompletos.</li>
                    <li><strong>Supresión:</strong> eliminarlos.</li>
                    <li><strong>Oposición:</strong> que dejemos de usarlos para un fin determinado.</li>
                    <li><strong>Portabilidad:</strong> recibir una copia en un formato electrónico de uso común.</li>
                    <li>
                        <strong>Bloqueo:</strong> que suspendamos su uso mientras resolvemos una solicitud de
                        rectificación, supresión u oposición.
                    </li>
                </ul>
                <p>
                    También puedes retirar tu consentimiento cuando quieras, sin dar explicaciones. Eso no afecta lo
                    que hicimos antes con tus datos, y los eliminaremos salvo que los necesitemos para una reserva o
                    compra.
                </p>
                <p>
                    Para ejercer cualquiera de estos derechos escribe a {correo} desde el correo con que enviaste la
                    solicitud{REGISTRO_PROPIETARIOS_ABIERTO && ' o con el que creaste tu cuenta'}, indicando qué
                    derecho quieres ejercer y sobre qué datos. Es gratis. Te confirmaremos que la recibimos y te
                    responderemos por escrito en un máximo de 2 días hábiles, como exige hoy la Ley 19.628.
                </p>
                <p>
                    Si rechazamos tu solicitud o no te respondemos a tiempo, puedes recurrir al juez de letras en lo
                    civil (Ley 19.628, artículo 16).
                </p>
                <p>
                    Desde el 15 de octubre de 2027, con la Ley 21.719, el plazo de respuesta será de 30 días corridos,
                    extensible una sola vez por otros 30 días; el bloqueo se responderá en 2 días hábiles; y el reclamo
                    se presentará ante la Agencia de Protección de Datos Personales dentro de los 30 días hábiles
                    siguientes al rechazo o al vencimiento del plazo.
                </p>
            </section>

            <section className="flex flex-col gap-2">
                <h2 className="text-xl font-semibold">Cambios a esta política</h2>
                <p>
                    Si cambiamos esta política, publicaremos aquí la nueva versión con su fecha. Si el cambio afecta
                    el uso de datos que ya nos entregaste, te pediremos de nuevo tu consentimiento cuando corresponda.
                </p>
            </section>
        </main>
    );
}
