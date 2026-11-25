import type { Metadata } from "next";
import Link from "next/link";
import { LEGAL_UPDATED, legalOwner } from "@/modules/legal/owner";
import { OwnerMissing } from "../owner-missing";

export const metadata: Metadata = { title: "Política de privacidad" };

export default function PrivacyPage() {
  const o = legalOwner();
  return (
    <article>
      <h1>Política de privacidad</h1>
      <p>Última actualización: {LEGAL_UPDATED}.</p>
      <OwnerMissing owner={o} />

      <h2>1. Quién trata tus datos</h2>
      <p>En MAGMA hay dos situaciones distintas:</p>
      <ul>
        <li>
          <strong>Tu cuenta</strong> (nombre, correo, contraseña y los clubes a los que perteneces): el responsable es {o.name}, NIF {o.taxId},
          {" "}{o.address}. Contacto: <a href={`mailto:${o.email}`}>{o.email}</a>.
        </li>
        <li>
          <strong>Lo que gestiona cada club</strong> (fichas de jugadores, familias, autorizaciones, asistencia, cuotas y pagos, reservas, torneos y
          avisos): el responsable es <strong>el club</strong>. MAGMA solo trata esos datos por encargo del club y siguiendo sus instrucciones, con
          un contrato de encargado del tratamiento (artículo 28 del RGPD). Para ejercer tus derechos sobre esos datos, dirígete al club; si nos
          escribes a nosotros, se lo trasladamos.
        </li>
      </ul>

      <h2>2. Qué datos tratamos</h2>
      <ul>
        <li>Cuenta: nombre, correo electrónico, contraseña (guardada solo como huella cifrada) y fecha del último acceso.</li>
        <li>Pertenencia a clubes: rol (administración, entrenador, familia…), estado e invitaciones recibidas.</li>
        <li>
          Por cuenta del club: nombre y apellidos, fecha de nacimiento, datos de contacto, categoría y grupos de cada jugador; la relación con su
          familia; autorizaciones (imagen, datos); asistencia a entrenamientos; cuotas, recibos y pagos registrados por el club; reservas de pistas;
          inscripciones y resultados de torneos; avisos enviados y leídos.
        </li>
        <li>
          Solicitudes de «MAGMA for VIP Clubs» (desde la página de inicio): nombre del club, deporte, localidad, nombre de la persona de contacto,
          correo y WhatsApp.
        </li>
        <li>
          Conversaciones con <strong>Volcano</strong>, el asistente de la app: el texto de tus preguntas y de sus respuestas. Para responder, Volcano
          consulta los datos del club con tus mismos permisos, sin ver nada que tú no puedas ver; esos datos no se guardan en la conversación.
        </li>
        <li>
          Registros técnicos: historial de cambios dentro de cada club (quién cambió qué y cuándo), contadores de uso para frenar abusos y registros
          del servidor sin el contenido de lo que haces.
        </li>
      </ul>
      <p>
        MAGMA no cobra pagos en línea ni guarda datos de tarjetas. Los clubes no deben guardar en la app datos de salud ni otros datos de
        categorías especiales.
      </p>

      <h2>3. Para qué y con qué base legal</h2>
      <table>
        <thead>
          <tr>
            <th>Finalidad</th>
            <th>Base legal (RGPD)</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>Prestar el servicio: tu cuenta, los clubes, enviar invitaciones y avisos</td>
            <td>Ejecución del contrato (art. 6.1.b)</td>
          </tr>
          <tr>
            <td>Volcano: responder las preguntas que le haces sobre tu club y el deporte, y guardar la conversación para que puedas retomarla</td>
            <td>Ejecución del contrato (art. 6.1.b)</td>
          </tr>
          <tr>
            <td>Seguridad: proteger las cuentas, frenar abusos, registrar cambios y corregir errores</td>
            <td>Interés legítimo en un servicio seguro (art. 6.1.f)</td>
          </tr>
          <tr>
            <td>Contactar con un club que pide una web a medida (MAGMA for VIP Clubs), por correo o WhatsApp, solo sobre esa solicitud</td>
            <td>Consentimiento, que se puede retirar en cualquier momento (art. 6.1.a)</td>
          </tr>
          <tr>
            <td>Facturación a los clubes y obligaciones contables y fiscales</td>
            <td>Obligación legal (art. 6.1.c)</td>
          </tr>
        </tbody>
      </table>
      <p>
        No usamos tus datos para publicidad, no los vendemos, no hacemos perfiles y no tomamos decisiones automatizadas sobre ti. Volcano solo
        informa: no cambia nada en la app ni decide nada por ti, y puede equivocarse.
      </p>

      <h2>4. Menores</h2>
      <p>
        La mayoría de los jugadores son menores. Sus datos los da de alta el club, que debe contar con la autorización de sus madres, padres o
        tutores, y son ellos quienes los ven y gestionan desde su cuenta de familia. En España, por debajo de 14 años el consentimiento lo dan
        quienes tienen la patria potestad o tutela (art. 7 de la LOPDGDD). Por eso los clubes solo deben invitar con cuenta propia a jugadores de 14
        años o más.
      </p>

      <h2>5. Quién más interviene</h2>
      <p>Usamos estos proveedores, como encargados o subencargados del tratamiento y con contrato:</p>
      <table>
        <thead>
          <tr>
            <th>Proveedor</th>
            <th>Para qué</th>
            <th>Dónde</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>Supabase</td>
            <td>Base de datos, acceso a la cuenta y archivos (logotipos)</td>
            <td>Unión Europea (Irlanda)</td>
          </tr>
          <tr>
            <td>Vercel</td>
            <td>Alojamiento de la aplicación</td>
            <td>Funciones en la UE (Dublín); empresa de EE. UU.</td>
          </tr>
          <tr>
            <td>Resend</td>
            <td>Envío de correos (invitaciones, avisos, contraseñas)</td>
            <td>EE. UU.</td>
          </tr>
          <tr>
            <td>WhatsApp (Meta)</td>
            <td>Solo para escribir a los clubes que piden una web a medida y nos dejan su WhatsApp</td>
            <td>Unión Europea (Irlanda); empresa de EE. UU.</td>
          </tr>
          <tr>
            <td>Vercel AI Gateway, con Google (Gemini); OpenAI o Mistral solo si Gemini no está disponible</td>
            <td>Generar las respuestas de Volcano. Reciben la pregunta, el contexto necesario para responderla y los datos del club que Volcano consulta con tus permisos. Sin usarlos para entrenar modelos.</td>
            <td>EE. UU.</td>
          </tr>
          <tr>
            <td>Parallel (a través de Vercel AI Gateway)</td>
            <td>Búsquedas en internet de Volcano. Solo recibe el texto de la búsqueda, nunca datos del club</td>
            <td>EE. UU.</td>
          </tr>
          <tr>
            <td>Open-Meteo y OpenStreetMap (Nominatim)</td>
            <td>Previsión del tiempo y ubicación de una instalación. Solo reciben el nombre o la dirección del lugar, nunca quién pregunta</td>
            <td>Suiza y Reino Unido (con decisión de adecuación de la UE)</td>
          </tr>
          <tr>
            <td>Sentry</td>
            <td>Avisos de errores técnicos, sin datos personales</td>
            <td>Unión Europea</td>
          </tr>
        </tbody>
      </table>
      <p>
        Cuando un proveedor está fuera del Espacio Económico Europeo, la transferencia se ampara en el Marco de Privacidad de Datos UE-EE. UU. o en
        cláusulas contractuales tipo de la Comisión Europea (art. 45 y 46 del RGPD). No cedemos datos a nadie más, salvo obligación legal.
      </p>

      <h2>6. Cuánto tiempo</h2>
      <ul>
        <li>Tu cuenta: mientras la mantengas. Si la borras, se elimina en el momento.</li>
        <li>
          Los datos de un club: mientras el club use MAGMA. Cuando termina, el club puede descargarlos y se borran en un máximo de 30 días, salvo
          lo que la ley obligue a conservar.
        </li>
        <li>Solicitudes de MAGMA for VIP Clubs: hasta un año desde el último contacto, salvo que el club pase a ser cliente o pida antes que se borren.</li>
        <li>
          Conversaciones con Volcano: 30 días desde la última vez que usas cada una; puedes borrarlas antes desde el propio chat. Nadie del club,
          tampoco la administración, puede leerlas.
        </li>
        <li>Contadores contra abusos: 2 días. Registros del servidor: los días que guarda el proveedor de alojamiento.</li>
        <li>Facturas a los clubes: los plazos que marca la ley (en general, 6 años).</li>
      </ul>

      <h2>7. Tus derechos</h2>
      <p>
        Puedes pedir acceso, rectificación, supresión, oposición, limitación y portabilidad. Desde <Link href="/account">Mi cuenta</Link> puedes
        descargar tus datos y borrar tu cuenta tú mismo. Para todo lo demás, escribe a <a href={`mailto:${o.email}`}>{o.email}</a>; respondemos en
        un mes como máximo. Si no estás de acuerdo con la respuesta, puedes reclamar ante la Agencia Española de Protección de Datos
        (<a href="https://www.aepd.es">aepd.es</a>).
      </p>

      <h2>8. Cookies</h2>
      <p>
        Solo usamos cookies técnicas imprescindibles: las de la sesión, que te mantienen dentro de tu cuenta. No usamos cookies de análisis ni de
        publicidad, así que no hace falta pedir consentimiento (art. 22.2 de la LSSI). Si las bloqueas, no podrás entrar.
      </p>

      <h2>9. Seguridad</h2>
      <p>
        Las conexiones van cifradas. Cada club solo ve sus propios datos, y dentro del club cada persona ve lo que su rol permite. Cada cambio queda
        registrado y hay copias de seguridad diarias.
      </p>

      <h2>10. Cambios</h2>
      <p>Si cambiamos algo importante de esta política, lo avisaremos en la app antes de que se aplique.</p>
    </article>
  );
}
