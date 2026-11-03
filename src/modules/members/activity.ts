import { ROLE_LABELS, isRole, type Permission } from "@/core/auth/roles";
import { PERMISSION_LABELS } from "@/modules/permissions/catalog";

export type ActivityRow = {
  id: number;
  occurred_at: string;
  actor_name: string | null;
  actor_email: string | null;
  action: string;
  table_name: string;
  changed_fields: string[] | null;
  subject_name: string | null;
  subject_email: string | null;
  role_key: string | null;
  old_value: string | null;
  new_value: string | null;
  permission_key: string | null;
};

const role = (r: string | null) => (r && isRole(r) ? ROLE_LABELS[r].toLowerCase() : "un rol");

/** One audit entry as a plain sentence, from the actor's point of view. */
export function describeActivity(a: ActivityRow): { actor: string; text: string } {
  const actor = a.actor_name || a.actor_email || "Alguien";
  const subject = a.subject_name || a.subject_email || "una persona";
  const self = a.actor_email && a.actor_email === a.subject_email;

  switch (a.table_name) {
    case "club_members":
      if (a.action === "insert")
        return { actor, text: self ? `se unió al club como ${role(a.role_key)}` : `dio el rol de ${role(a.role_key)} a ${subject}` };
      if (a.action === "delete")
        return { actor, text: self ? `salió del club (${role(a.role_key)})` : `quitó el rol de ${role(a.role_key)} a ${subject}` };
      if (a.changed_fields?.includes("status"))
        return { actor, text: a.new_value === "suspended" ? `suspendió el acceso de ${subject}` : `reactivó el acceso de ${subject}` };
      return { actor, text: `cambió el rol de ${subject}` };
    case "invitations":
      if (a.action === "insert") return { actor, text: `invitó a ${a.subject_email ?? "una persona"} como ${role(a.role_key)}` };
      if (a.changed_fields?.includes("accepted_at")) return { actor, text: `aceptó la invitación como ${role(a.role_key)}` };
      if (a.changed_fields?.includes("revoked_at")) return { actor, text: `anuló la invitación de ${a.subject_email ?? "una persona"}` };
      return { actor, text: "cambió una invitación" };
    case "club_role_permissions": {
      const label = a.permission_key ? (PERMISSION_LABELS[a.permission_key as Permission] ?? a.permission_key) : "un permiso";
      const who = a.role_key && isRole(a.role_key) ? ROLE_LABELS[a.role_key] : "un rol";
      return a.action === "insert"
        ? { actor, text: `permitió a ${who}: «${label.toLowerCase()}»` }
        : { actor, text: `quitó a ${who}: «${label.toLowerCase()}»` };
    }
    case "club_branding":
      return { actor, text: "cambió la marca o los datos de contacto del club" };
    case "club_modules":
      return { actor, text: "cambió los módulos del club" };
    case "clubs":
      return { actor, text: "cambió los datos del club" };
    default:
      return { actor, text: "hizo un cambio" };
  }
}
