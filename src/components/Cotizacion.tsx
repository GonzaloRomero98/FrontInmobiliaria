'use client'

import { useEffect, useState } from "react";
import { flushSync } from "react-dom";
import Link from "next/link";
import { avisar } from "@/components/Dialogos";
import { usePanel } from "@/components/panel/PanelLayout";
import { mensajeError } from "@/lib/errores";
import { CotizacionEmitida, DatosCotizacion, folioCotizacion } from "@/types/solicitud";
import EtapaEntrega from "@/components/EtapaEntrega";
import { calcularCredito } from "@/lib/hipotecario";
import { equivalencia, formatearCLP, formatearNumero, formatearPrecio, plural, precioConDescuento, textosBeneficios } from "@/lib/formato";
import { fechaUF, type ValorUF } from "@/lib/uf";
import { emitirCotizacion, FichaSolicitud, getSolicitud } from "@/services/solicitud.service";
import { ETIQUETA_ESTADO, ETIQUETA_TIPO_VIVIENDA } from "@/types/modeloCasa";
import { CAMPO_PANEL, NORMAL, PANEL_PRIMARIO, SUPERFICIE } from "@/lib/estilos";
import { CargandoLista } from "@/components/panel/Tablero";

const fecha = (d: Date) => d.toLocaleDateString('es-CL');

// Al imprimir solo queda la hoja, sin el menú del panel y con los colores de fondo.
const ESTILO_IMPRESION = `
@page { size: A4; margin: 14mm; }
@media print {
  header, footer, .no-imprimir { display: none !important; }
  main { padding: 0 !important; max-width: none !important; }
  .hoja { border: none !important; box-shadow: none !important; padding: 0 !important; }
}
.hoja, .hoja * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
`;

function Fila({ etiqueta, valor, detalle }: { etiqueta: string; valor: string; detalle?: string | null }) {
    return (
        <div className="flex flex-col sm:flex-row sm:justify-between gap-0.5 sm:gap-4 py-2 border-b last:border-b-0">
            <dt className="text-gray-600">{etiqueta}</dt>
            <dd className="sm:text-right font-medium">
                {valor}
                {detalle && <span className="block text-xs font-normal text-gray-500">≈ {detalle}</span>}
            </dd>
        </div>
    );
}

function Campo({ etiqueta, valor, onCambio, min, max, step = 1 }: { etiqueta: string; valor: number; onCambio: (v: number) => void; min: number; max: number; step?: number }) {
    return (
        <label className="flex flex-col gap-1 text-sm">
            {etiqueta}
            <input type="number" value={valor} min={min} max={max} step={step}
                // Los valores fuera de rango se ajustan para que el PDF no muestre, por ejemplo, un pie de 150 %.
                onChange={(e) => onCambio(Math.min(max, Math.max(min, Number(e.target.value) || 0)))}
                className={CAMPO_PANEL} />
        </label>
    );
}

// Sin idCotizacion es una cotización nueva, que recibe folio al emitirla.
// Con idCotizacion es una ya emitida y se muestra con sus valores guardados.
export default function Cotizacion({ idSolicitud, idCotizacion, uf: ufDelDia }: { idSolicitud: string; idCotizacion?: string; uf: ValorUF | null }) {
    const [solicitud, setSolicitud] = useState<FichaSolicitud | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [condiciones, setCondiciones] = useState({ pie: 20, tasa: 4.5, plazo: 25, validez: 15, nota: '' });
    const [emitida, setEmitida] = useState<CotizacionEmitida | null>(null);
    const [emitiendo, setEmitiendo] = useState(false);
    const { perfil } = usePanel();

    useEffect(() => {
        getSolicitud(idSolicitud).then((s) => {
            setSolicitud(s);
            if (!idCotizacion) return;
            const guardada = s.cotizaciones.find((c) => c.id === idCotizacion);
            if (guardada) setEmitida(guardada);
            else setError('No se encontró la cotización');
        }).catch(() => setError('No se pudo cargar la solicitud'));
    }, [idSolicitud, idCotizacion]);

    const cambiar = (campo: keyof typeof condiciones) => (valor: number | string) => {
        setCondiciones((c) => ({ ...c, [campo]: valor }));
        setEmitida(null);
    };

    async function descargar() {
        if (!emitida) {
            setEmitiendo(true);
            try {
                const nueva = await emitirCotizacion(idSolicitud, { ...condiciones, nota: condiciones.nota.trim(), uf: ufDelDia });
                // El folio tiene que estar en la hoja antes de abrir el diálogo de impresión.
                flushSync(() => setEmitida(nueva));
            } catch (err) {
                avisar(mensajeError(err, 'No se pudo guardar la cotización; no se descargó'), { error: true });
                return;
            } finally {
                setEmitiendo(false);
            }
        }
        window.print();
    }

    useEffect(() => {
        // El título se usa como nombre del archivo al guardar como PDF.
        if (solicitud?.modeloCasa) document.title = `Cotización ${solicitud.modeloCasa.nombreModelo} - ${solicitud.nombre} ${solicitud.apellido}`;
    }, [solicitud]);

    if (error) return <main className="max-w-3xl mx-auto px-4 py-10 text-red-700"><p role="alert">{error}</p></main>;
    if (!solicitud) return <main className="max-w-3xl mx-auto px-4 py-10"><CargandoLista filas={3} alto="h-20" etiqueta="Cargando la cotización" /></main>;

    const modelo = solicitud.modeloCasa;
    // La API rechaza cotizar un local; aquí se explica en vez de mostrar el formulario.
    if (!modelo) return (
        <main className="max-w-3xl mx-auto px-4 py-10 flex flex-col gap-3">
            <p role="alert" className="font-medium">Los locales no se cotizan.</p>
            <p className="text-sm text-gray-600">Cuando el arriendo se cierre, marca el local como arrendado en Locales.</p>
            <div className="flex flex-wrap gap-4 text-sm">
                <Link href={`/secretario/solicitudes/${idSolicitud}`} className="underline">← Ficha de {solicitud.nombre} {solicitud.apellido}</Link>
                <Link href="/secretario/locales" className="underline">Ir a Locales</Link>
            </div>
        </main>
    );
    const { proyecto } = modelo;
    const d = emitida?.datos;
    const { pie, tasa, plazo, validez, nota } = d ?? condiciones;
    const precioLista = d?.precio ?? Number(modelo.precio);
    const moneda = d?.moneda ?? modelo.moneda;
    const uf = d ? d.uf : ufDelDia;
    const valorUF = uf?.valor ?? null;
    const esVenta = (d?.tipoOperacion ?? modelo.tipoOperacion) === 'VENTA';
    // Los beneficios salen de lo congelado; las cotizaciones emitidas antes de que existieran solo tenían el bono del modelo.
    const conBeneficios: Pick<DatosCotizacion, 'bono' | 'descuentoPct' | 'pieCuotas' | 'prestamoPiePct'> = !d ? modelo : 'descuentoPct' in d ? d : { bono: modelo.bono };
    const beneficios = {
        bono: conBeneficios.bono ?? null,
        descuentoPct: conBeneficios.descuentoPct ?? null,
        pieCuotas: conBeneficios.pieCuotas ?? null,
        prestamoPiePct: conBeneficios.prestamoPiePct ?? null,
    };
    const precio = precioConDescuento({ precio: precioLista, descuentoPct: beneficios.descuentoPct });
    const otrosBeneficios = textosBeneficios({ ...beneficios, descuentoPct: null });
    const credito = calcularCredito({ precio, piePorcentaje: pie, tasaAnual: tasa, plazoAnios: plazo });
    const monto = (v: number) => formatearPrecio(v, moneda);
    const otra = (v: number) => equivalencia(v, moneda, valorUF);
    const hoy = emitida ? new Date(emitida.creadoEn) : new Date();
    const vence = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() + validez);
    const congelada = !!idCotizacion;

    return (
        <main className="max-w-3xl mx-auto px-4 py-10 flex flex-col gap-6">
            <style>{ESTILO_IMPRESION}</style>

            <section className={`no-imprimir flex flex-col gap-4 p-5 ${SUPERFICIE}`} aria-label="Ajustes de la cotización">
                <div className="flex flex-wrap justify-between items-baseline gap-2">
                    <Link href={`/secretario/solicitudes/${idSolicitud}`} className="text-sm text-gray-500 hover:underline">
                        ← Ficha de {solicitud.nombre} {solicitud.apellido}
                    </Link>
                    <p className="text-xs text-gray-500">Este panel no aparece en el PDF.</p>
                </div>
                {congelada && emitida && (
                    <p className="text-sm bg-gray-50 border rounded-lg px-3 py-2">
                        Cotización <strong>{folioCotizacion(emitida.folio)}</strong> emitida el {fecha(hoy)}: se reimprime con los mismos valores,
                        aunque el precio o la UF hayan cambiado.
                    </p>
                )}
                {!congelada && modelo.estado !== 'DISPONIBLE' && (
                    <p role="alert" className="text-sm font-medium text-amber-800 bg-amber-100 rounded-lg px-3 py-2">
                        Atención: este modelo está {ETIQUETA_ESTADO[modelo.estado].toLowerCase()}.
                    </p>
                )}
                {!congelada && (
                    <>
                        {esVenta && (
                            <div className="grid grid-cols-3 gap-2">
                                <Campo etiqueta="Pie (%)" valor={pie} onCambio={cambiar('pie')} min={0} max={100} />
                                <Campo etiqueta="Tasa anual (%)" valor={tasa} onCambio={cambiar('tasa')} min={0} max={20} step={0.1} />
                                <Campo etiqueta="Plazo (años)" valor={plazo} onCambio={cambiar('plazo')} min={1} max={40} />
                            </div>
                        )}
                        <div className="grid grid-cols-3 gap-2">
                            <Campo etiqueta="Validez (días)" valor={validez} onCambio={cambiar('validez')} min={1} max={90} />
                            <label className="col-span-2 flex flex-col gap-1 text-sm">
                                Nota (opcional)
                                <input value={nota} onChange={(e) => cambiar('nota')(e.target.value)} maxLength={300}
                                    placeholder="Ej.: precio sujeto a disponibilidad" className={CAMPO_PANEL} />
                            </label>
                        </div>
                    </>
                )}
                <button type="button" onClick={descargar} disabled={emitiendo} className={`${PANEL_PRIMARIO} ${NORMAL}`}>
                    {emitiendo ? 'Emitiendo…' : emitida ? `Descargar de nuevo (${folioCotizacion(emitida.folio)})` : 'Emitir cotización y descargar PDF'}
                </button>
                <p className="text-sm text-gray-600 -mt-2">
                    {emitida ? 'No crea otro folio. ' : <><strong>Al emitirla se crea un folio</strong> y queda guardada en la ficha, aunque canceles la impresión. </>}
                    En el diálogo de impresión elige &quot;Guardar como PDF&quot;.
                </p>
            </section>

            <article className="hoja flex flex-col gap-5 p-4 sm:p-8 border rounded-xl bg-white text-gray-900" aria-label="Cotización">
                <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start gap-3 sm:gap-4">
                    {/* eslint-disable-next-line @next/next/no-img-element -- se usa img porque la imagen tiene que estar cargada al imprimir */}
                    <img src="/logo-inmocap.png" alt="Inmocap" className="h-10 w-auto" />
                    <div className="sm:text-right text-sm">
                        <p className="text-lg font-bold">Cotización{emitida && ` ${folioCotizacion(emitida.folio)}`}</p>
                        <p>Emitida el {fecha(hoy)}</p>
                        <p>Válida hasta el {fecha(vence)}</p>
                    </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                    <div>
                        <p className="font-semibold">Cliente</p>
                        <p>{solicitud.nombre} {solicitud.apellido} · {solicitud.correo} · {solicitud.celular}</p>
                    </div>
                    {/* Datos de quien envía el PDF, para que el cliente sepa a quién responder. */}
                    {(perfil || proyecto.salaDireccion) && (
                        <div>
                            <p className="font-semibold">Te atiende</p>
                            {perfil && <p>{perfil.nombre} · {perfil.correo}</p>}
                            {proyecto.salaDireccion && (
                                <p>
                                    Sala de ventas: {proyecto.salaDireccion}
                                    {proyecto.salaHorario && ` · ${proyecto.salaHorario}`}
                                    {proyecto.salaTelefono && ` · ${proyecto.salaTelefono}`}
                                </p>
                            )}
                        </div>
                    )}
                </div>

                <div className="flex flex-col sm:flex-row gap-4 border-t pt-4">
                    {/* eslint-disable-next-line @next/next/no-img-element -- se usa img porque la imagen tiene que estar cargada al imprimir */}
                    {modelo.imgPrincipal && <img src={modelo.imgPrincipal} alt={modelo.nombreModelo} className="w-full sm:w-40 h-44 sm:h-28 object-cover rounded-lg" />}
                    <div className="text-sm">
                        <p className="text-xl font-bold">{d?.nombreModelo ?? modelo.nombreModelo}</p>
                        <p>{ETIQUETA_TIPO_VIVIENDA[modelo.tipoVivienda] ?? 'Casa'} · {esVenta ? 'Venta' : 'Arriendo'}</p>
                        <p>{proyecto.nombre}, {proyecto.ciudad.nombre}, {proyecto.ciudad.region.nombre}</p>
                        <EtapaEntrega etapa={proyecto.etapa} fechaEntrega={proyecto.fechaEntrega} />
                        <p className="mt-2 text-gray-700">
                            {plural(modelo.dormitorios, 'dormitorio', 'dormitorios')} · {plural(modelo.banos, 'baño', 'baños')}
                            {modelo.estacionamientos ? ` · ${plural(modelo.estacionamientos, 'estacionamiento', 'estacionamientos')}` : ''}
                            {` · ${formatearNumero(modelo.superficieConstruida)} m² construidos`}
                            {modelo.superficieTerreno != null && ` · ${formatearNumero(modelo.superficieTerreno)} m² de terreno`}
                        </p>
                    </div>
                </div>

                <dl className="text-sm border-t pt-2">
                    {beneficios.descuentoPct ? (
                        <>
                            <Fila etiqueta="Precio de lista" valor={monto(precioLista)} detalle={otra(precioLista)} />
                            <Fila etiqueta={`Descuento (${formatearNumero(beneficios.descuentoPct)} %)`} valor={`− ${monto(precioLista - precio)}`} />
                            <Fila etiqueta="Precio con descuento" valor={monto(precio)} detalle={otra(precio)} />
                        </>
                    ) : (
                        <Fila etiqueta={esVenta ? 'Precio' : 'Arriendo mensual'} valor={monto(precio)} detalle={otra(precio)} />
                    )}
                    {otrosBeneficios.length > 0 && <Fila etiqueta="Beneficios" valor={otrosBeneficios.join(' · ')} />}
                    {modelo.subsidios?.length > 0 && <Fila etiqueta="Apto para subsidio" valor={modelo.subsidios.join(', ')} />}
                    {modelo.gastosComunes != null && <Fila etiqueta="Gastos comunes" valor={`${formatearCLP(modelo.gastosComunes)} al mes`} />}
                    {esVenta && (
                        <>
                            <Fila etiqueta={`Pie (${formatearNumero(pie)} %)`} valor={monto(credito.pie)} detalle={otra(credito.pie)} />
                            <Fila etiqueta="Monto del crédito" valor={monto(credito.montoCredito)} detalle={otra(credito.montoCredito)} />
                            <Fila etiqueta={`Dividendo estimado (${plazo} años, ${formatearNumero(tasa)} % anual)`} valor={`${monto(credito.dividendo)} al mes`} detalle={otra(credito.dividendo)} />
                            <Fila etiqueta="Renta líquida sugerida" valor={monto(credito.rentaSugerida)} detalle={otra(credito.rentaSugerida)} />
                        </>
                    )}
                </dl>

                {nota.trim() && <p className="text-sm border-l-4 border-marca pl-3">{nota.trim()}</p>}

                <p className="text-xs text-gray-500 border-t pt-3">
                    Valores referenciales{uf ? `; UF ${formatearCLP(uf.valor)} al ${fechaUF(uf)}` : ''}.
                    {esVenta && ' El dividendo es una estimación con cuota fija, sin seguros ni gastos operacionales, y está sujeto a la evaluación del banco.'}
                    {' '}Precio y disponibilidad sujetos a confirmación.
                </p>
            </article>
        </main>
    );
}
