import { Link } from 'react-router-dom';
import { LegalLayout, type LegalSection } from './LegalLayout';
import { LEGAL } from './legalData';

const secciones: LegalSection[] = [
  {
    titulo: 'Quién es responsable de cada dato',
    contenido: (
      <>
        <p>En {LEGAL.producto} hay dos tipos de datos personales, con responsables distintos:</p>
        <ul>
          <li>
            <strong>Datos de tu cuenta</strong> (los de la clínica y de quien la administra): de estos datos
            es responsable {LEGAL.razonSocial}, CUIT {LEGAL.cuit}, con domicilio en {LEGAL.domicilio}.
          </li>
          <li>
            <strong>Datos que tu clínica carga</strong> sobre sus clientes y sus mascotas: la responsable de
            esa base de datos es tu clínica. Nosotros actuamos como prestadores de un servicio de tratamiento
            de datos por cuenta de la clínica (art. 25 de la Ley 25.326).
          </li>
        </ul>
      </>
    ),
  },
  {
    titulo: 'Qué datos tratamos y para qué',
    contenido: (
      <>
        <p><strong>Datos de tu cuenta</strong></p>
        <ul>
          <li>Email y contraseña (guardada cifrada, nunca en texto plano), para identificarte.</li>
          <li>Nombre, teléfono, dirección, color de marca y datos de cobro de la clínica, para personalizar el Servicio.</li>
          <li>Estado de tu suscripción y comprobantes de pago, para administrar tu plan.</li>
        </ul>
        <p><strong>Datos que carga tu clínica</strong></p>
        <ul>
          <li>
            Datos de contacto de sus clientes (nombre, teléfono, email, dirección, DNI/CUIT), datos de las
            mascotas, historias clínicas y archivos adjuntos, turnos, recordatorios, ventas y cobros.
          </li>
          <li>
            Los usamos <strong>sólo para prestarle el Servicio a tu clínica</strong>. No los vendemos, no los
            cedemos, no los usamos para publicidad ni con ningún otro fin.
          </li>
        </ul>
      </>
    ),
  },
  {
    titulo: 'Con quién compartimos datos',
    contenido: (
      <>
        <p>Para funcionar usamos proveedores que tratan datos por nuestra cuenta y bajo deber de confidencialidad:</p>
        <ul>
          <li><strong>Supabase</strong>: base de datos, autenticación y almacenamiento de archivos. Servidores en [REGIÓN DEL PROYECTO].</li>
          <li><strong>Vercel</strong>: alojamiento de la aplicación web.</li>
          <li><strong>MercadoPago</strong>: procesamiento de pagos de la suscripción. Nosotros no vemos ni guardamos datos de tarjetas.</li>
        </ul>
        <p>
          Algunos de estos proveedores pueden alojar datos fuera de Argentina, en países con niveles de
          protección adecuados o bajo cláusulas contractuales que los garantizan. No compartimos datos con
          nadie más, salvo requerimiento de autoridad competente.
        </p>
      </>
    ),
  },
  {
    titulo: 'Cómo los protegemos',
    contenido: (
      <ul>
        <li>Toda la comunicación viaja cifrada (HTTPS).</li>
        <li>
          Los datos de cada clínica están aislados a nivel de base de datos: una clínica no puede acceder a
          los datos de otra.
        </li>
        <li>Los archivos adjuntos se guardan en almacenamiento privado y sólo se muestran con enlaces temporales.</li>
        <li>[Se realizan copias de seguridad diarias de la base de datos.]</li>
      </ul>
    ),
  },
  {
    titulo: 'Cuánto tiempo los conservamos',
    contenido: (
      <>
        <p>
          Mientras tu cuenta esté activa. Si tu plan vence o pedís la baja, conservamos los datos{' '}
          {LEGAL.diasConservacionTrasBaja} días para que puedas volver sin perder información, y luego los
          eliminamos, salvo los que debamos guardar por obligación legal.
        </p>
        <p>
          Cuando tu clínica elimina un registro (por ejemplo, un cliente o una mascota), se eliminan también
          sus archivos adjuntos.
        </p>
      </>
    ),
  },
  {
    titulo: 'Tus derechos',
    contenido: (
      <>
        <p>
          Podés pedir acceso, rectificación, actualización o supresión de tus datos escribiendo a{' '}
          {LEGAL.email}. Si sos cliente de una clínica que usa {LEGAL.producto}, dirigí tu pedido a la clínica,
          que es la responsable de tus datos; nosotros la asistiremos para responderte.
        </p>
        <p className='rounded-md border bg-muted/40 p-4 text-sm'>
          El titular de los datos personales tiene la facultad de ejercer el derecho de acceso a los mismos en
          forma gratuita a intervalos no inferiores a seis meses, salvo que se acredite un interés legítimo al
          efecto conforme lo establecido en el artículo 14, inciso 3 de la Ley N° 25.326. La AGENCIA DE ACCESO
          A LA INFORMACIÓN PÚBLICA, en su carácter de Órgano de Control de la Ley N° 25.326, tiene la
          atribución de atender las denuncias y reclamos que interpongan quienes resulten afectados en sus
          derechos por incumplimiento de las normas vigentes en materia de protección de datos personales.
        </p>
      </>
    ),
  },
  {
    titulo: 'Almacenamiento en tu navegador',
    contenido: (
      <p>
        Guardamos en tu navegador la sesión iniciada para que no tengas que ingresar cada vez, y algunas
        preferencias de uso. No usamos cookies de publicidad ni de seguimiento de terceros.
      </p>
    ),
  },
  {
    titulo: 'Cambios en esta Política',
    contenido: (
      <p>
        Si hacemos cambios relevantes te avisaremos por email o dentro de la aplicación. Ver también los{' '}
        <Link to='/terminos' className='underline'>Términos y Condiciones</Link>.
      </p>
    ),
  },
];

export default function PrivacidadView() {
  return (
    <LegalLayout
      titulo='Política de Privacidad'
      intro={
        <p>
          Tu clínica maneja información sensible de sus clientes y sus mascotas. Esta Política explica qué
          datos tratamos, para qué, con quién los compartimos y cómo podés ejercer tus derechos, conforme a la
          Ley 25.326 de Protección de Datos Personales.
        </p>
      }
      secciones={secciones}
    />
  );
}
