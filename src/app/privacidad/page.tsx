import type { Metadata } from "next";
import { REGISTRO_PROPIETARIOS_ABIERTO } from "@/lib/sitio";

export const metadata: Metadata = {
    title: "Política de privacidad",
};

const RESPONSABLE = "Inmocap";
const CORREO_CONTACTO = "contacto@inmocap.cl";
const DIAS_RETENCION = 365;
// Igual que DIAS_SIN_CONFIRMAR en el backend (auth.service.ts).
const DIAS_CUENTA_SIN_CONFIRMAR = 7;

export default function PoliticaPrivacidad() {
    return (
        <main className="max-w-3xl mx-auto px-4 py-10 flex flex-col gap-6">
            <h1 className="text-3xl font-bold">Política de privacidad</h1>

            <section className="flex flex-col gap-2">
                <h2 className="text-xl font-semibold">Qué datos recopilamos</h2>
                <p>
                    Cuando envías el formulario de contacto de una propiedad guardamos tu nombre, apellido,
                    correo electrónico, número de celular, el mensaje que escribas (opcional), la propiedad
                    consultada y la fecha en que aceptaste esta política.
                </p>
            </section>

            <section className="flex flex-col gap-2">
                <h2 className="text-xl font-semibold">Para qué los usamos</h2>
                <p>
                    Solo para contactarte y responder tu consulta sobre la propiedad. No los usamos para
                    publicidad ni los compartimos con terceros.
                </p>
            </section>

            <section className="flex flex-col gap-2">
                <h2 className="text-xl font-semibold">Cuánto tiempo los guardamos</h2>
                <p>
                    Tus datos se eliminan automáticamente {DIAS_RETENCION} días después de enviada la
                    solicitud, o antes si lo pides.
                </p>
                <p>
                    Si realizas una reserva o compra, tus datos se conservan mientras dure la relación
                    contractual y los plazos legales que correspondan.
                </p>
                <p>
                    Por seguridad registramos cada envío del formulario y cada acceso del personal a tus
                    datos (fecha, acción y dirección IP). Ese registro se conserva 2 años y luego se
                    elimina automáticamente.
                </p>
            </section>

            <section className="flex flex-col gap-2">
                <h2 className="text-xl font-semibold">Quién puede verlos y cómo los protegemos</h2>
                <p>
                    Solo el personal autorizado de {RESPONSABLE} que gestiona las solicitudes. El acceso
                    requiere usuario y contraseña, queda registrado, y los datos viajan y se almacenan en
                    servidores con conexiones cifradas.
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
                        Los usamos para identificarte como dueño, permitirte entrar a tu cuenta y coordinar contigo
                        las visitas a tu casa. Tu correo recibe solo los mensajes de tu cuenta, como el enlace para
                        confirmarla. Solo el personal autorizado de {RESPONSABLE} puede ver estos datos.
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
                <p>
                    Los mapas se cargan desde OpenStreetMap, que recibe tu dirección IP al mostrar el mapa,
                    como ocurre con cualquier sitio web que visitas.
                </p>
            </section>

            <section className="flex flex-col gap-2">
                <h2 className="text-xl font-semibold">Tus derechos</h2>
                <p>
                    Puedes pedir acceder a tus datos, corregirlos, eliminarlos u oponerte a su uso
                    escribiendo a <a href={`mailto:${CORREO_CONTACTO}`} className="underline">{CORREO_CONTACTO}</a> desde
                    el correo con que enviaste la solicitud{REGISTRO_PROPIETARIOS_ABIERTO && ' o con el que creaste tu cuenta'}.
                </p>
            </section>

            <p className="text-sm text-gray-500">Responsable del tratamiento: {RESPONSABLE}.</p>
        </main>
    );
}
