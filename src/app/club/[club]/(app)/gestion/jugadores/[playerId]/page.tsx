import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { cn } from "@/lib/utils";
import { z } from "zod";
import { BackLink, PageHeader, SectionTitle } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { getSessionUser, isPlatformAdmin } from "@/core/auth/session";
import { createClient } from "@/core/db/server";
import { can, requireTenant } from "@/core/tenant/context";
import { formatDate } from "@/lib/dates";
import { ageOn, CONSENT_AGE, CONSENT_KINDS, PLAYER_STATUS_LABELS, RELATIONSHIP_LABELS, type ConsentKind } from "@/modules/players/catalog";
import { ConsentRow, type ConsentState } from "@/modules/players/components/consents";
import { FamilyInviteForm, GuardianRow, PendingFamilyInvitation } from "@/modules/players/components/family";
import { PlayerForm } from "@/modules/players/components/player-form";
import { CareForm } from "@/modules/players/components/care-form";
import { DocumentList, type DocumentRow } from "@/modules/documents/components/document-list";
import { DocumentUpload } from "@/modules/documents/components/document-upload";
import { expiryOf, type DocumentKind } from "@/modules/documents/catalog";
import { PlayerStatusControl } from "@/modules/players/components/player-status";
import { ConfirmPlayer, PlayerNoteForm } from "@/modules/players/components/player-extras";
import { deletePlayerNote } from "@/modules/players/actions";
import { getCatalogs } from "@/modules/players/queries";
import { FamilyUpcoming } from "@/modules/training/components/family-upcoming";
import { PlayerAttendance } from "@/modules/training/components/player-attendance";
import { FamilyPayments } from "@/modules/treasury/components/family-payments";
import { FamilyDirectDebit } from "@/modules/sepa/components/direct-debit";
import { PlayerBalance } from "@/modules/treasury/components/player-balance";
import { PlayerPhotoUploader } from "@/modules/stickers/components/photo-uploader";
import { signPhotos } from "@/modules/stickers/photos";

export const metadata: Metadata = { title: "Jugador" };

export default function PlayerPage(props: PageProps<"/club/[club]/gestion/jugadores/[playerId]">) {
  return (
    <Suspense fallback={<div className="page"><Skeleton className="h-96 w-full" /></div>}>
      <Player params={props.params} searchParams={props.searchParams} />
    </Suspense>
  );
}

async function Player({
  params,
  searchParams,
}: {
  params: PageProps<"/club/[club]/gestion/jugadores/[playerId]">["params"];
  searchParams: PageProps<"/club/[club]/gestion/jugadores/[playerId]">["searchParams"];
}) {
  const { club, playerId } = await params;
  const { created, alta } = await searchParams;
  const ctx = await requireTenant(club);
  if (!ctx.modules.has("players") || !z.uuid().safeParse(playerId).success) notFound();

  const supabase = await createClient();
  // RLS decides: staff in scope, or this player's family.
  const { data: p } = await supabase.from("players").select("*").eq("id", playerId).eq("club_id", ctx.clubId).maybeSingle();
  if (!p) notFound();

  const me = await getSessionUser();
  const [catalogs, { data: family }, { data: consents }, { data: rosters }, { data: care }, { data: docs }] = await Promise.all([
    getCatalogs(ctx.clubId),
    supabase.rpc("player_family", { p_club: ctx.clubId, p_player: p.id }),
    supabase
      .from("consents")
      .select("id, kind, method, document_version, granted_at, granted_by, revoked_at")
      .eq("player_id", p.id)
      .is("revoked_at", null),
    supabase.from("group_players").select("group_id").eq("player_id", p.id),
    supabase.from("player_care").select("*").eq("player_id", p.id).maybeSingle(),
    supabase
      .from("club_documents")
      .select("id, kind, title, issued_on, expires_on, uploaded_by")
      .eq("player_id", p.id)
      .order("created_at", { ascending: false }),
  ]);

  const writer = can(ctx, "players.write");
  const staffView = can(ctx, "players.read.all") || can(ctx, "players.read.assigned");
  const guardians = (family ?? []).filter((f) => f.kind === "guardian");
  const account = (family ?? []).find((f) => f.kind === "account");
  const pending = (family ?? []).filter((f) => f.kind === "invitation");
  const iManage = guardians.some((g) => g.user_id === me?.id && g.can_manage) || p.user_id === me?.id;
  const age = p.birth_date ? ageOn(p.birth_date) : null;
  const category = catalogs.categories.find((c) => c.id === p.category_id);
  const level = catalogs.levels.find((l) => l.id === p.level_id);
  const groupNames = new Map(catalogs.groups.map((g) => [g.id, g.name]));
  const groups = (rosters ?? []).map((r) => ({ id: r.group_id, name: groupNames.get(r.group_id) ?? ctx.terms.group }));

  // Coaches of the player's groups, the current fee (admin) and the coaches' observations (staff).
  const groupIds = groups.map((g) => g.id);
  const treasuryAdmin = ctx.modules.has("treasury") && can(ctx, "treasury.read.all");
  const staffSees = can(ctx, "players.read.all") || can(ctx, "players.read.assigned");
  const today = new Date().toISOString().slice(0, 10);
  const [{ data: groupCoaches }, { data: fees }, { data: notes }] = await Promise.all([
    groupIds.length ? supabase.from("group_coaches").select("group_id, member_id, is_lead").in("group_id", groupIds) : Promise.resolve({ data: [] as { group_id: string; member_id: string; is_lead: boolean }[] }),
    treasuryAdmin
      ? supabase.from("player_fee_plans").select("custom_amount_cents, starts_on, ends_on, fee_plans(name, amount_cents)").eq("player_id", p.id).lte("starts_on", today).or(`ends_on.is.null,ends_on.gte.${today}`)
      : Promise.resolve({ data: null }),
    staffSees
      ? supabase.from("player_notes").select("id, body, created_at, author_id").eq("player_id", p.id).order("created_at", { ascending: false }).limit(50)
      : Promise.resolve({ data: null }),
  ]);
  const memberIds = [...new Set((groupCoaches ?? []).map((c) => c.member_id))];
  const { data: coachMembers } = memberIds.length ? await supabase.from("club_members").select("id, user_id").in("id", memberIds) : { data: [] as { id: string; user_id: string }[] };
  const peopleIds = [...new Set([...(coachMembers ?? []).map((m) => m.user_id), ...(notes ?? []).map((n) => n.author_id).filter((x): x is string => !!x)])];
  const { data: people } = peopleIds.length ? await supabase.from("profiles").select("id, full_name").in("id", peopleIds) : { data: [] as { id: string; full_name: string }[] };
  const personName = new Map((people ?? []).map((x) => [x.id, x.full_name]));
  const memberName = new Map((coachMembers ?? []).map((m) => [m.id, personName.get(m.user_id) ?? ""]));
  const coachesOf = (groupId: string) =>
    (groupCoaches ?? [])
      .filter((c) => c.group_id === groupId)
      .sort((a, b) => Number(b.is_lead) - Number(a.is_lead))
      .map((c) => memberName.get(c.member_id))
      .filter(Boolean)
      .join(", ");

  // Names of whoever recorded a consent, when this viewer may see them.
  const granters = [...new Set((consents ?? []).map((c) => c.granted_by).filter((x): x is string => !!x))];
  const { data: profiles } = granters.length
    ? await supabase.from("profiles").select("id, full_name").in("id", granters)
    : { data: [] as { id: string; full_name: string }[] };
  const nameOf = new Map((profiles ?? []).map((x) => [x.id, x.full_name]));
  const byKind = new Map<ConsentKind, ConsentState>(
    (consents ?? []).map((c) => [
      c.kind,
      {
        id: c.id,
        method: c.method,
        grantedAt: formatDate(c.granted_at, ctx.timezone),
        grantedBy: c.granted_by ? (nameOf.get(c.granted_by) ?? null) : null,
        version: c.document_version,
      },
    ]),
  );
  const name = `${p.first_name} ${p.last_name}`;
  const hasHealthConsent = byKind.has("health");
  const canEditCare = writer || iManage;
  const day = (d: string | null) => (d ? formatDate(`${d}T12:00:00Z`, ctx.timezone) : null);
  const documentRows: DocumentRow[] = (docs ?? []).map((d) => ({
    id: d.id,
    kind: d.kind as DocumentKind,
    title: d.title,
    issued: day(d.issued_on),
    expires: day(d.expires_on),
    expiry: expiryOf(d.expires_on, today),
    canDelete: writer || (iManage && d.uploaded_by === me?.id),
  }));
  const photoUrl = writer && p.photo_path ? ((await signPhotos([p.photo_path])).get(p.photo_path) ?? null) : null;
  const stickersConsent = (consents ?? []).some((c) => c.kind === "stickers" && !c.revoked_at);
  // The sticker photo belongs to Cromos, still in progress: only the platform admins see it.
  const showStickerPhoto = writer && ctx.modules.has("stickers") && (await isPlatformAdmin());
  const back = staffView ? `/club/${ctx.slug}/gestion/jugadores` : `/club/${ctx.slug}/mi-zona`;

  return (
    <div className="page grid grid-cols-[minmax(0,1fr)] gap-20">
      <div className="grid gap-10">
        <BackLink href={back}>{staffView ? "Jugadores" : "Inicio"}</BackLink>
        {created ? (
          <p role="status" className="px-4 py-3 shadow-[inset_2px_0_0_var(--foreground)]">
            Ficha creada. Ahora puedes invitar a su familia y registrar los consentimientos.
          </p>
        ) : null}
        {alta && p.status === "active" ? (
          <p role="status" className="px-4 py-3 shadow-[inset_2px_0_0_var(--foreground)]">
            Alta confirmada: {p.first_name} ya es jugador del club.
          </p>
        ) : null}
        {p.status === "trial" && writer ? <ConfirmPlayer slug={ctx.slug} playerId={p.id} name={p.first_name} /> : null}
        <PageHeader title={name}>
          <div className="flex flex-wrap items-center gap-2">
            {p.status !== "active" ? <Badge variant="destructive">{PLAYER_STATUS_LABELS[p.status]}</Badge> : <Badge>Activo</Badge>}
            {category ? <Badge variant="outline">{category.name}</Badge> : null}
            {level ? <Badge variant="outline">{level.name}</Badge> : null}
          </div>
        </PageHeader>
        <dl className="grid grid-cols-2 gap-y-8 lg:grid-cols-4">
          {[
            { l: "Edad", v: age !== null ? `${age}` : "—" },
            { l: "Nacimiento", v: p.birth_date ? formatDate(`${p.birth_date}T12:00:00Z`, ctx.timezone) : "—", date: true },
            { l: "En el club desde", v: formatDate(`${p.joined_on}T12:00:00Z`, ctx.timezone), date: true },
            { l: ctx.terms.groups, v: groups.length ? String(groups.length) : "—" },
          ].map((s, i) => (
            <div
              key={s.l}
              className={cn(
                "min-w-0",
                i % 2 === 1 ? "border-l border-border pl-6" : "pr-4",
                i === 2 && "lg:border-l lg:border-border lg:pl-6",
              )}
            >
              {/* Dates in a smaller size so «16 dic 2026» stays on one line. */}
              <dd className={cn("figure whitespace-nowrap", s.date ? "text-[clamp(1.75rem,4vw,3rem)] leading-[1.15]" : "text-[clamp(2.5rem,5vw,4rem)]")}>
                {s.v}
              </dd>
              <dt className="mt-2 text-muted-foreground">{s.l}</dt>
            </div>
          ))}
        </dl>
      </div>
      <div className="split gap-20">
        <div>

          {writer ? (
            <section aria-labelledby="t-datos" className="grid gap-10">
              <SectionTitle id="t-datos">Datos</SectionTitle>
              <PlayerForm
                slug={ctx.slug}
                playerId={p.id}
                initial={{
                  firstName: p.first_name,
                  lastName: p.last_name,
                  birthDate: p.birth_date ?? "",
                  contactEmail: p.contact_email ?? "",
                  contactPhone: p.contact_phone ?? "",
                  categoryId: p.category_id ?? "",
                  levelId: p.level_id ?? "",
                  joinedOn: p.joined_on,
                  sex: p.sex ?? "",
                  municipality: p.municipality ?? "",
                  adapted: p.adapted,
                }}
                categories={catalogs.categories}
                levels={catalogs.levels}
                submitLabel="Guardar ficha"
              />
            </section>
          ) : (
            <section aria-labelledby="t-datos" className="grid gap-8">
              <SectionTitle id="t-datos">Datos</SectionTitle>
              <dl className="grid max-w-3xl gap-6 sm:grid-cols-2">
                <div>
                  <dt className="text-sm text-muted-foreground">Correo de contacto</dt>
                  <dd className="mt-1 text-lg">{p.contact_email ?? "—"}</dd>
                </div>
                <div>
                  <dt className="text-sm text-muted-foreground">Teléfono</dt>
                  <dd className="mt-1 text-lg">{p.contact_phone ?? "—"}</dd>
                </div>
              </dl>
              {!staffView ? (
                <p className="max-w-2xl text-muted-foreground">Si algún dato no es correcto, pide al club que lo cambie.</p>
              ) : null}
            </section>
          )}

          <section aria-labelledby="t-care" className="grid gap-8">
            <SectionTitle id="t-care">Emergencia y salud</SectionTitle>
            {canEditCare ? (
              <CareForm
                slug={ctx.slug}
                playerId={p.id}
                hasConsent={hasHealthConsent}
                canConsent={iManage}
                initial={{
                  emergencyName: care?.emergency_name ?? "",
                  emergencyPhone: care?.emergency_phone ?? "",
                  allergies: care?.allergies ?? "",
                  conditions: care?.conditions ?? "",
                  medication: care?.medication ?? "",
                  notes: care?.notes ?? "",
                }}
              />
            ) : (
              <dl className="grid max-w-3xl gap-6 sm:grid-cols-2">
                {[
                  { l: "Contacto de emergencia", v: [care?.emergency_name, care?.emergency_phone].filter(Boolean).join(", ") },
                  { l: "Alergias", v: care?.allergies },
                  { l: "Enfermedades o lesiones", v: care?.conditions },
                  { l: "Medicación", v: care?.medication },
                  { l: "Otras observaciones", v: care?.notes },
                ].map((x) => (
                  <div key={x.l}>
                    <dt className="text-sm text-muted-foreground">{x.l}</dt>
                    <dd className={x.l === "Alergias" && x.v ? "mt-1 text-lg font-semibold" : "mt-1 text-lg"}>{x.v || "—"}</dd>
                  </div>
                ))}
              </dl>
            )}
          </section>

          <section aria-labelledby="t-docs" className="grid gap-8">
            <SectionTitle id="t-docs">Documentos</SectionTitle>
            <DocumentList
              slug={ctx.slug}
              rows={documentRows}
              empty={canEditCare ? "Aún no hay documentos. Sube el reconocimiento médico, la licencia o el seguro." : "Aún no hay documentos."}
            />
            {canEditCare ? <DocumentUpload slug={ctx.slug} clubId={ctx.clubId} owner="player" playerId={p.id} /> : null}
          </section>

          <section aria-labelledby="t-grupos" className="grid gap-8">
            <SectionTitle id="t-grupos">{ctx.terms.groups} y entrenador</SectionTitle>
            {groups.length === 0 ? (
              <p className="text-muted-foreground">
                No está en ningún {ctx.terms.group.toLowerCase()}.{staffView ? ` Añádelo desde la página del ${ctx.terms.group.toLowerCase()}.` : ""}
              </p>
            ) : (
              <ul className="border-t border-border">
                {groups.map((g) => (
                  <li key={g.id} className="border-b border-border py-5">
                    {staffView ? (
                      <Link href={`/club/${ctx.slug}/gestion/grupos/${g.id}`} className="display text-3xl hover:underline">
                        {g.name}
                      </Link>
                    ) : (
                      <span className="display text-3xl">{g.name}</span>
                    )}
                    <p className="mt-1 text-muted-foreground">{coachesOf(g.id) ? `Entrenador: ${coachesOf(g.id)}` : "Sin entrenador asignado"}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {treasuryAdmin ? (
            <section aria-labelledby="t-cuota" className="grid gap-6">
              <SectionTitle
                id="t-cuota"
                action={
                  <Link href={`/club/${ctx.slug}/pagos/players/${p.id}`} className="display text-lg text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
                    Cambiar cuota
                  </Link>
                }
              >
                Tipo de cuota
              </SectionTitle>
              {(fees ?? []).length === 0 ? (
                <p className="text-muted-foreground">Sin cuota asignada.</p>
              ) : (
                <ul className="border-t border-border">
                  {(fees ?? []).map((f, i) => {
                    const plan = Array.isArray(f.fee_plans) ? f.fee_plans[0] : f.fee_plans;
                    const cents = f.custom_amount_cents ?? plan?.amount_cents ?? 0;
                    return (
                      <li key={i} className="flex flex-wrap items-baseline justify-between gap-3 border-b border-border py-4">
                        <span className="display text-2xl">{plan?.name ?? "Cuota"}</span>
                        <span className="tabular-nums">
                          {(cents / 100).toLocaleString("es-ES", { style: "currency", currency: "EUR" })}
                          {f.custom_amount_cents !== null ? " (importe propio)" : ""}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          ) : null}

          {staffSees ? (
            <section aria-labelledby="t-obs" className="grid gap-6">
              <SectionTitle id="t-obs">Observaciones del entrenador</SectionTitle>
              <p className="-mt-2 max-w-2xl text-sm text-muted-foreground">Solo las ve el equipo técnico del club, nunca la familia.</p>
              <PlayerNoteForm slug={ctx.slug} playerId={p.id} />
              {(notes ?? []).length > 0 ? (
                <ul className="max-w-3xl border-t border-border">
                  {(notes ?? []).map((n) => (
                    <li key={n.id} className="grid gap-1 border-b border-border py-4">
                      <p className="whitespace-pre-line">{n.body}</p>
                      <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-muted-foreground">
                        <span>
                          {(n.author_id && personName.get(n.author_id)) || "Alguien del club"}, {formatDate(n.created_at, ctx.timezone)}
                        </span>
                        {n.author_id === me?.id || writer ? (
                          <form action={deletePlayerNote}>
                            <input type="hidden" name="slug" value={ctx.slug} />
                            <input type="hidden" name="playerId" value={p.id} />
                            <input type="hidden" name="noteId" value={n.id} />
                            <button type="submit" className="underline underline-offset-4 hover:text-foreground">
                              Borrar
                            </button>
                          </form>
                        ) : null}
                      </div>
                    </li>
                  ))}
                </ul>
              ) : null}
            </section>
          ) : null}

          {ctx.modules.has("training") && !staffView && groups.length > 0 ? <FamilyUpcoming ctx={ctx} playerId={p.id} /> : null}
          {ctx.modules.has("training") ? <PlayerAttendance ctx={ctx} playerId={p.id} /> : null}
          {ctx.modules.has("treasury") ? (
            can(ctx, "treasury.read.all") ? <PlayerBalance ctx={ctx} playerId={p.id} /> : (
              <>
                <FamilyPayments ctx={ctx} playerId={p.id} />
                <FamilyDirectDebit ctx={ctx} playerId={p.id} />
              </>
            )
          ) : null}

        </div>
        <div>
          <section aria-labelledby="t-familia" className="grid gap-8">
            <SectionTitle id="t-familia">Familia</SectionTitle>
            {guardians.length === 0 && !account ? (
              <p className="text-muted-foreground">Todavía no hay ningún tutor ni cuenta vinculada.</p>
            ) : (
              <ul className="border-t border-border">
                {account ? (
                  <li className="border-b border-border py-6">
                    <p className="display text-3xl">{account.full_name || account.email}</p>
                    <p className="mt-1 text-muted-foreground">Cuenta propia del jugador, {account.email}</p>
                  </li>
                ) : null}
                {guardians.map((g) => (
                  <GuardianRow
                    key={g.user_id}
                    slug={ctx.slug}
                    playerId={p.id}
                    userId={g.user_id!}
                    name={g.full_name ?? ""}
                    email={g.email ?? ""}
                    phone={g.phone}
                    relationship={g.relationship}
                    canManage={!!g.can_manage}
                    receivesComms={!!g.receives_comms}
                    editable={writer}
                  />
                ))}
              </ul>
            )}

            {writer && pending.length > 0 ? (
              <div className="grid gap-3">
                <h3 className="text-2xl">Invitaciones pendientes</h3>
                <ul className="border-t border-border">
                  {pending.map((i) => (
                    <PendingFamilyInvitation
                      key={i.invitation_id}
                      slug={ctx.slug}
                      playerId={p.id}
                      invitationId={i.invitation_id!}
                      email={i.email ?? ""}
                      detail={`${i.role === "player" ? "Cuenta del jugador" : i.relationship ? RELATIONSHIP_LABELS[i.relationship] : "Tutor"}${
                        i.expires_at ? `, caduca el ${formatDate(i.expires_at, ctx.timezone)}` : ""
                      }`}
                    />
                  ))}
                </ul>
              </div>
            ) : null}

            {writer ? (
              <div className="panel grid gap-6 p-6 sm:p-10">
                <h3 className="text-3xl">Invitar a la familia</h3>
                <FamilyInviteForm slug={ctx.slug} playerId={p.id} canInvitePlayer={!p.user_id && (age === null || age >= 18)} />
              </div>
            ) : null}
          </section>

          {showStickerPhoto ? (
            <section aria-labelledby="t-foto" className="grid gap-6">
              <SectionTitle id="t-foto">Foto</SectionTitle>
              <PlayerPhotoUploader slug={ctx.slug} playerId={p.id} photoUrl={photoUrl} consented={stickersConsent} />
            </section>
          ) : null}

          <section aria-labelledby="t-consent" className="grid gap-8">
            <SectionTitle id="t-consent">Consentimientos</SectionTitle>
            <p className="max-w-3xl text-muted-foreground">
              {age !== null && age < CONSENT_AGE
                ? `Tiene ${age} años: los consentimientos los da un tutor que pueda gestionar.`
                : "Los da el propio jugador desde su cuenta o un tutor que pueda gestionar."}{" "}
              {writer ? "Si los firmaron en papel, regístralo aquí y guarda el documento firmado." : ""}
            </p>
            <ul className="border-t border-border">
              {CONSENT_KINDS.map((k) => (
                <ConsentRow
                  key={k}
                  slug={ctx.slug}
                  playerId={p.id}
                  kind={k}
                  current={byKind.get(k) ?? null}
                  canAccept={iManage}
                  canRecordPaper={writer}
                />
              ))}
            </ul>
          </section>

          {writer ? (
            <section aria-labelledby="t-estado" className="grid gap-8">
              <SectionTitle id="t-estado">Estado</SectionTitle>
              <PlayerStatusControl slug={ctx.slug} playerId={p.id} status={p.status} name={name} />
            </section>
          ) : null}
        </div>
      </div>
    </div>
  );
}
