import Link from "next/link";
import { SectionTitle } from "@/components/layout/page-header";
import { createClient } from "@/core/db/server";
import type { TenantContext } from "@/core/tenant/context";
import { whenLabel } from "../access";

/** Club home: the latest notices this person has not read yet (nothing when up to date). */
export async function UnreadAnnouncements({ ctx }: { ctx: TenantContext }) {
  const supabase = await createClient();
  const { data } = await supabase.rpc("my_announcements", { p_club: ctx.clubId, p_limit: 30 });
  const unread = (data ?? []).filter((a) => !a.read_at && !a.mine);
  if (unread.length === 0) return null;
  const base = `/club/${ctx.slug}/avisos`;
  return (
    <section id="avisos" aria-labelledby="t-avisos" className="grid scroll-mt-28 gap-8">
      <SectionTitle
        id="t-avisos"
        action={
          <Link href={base} className="display text-xl hover:opacity-70">
            Ver todos
          </Link>
        }
      >
        Avisos sin leer <span className="ml-3 text-muted-foreground">{unread.length}</span>
      </SectionTitle>
      <ul className="grid gap-4 md:grid-cols-3">
        {unread.slice(0, 3).map((a) => (
          <li key={a.id}>
            <Link href={`${base}/${a.id}`} className="panel grid h-full content-start gap-3 p-6 hover:bg-muted/60">
              <span className="text-sm text-muted-foreground">
                {a.author_name} · {whenLabel(a.published_at, ctx.timezone)}
              </span>
              <span className="display text-3xl">{a.title}</span>
              <span className="line-clamp-3 text-muted-foreground">{a.body}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
