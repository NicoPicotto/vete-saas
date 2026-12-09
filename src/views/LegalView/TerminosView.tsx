import { Link } from 'react-router-dom';
import { LegalLayout, type LegalSection } from './LegalLayout';
import { LEGAL } from './legalData';

const secciones: LegalSection[] = [
  {
    titulo: 'Qué es el Servicio',
    contenido: (
      <p>
        {LEGAL.producto} es un software de gestión para clínicas veterinarias que se usa desde el navegador
        (el “Servicio”). Permite administrar clientes, mascotas, historias clínicas, turnos, recordatorios,
        inventario, ventas y cobros. El Servicio es prestado por {LEGAL.razonSocial}, CUIT {LEGAL.cuit}, con
        domicilio en {LEGAL.domicilio} (“nosotros”).
      </p>
    ),
  },
  {
    titulo: 'Aceptación',
    contenido: (
      <p>
        Al crear una cuenta o usar el Servicio aceptás estos Términos y la{' '}
        <Link to='/privacidad' className='underline'>Política de Privacidad</Link>. Si usás el Servicio en
        nombre de una clínica, declarás que tenés facultades para obligarla. Si no estás de acuerdo, no uses
        el Servicio.
      </p>
    ),
  },
  {
    titulo: 'Tu cuenta',
    contenido: (
      <ul>
        <li>Tenés que ser mayor de edad y brindar datos verdaderos.</li>
        <li>
          Sos responsable de mantener la confidencialidad de tu contraseña y de toda la actividad que ocurra
          en tu cuenta. Avisanos de inmediato si sospechás un uso no autorizado.
        </li>
        <li>Cada cuenta corresponde a una clínica. Sus datos están aislados de los de otras clínicas.</li>
      </ul>
    ),
  },
  {
    titulo: 'Prueba gratuita, planes y pagos',
    contenido: (
      <>
        <ul>
          <li>Al registrarte tenés 14 días de prueba gratuita, sin necesidad de tarjeta.</li>
          <li>
            Luego podés contratar el plan mensual ({LEGAL.precios.mensual}) o anual ({LEGAL.precios.anual}),
            en pesos argentinos, IVA [incluido / no incluido]. Los pagos se procesan a través de MercadoPago;
            nosotros no almacenamos datos de tarjetas.
          </li>
          <li>
            Los planes se pagan por adelantado y <strong>no se renuevan automáticamente</strong>: al acercarse
            el vencimiento te avisamos dentro de la aplicación para que renueves. Si pagás antes de que termine
            tu período (o tu prueba), el nuevo período se suma al final del actual.
          </li>
          <li>
            Podemos modificar los precios avisándote con al menos 30 días de anticipación. Los cambios no
            afectan períodos ya pagados.
          </li>
        </ul>
      </>
    ),
  },
  {
    titulo: 'Arrepentimiento y cancelación',
    contenido: (
      <>
        <p>
          Podés arrepentirte de la contratación dentro de los 10 días corridos desde el pago, sin
          responsabilidad alguna, escribiéndonos a {LEGAL.email}. En ese caso te reintegramos el importe
          abonado por el mismo medio de pago.
        </p>
        <p>
          Como los planes no se renuevan solos, para dejar de usar el Servicio basta con no renovar. También
          podés pedirnos la baja de tu cuenta en cualquier momento.
        </p>
      </>
    ),
  },
  {
    titulo: 'Vencimiento y baja: qué pasa con tus datos',
    contenido: (
      <p>
        Si tu plan o tu prueba vencen, conservamos tus datos durante {LEGAL.diasConservacionTrasBaja} días
        para que puedas renovar sin perder nada. Durante ese plazo podés pedirnos una copia de tu información.
        Pasado ese plazo, o si pedís la baja de la cuenta, eliminamos los datos de la clínica de forma
        definitiva, salvo aquellos que debamos conservar por obligación legal (por ejemplo, comprobantes de
        pago).
      </p>
    ),
  },
  {
    titulo: 'Los datos que cargás son de tu clínica',
    contenido: (
      <>
        <p>
          La información que cargás sobre tus clientes y sus mascotas (datos de contacto, historias clínicas,
          archivos, cobros, etc.) pertenece a tu clínica. Nosotros la tratamos únicamente para prestarte el
          Servicio, como se explica en la{' '}
          <Link to='/privacidad' className='underline'>Política de Privacidad</Link>.
        </p>
        <p>
          Sos responsable de contar con el consentimiento de tus clientes para registrar sus datos y de que la
          información cargada sea correcta y lícita.
        </p>
      </>
    ),
  },
  {
    titulo: 'Uso aceptable',
    contenido: (
      <ul>
        <li>No uses el Servicio para fines ilícitos ni para cargar contenido que infrinja derechos de terceros.</li>
        <li>No intentes acceder a datos de otras clínicas, vulnerar la seguridad ni sobrecargar el sistema.</li>
        <li>No revendas ni sublicencies el Servicio sin nuestra autorización.</li>
      </ul>
    ),
  },
  {
    titulo: 'Alcance del Servicio',
    contenido: (
      <>
        <p>
          {LEGAL.producto} es una herramienta de gestión. No brinda asesoramiento veterinario, médico,
          contable ni legal, y no reemplaza el criterio profesional ni las obligaciones de registro que la
          normativa le imponga a tu clínica.
        </p>
        <p>
          Hacemos lo posible para que el Servicio esté disponible y funcione correctamente, pero puede haber
          interrupciones por mantenimiento, fallas de proveedores o causas ajenas a nosotros. Cuando podamos,
          avisaremos los mantenimientos programados.
        </p>
      </>
    ),
  },
  {
    titulo: 'Responsabilidad',
    contenido: (
      <p>
        En la medida permitida por la ley, no somos responsables por daños indirectos o lucro cesante
        derivados del uso o la imposibilidad de uso del Servicio, y nuestra responsabilidad total frente a vos
        se limita al monto que nos hayas pagado en los 12 meses anteriores al hecho que la origine. Nada de lo
        aquí previsto limita los derechos que te correspondan como consumidor según la Ley 24.240.
      </p>
    ),
  },
  {
    titulo: 'Propiedad intelectual',
    contenido: (
      <p>
        El software, el diseño y la marca {LEGAL.producto} son de nuestra titularidad. Te otorgamos una
        licencia de uso personal, no exclusiva e intransferible mientras tu plan esté vigente.
      </p>
    ),
  },
  {
    titulo: 'Cambios en estos Términos',
    contenido: (
      <p>
        Podemos actualizar estos Términos. Si los cambios son relevantes, te avisaremos por email o dentro de
        la aplicación con al menos 15 días de anticipación. Si seguís usando el Servicio después de esa fecha,
        se entiende que aceptás la nueva versión.
      </p>
    ),
  },
  {
    titulo: 'Ley aplicable y jurisdicción',
    contenido: (
      <p>
        Estos Términos se rigen por las leyes de la República Argentina. Cualquier controversia se someterá a
        los tribunales ordinarios de {LEGAL.jurisdiccion}, sin perjuicio del derecho del consumidor a elegir
        los tribunales de su domicilio.
      </p>
    ),
  },
];

export default function TerminosView() {
  return (
    <LegalLayout
      titulo='Términos y Condiciones'
      intro={
        <p>
          Estos Términos regulan el uso de {LEGAL.producto}. Los escribimos para que se entiendan: si algo no
          queda claro, escribinos a {LEGAL.email}.
        </p>
      }
      secciones={secciones}
    />
  );
}
