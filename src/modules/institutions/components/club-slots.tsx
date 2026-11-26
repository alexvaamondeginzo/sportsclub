import { SectionTitle } from "@/components/layout/page-header";
import { createClient } from "@/core/db/server";
import { formatDate } from "@/lib/dates";
import { WEEKDAY_LABELS, hhmm } from "../catalog";

/** The weekly slots public institutions have given this club in their facilities. */
export async function ClubMunicipalSlots({ clubId, timezone, today }: { clubId: string; timezone: string; today: string }) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("facility_slots")
    .select("id, weekday, starts_at, ends_at, valid_from, valid_to, notes, facility_spaces(name, facilities(name, address, municipality)), institutions(name)")
    .eq("assigned_club", clubId)
    .or(`valid_to.is.null,valid_to.gte.${today}`)
    .order("weekday")
    .order("starts_at");
  if (!data?.length) return null;
  const day = (d: string) => formatDate(`${d}T12:00:00Z`, timezone);
  return (
    <section aria-labelledby="t-municipal" className="grid gap-6">
      <SectionTitle id="t-municipal">Horarios en instalaciones municipales</SectionTitle>
      <ul className="max-w-4xl border-t border-border">
        {data.map((s) => {
          const space = s.facility_spaces as { name: string; facilities: { name: string; address: string | null; municipality: string | null } | null } | null;
          const inst = s.institutions as { name: string } | null;
          return (
            <li key={s.id} className="grid gap-1 border-b border-border py-4">
              <p className="text-lg">
                <span className="display text-2xl">{WEEKDAY_LABELS[s.weekday]}</span>{" "}
                <span className="tabular-nums">
                  {hhmm(s.starts_at)}–{hhmm(s.ends_at)}
                </span>{" "}
                · {space?.facilities?.name} · {space?.name}
              </p>
              <p className="text-sm text-muted-foreground">
                {[space?.facilities?.address, space?.facilities?.municipality, inst ? `Asignado por ${inst.name}` : null].filter(Boolean).join(" · ")}
                {s.valid_from > today ? ` · desde el ${day(s.valid_from)}` : ""}
                {s.valid_to ? ` · hasta el ${day(s.valid_to)}` : ""}
                {s.notes ? ` · ${s.notes}` : ""}
              </p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
