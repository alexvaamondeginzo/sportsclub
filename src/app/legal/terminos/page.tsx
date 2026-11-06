import type { Metadata } from "next";
import Link from "next/link";
import { LEGAL_UPDATED, legalOwner } from "@/modules/legal/owner";
import { OwnerMissing } from "../owner-missing";

export const metadata: Metadata = { title: "Términos de uso" };

export default function TermsPage() {
  const o = legalOwner();
  return (
    <article>
      <h1>Términos de uso</h1>
      <p>Última actualización: {LEGAL_UPDATED}.</p>
      <OwnerMissing owner={o} />

      <h2>1. Qué es SportsClub</h2>
      <p>
        SportsClub es una aplicación web para gestionar clubes deportivos: jugadores y familias, entrenamientos y asistencia, cuotas y recibos,
        avisos y, según el plan, reservas de pistas y torneos. La presta {o.name} (NIF {o.taxId}), en adelante «nosotros».
      </p>

      <h2>2. Quién la usa</h2>
      <ul>
        <li>
          <strong>Los clubes</strong> contratan el servicio por suscripción. Las condiciones de cada club (plan, precio, duración) son las de su
          contrato o su factura; estos términos las completan.
        </li>
        <li>
          <strong>Las personas</strong> (administración, entrenadores, familias, jugadores) entran por invitación de un club. Usar la cuenta
          supone aceptar estos términos y la <Link href="/legal/privacidad">política de privacidad</Link>.
        </li>
      </ul>

      <h2>3. Tu cuenta</h2>
      <ul>
        <li>Tu cuenta es personal. Guarda bien tu contraseña y avísanos si crees que alguien la usa.</li>
        <li>Los datos de tu cuenta deben ser reales. Puedes descargarlos o borrar la cuenta cuando quieras desde Mi cuenta.</li>
      </ul>

      <h2>4. Lo que se compromete el club</h2>
      <ul>
        <li>Tener base legal para los datos que introduce y, para los menores, la autorización de su familia.</li>
        <li>No guardar datos de salud ni otros de categorías especiales, ni contenido ilegal u ofensivo.</li>
        <li>Dar a cada persona solo el acceso que necesita y retirarlo cuando deja el club.</li>
        <li>Pagar la suscripción en los plazos acordados.</li>
      </ul>

      <h2>5. Uso aceptable</h2>
      <p>
        No se permite intentar acceder a datos de otros clubes o personas, saltarse los límites o la seguridad del servicio, automatizar su uso de
        forma abusiva ni usarlo para enviar comunicaciones no deseadas. Podemos suspender una cuenta que lo haga.
      </p>

      <h2>6. Los datos son del club</h2>
      <p>
        Los datos que introduce un club son suyos. Nosotros los tratamos solo para prestar el servicio, como encargados del tratamiento. El club
        puede exportarlos en cualquier momento (CSV) y, si deja el servicio, se borran en un máximo de 30 días.
      </p>

      <h2>7. Disponibilidad y cambios</h2>
      <p>
        Hacemos lo razonable para que el servicio funcione de forma continua y segura, con copias de seguridad diarias, pero puede haber cortes
        por mantenimiento o por causas ajenas. Podemos mejorar o cambiar funciones; si quitamos algo importante de un plan contratado, lo
        avisaremos con 30 días de antelación.
      </p>

      <h2>8. Precio, impago y baja</h2>
      <ul>
        <li>La suscripción se factura por mes o por año, según lo acordado, con el IVA que corresponda.</li>
        <li>Si una factura queda sin pagar 15 días después de avisar, podemos suspender el acceso del club hasta que se pague.</li>
        <li>El club puede darse de baja cuando quiera, con efecto al final del periodo ya pagado.</li>
      </ul>

      <h2>9. Responsabilidad</h2>
      <p>
        Respondemos de los daños que causemos por no cumplir estos términos, hasta el importe pagado por el club en los últimos 12 meses, salvo dolo
        o culpa grave, o cuando la ley no permita limitarlo. No respondemos de los datos que introduzca el club ni de cómo los use.
      </p>

      <h2>10. Propiedad intelectual</h2>
      <p>La aplicación, su diseño y su código son nuestros. La marca, el logotipo y los contenidos de cada club son del club.</p>

      <h2>11. Ley y tribunales</h2>
      <p>
        Se aplica la ley española. Para cualquier conflicto con un club, los juzgados del domicilio del titular; si eres consumidor, los de tu
        domicilio. Contacto: <a href={`mailto:${o.email}`}>{o.email}</a>.
      </p>
    </article>
  );
}
