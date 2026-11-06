import type { Metadata } from "next";
import { LEGAL_UPDATED, legalOwner } from "@/modules/legal/owner";
import { OwnerMissing } from "../owner-missing";

export const metadata: Metadata = { title: "Aviso legal" };

/** LSSI art. 10: who is behind the service and how to reach them. */
export default function LegalNoticePage() {
  const o = legalOwner();
  return (
    <article>
      <h1>Aviso legal</h1>
      <p>Última actualización: {LEGAL_UPDATED}.</p>
      <OwnerMissing owner={o} />

      <h2>Titular</h2>
      <table>
        <tbody>
          <tr>
            <th scope="row">Nombre o razón social</th>
            <td>{o.name}</td>
          </tr>
          <tr>
            <th scope="row">NIF</th>
            <td>{o.taxId}</td>
          </tr>
          <tr>
            <th scope="row">Domicilio</th>
            <td>{o.address}</td>
          </tr>
          <tr>
            <th scope="row">Correo</th>
            <td>
              <a href={`mailto:${o.email}`}>{o.email}</a>
            </td>
          </tr>
        </tbody>
      </table>

      <h2>Contenidos</h2>
      <p>
        Los contenidos de cada club (nombres, logotipos, avisos, fichas) los publica el propio club, que responde de ellos. Si ves algo que no
        debería estar, escríbenos y lo revisaremos.
      </p>

      <h2>Propiedad intelectual</h2>
      <p>El diseño, el código y la marca SportsClub son del titular. No se pueden copiar ni reutilizar sin permiso.</p>
    </article>
  );
}
