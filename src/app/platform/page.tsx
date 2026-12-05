import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { MagmaLogo } from "@/components/brand/magma-logo";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { createClient } from "@/core/db/server";
import { CreateClubForm } from "@/modules/platform/components/create-club-form";
import { PricingForm } from "@/modules/billing/components/platform-billing-forms";
import { BILLING_MODE_LABELS } from "@/modules/billing/schemas";
import { INSTITUTION_KIND_LABELS, type InstitutionKind } from "@/modules/institutions/catalog";
import { CreateInstitutionForm } from "@/modules/institutions/components/forms";
import { ClubStatusBadge } from "@/modules/platform/components/status";
import { whatsappLink } from "@/modules/vip/lead";
import { VipStatus } from "@/modules/vip/components/vip-status";

export const metadata: Metadata = { title: "Plataforma" };

export default function PlatformPage() {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-24">
      {/* The brand animation greets you on the console. */}
      <div
        className="-mt-6 flex items-center justify-center overflow-hidden rounded-[2rem] px-6 py-14 ring-1 ring-border md:py-20"
        style={{ background: "radial-gradient(70% 90% at 50% 40%, #1a1a1c 0%, #0b0b0c 80%)" }}
      >
        <MagmaLogo tone="dark" tagline animate title="MAGMA, gestión de clubes deportivos" className="w-[min(100%,26rem)]" />
      </div>
      <section aria-labelledby="clubs">
        <h1 id="clubs" className="text-[clamp(3.25rem,8vw,7rem)]">
          Clubes
        </h1>
        <Suspense fallback={<Skeleton className="mt-6 h-40 w-full" />}>
          <ClubTable />
        </Suspense>
      </section>
      <section aria-labelledby="pricing" className="grid gap-6">
        <h2 id="pricing" className="text-[clamp(2.25rem,5vw,3.75rem)]">
          Precio y alta directa
        </h2>
        <p className="max-w-2xl text-lg text-muted-foreground">
          Para los clubes que se dan de alta solos en /alta: prueba gratis y después suscripción mensual con tarjeta. Los de instituciones y los «a medida»
          no pagan por aquí.
        </p>
        <Suspense fallback={<Skeleton className="h-40 w-full" />}>
          <Pricing />
        </Suspense>
      </section>
      <section aria-labelledby="inst">
        <h2 id="inst" className="text-[clamp(2.25rem,5vw,3.75rem)]">
          Instituciones
        </h2>
        <p className="mt-4 max-w-2xl text-lg text-muted-foreground">
          Cabildos, ayuntamientos y organismos públicos. Ven cifras agregadas de los clubes que se vinculan con ellos, gestionan sus instalaciones y
          los Juegos Escolares. Nunca ven nombres de deportistas.
        </p>
        <Suspense fallback={<Skeleton className="mt-6 h-24 w-full" />}>
          <InstitutionTable />
        </Suspense>
        <div className="mt-12 max-w-2xl">
          <h3 className="text-3xl">Dar de alta una institución</h3>
          <div className="mt-8">
            <CreateInstitutionForm />
          </div>
        </div>
      </section>
      <section aria-labelledby="vip">
        <h2 id="vip" className="text-[clamp(2.25rem,5vw,3.75rem)]">
          Clubes VIP interesados
        </h2>
        <p className="mt-4 text-lg text-muted-foreground">Lo que dejan en la parte «MAGMA for VIP Clubs» de la página de inicio. También llega por correo.</p>
        <Suspense fallback={<Skeleton className="mt-6 h-40 w-full" />}>
          <VipLeads />
        </Suspense>
      </section>
      <section aria-labelledby="new" className="max-w-2xl">
        <h2 id="new" className="text-[clamp(2.25rem,5vw,3.75rem)]">
          Dar de alta un club
        </h2>
        <p className="mt-4 text-lg text-muted-foreground">
          Se crea con todas las funciones de MAGMA y se genera la invitación para su primer administrador.
        </p>
        <div className="mt-10">
          <CreateClubForm />
        </div>
      </section>
    </div>
  );
}

async function ClubTable() {
  const supabase = await createClient();
  const [{ data, error }, { data: billing }] = await Promise.all([supabase.rpc("platform_clubs"), supabase.rpc("platform_billing")]);
  const bill = new Map((billing ?? []).map((b) => [b.club_id, b]));
  if (error) return <p className="mt-6 text-destructive">No se han podido cargar los clubes.</p>;
  if (!data?.length) return <p className="mt-6 text-muted-foreground">Todavía no hay ningún club.</p>;
  return (
    <div className="mt-8">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Club</TableHead>
            <TableHead>Estado</TableHead>
            <TableHead>Pago</TableHead>
            <TableHead className="text-right">Miembros</TableHead>
            <TableHead className="text-right">Jugadores</TableHead>
            <TableHead>Administración</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {data.map((c) => (
            <TableRow key={c.club_id} className="relative cursor-pointer">
              <TableCell>
                <Link
                  href={`/platform/clubs/${c.club_id}`}
                  className="display text-2xl text-white outline-none after:absolute after:inset-0 focus-visible:underline"
                >
                  {c.name}
                </Link>
                <span className="mt-0.5 block text-xs text-muted-foreground">/club/{c.slug}</span>
              </TableCell>
              <TableCell>
                <ClubStatusBadge status={c.status} />
              </TableCell>
              <TableCell className="text-sm text-muted-foreground">
                {bill.get(c.club_id) ? BILLING_MODE_LABELS[bill.get(c.club_id)!.mode as keyof typeof BILLING_MODE_LABELS] : "—"}
                {bill.get(c.club_id)?.read_only ? <Badge variant="destructive" className="ml-2">Impago</Badge> : null}
              </TableCell>
              <TableCell className="figure text-right text-lg">{c.active_members}</TableCell>
              <TableCell className="figure text-right text-lg">{c.players}</TableCell>
              <TableCell>
                {c.admins > 0 ? (
                  <span className="text-sm text-muted-foreground">{c.admins === 1 ? "1 administrador" : `${c.admins} administradores`}</span>
                ) : c.pending_admin_invites > 0 ? (
                  <Badge variant="outline">Invitación pendiente</Badge>
                ) : (
                  <Badge variant="destructive">Sin administrador</Badge>
                )}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

async function Pricing() {
  const supabase = await createClient();
  const { data: plan } = await supabase.from("plans").select("monthly_price_cents, trial_days, is_public").eq("key", "base").maybeSingle();
  return <PricingForm priceCents={plan?.monthly_price_cents ?? null} trialDays={plan?.trial_days ?? 30} open={plan?.is_public ?? false} />;
}

async function InstitutionTable() {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("platform_institutions");
  if (error) return <p className="mt-6 text-destructive">No se han podido cargar las instituciones.</p>;
  if (!data?.length) return <p className="mt-6 text-muted-foreground">Todavía no hay ninguna.</p>;
  return (
    <div className="mt-8">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Institución</TableHead>
            <TableHead>Tipo</TableHead>
            <TableHead className="text-right">Clubes vinculados</TableHead>
            <TableHead>Administración</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {data.map((i) => (
            <TableRow key={i.id}>
              <TableCell>
                <span className="display text-2xl">{i.name}</span>
                <span className="mt-0.5 block text-xs text-muted-foreground">/institucion/{i.slug}</span>
              </TableCell>
              <TableCell>{INSTITUTION_KIND_LABELS[i.kind as InstitutionKind] ?? i.kind}</TableCell>
              <TableCell className="figure text-right text-lg">{i.clubs}</TableCell>
              <TableCell>
                {i.admins > 0 ? (
                  <span className="text-sm text-muted-foreground">{i.admins === 1 ? "1 administrador" : `${i.admins} administradores`}</span>
                ) : i.pending_invites > 0 ? (
                  <Badge variant="outline">Invitación pendiente</Badge>
                ) : (
                  <Badge variant="destructive">Sin administrador</Badge>
                )}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

async function VipLeads() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("vip_leads")
    .select("id, club_name, sport, city, contact_name, email, phone, status, created_at")
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) return <p className="mt-6 text-destructive">No se han podido cargar las solicitudes.</p>;
  if (!data?.length) return <p className="mt-6 text-muted-foreground">Todavía no hay solicitudes.</p>;
  const day = new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "short", timeZone: "Europe/Madrid" });
  return (
    <div className="mt-6 overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Fecha</TableHead>
            <TableHead>Club</TableHead>
            <TableHead>Contacto</TableHead>
            <TableHead>Escribir</TableHead>
            <TableHead>Estado</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {data.map((l) => (
            <TableRow key={l.id}>
              <TableCell className="whitespace-nowrap">{day.format(new Date(l.created_at))}</TableCell>
              <TableCell>
                <span className="block font-medium">{l.club_name}</span>
                <span className="text-sm text-muted-foreground">
                  {l.sport} · {l.city}
                </span>
              </TableCell>
              <TableCell>
                <span className="block">{l.contact_name}</span>
                <span className="text-sm text-muted-foreground">+{l.phone}</span>
              </TableCell>
              <TableCell className="whitespace-nowrap">
                <a
                  href={whatsappLink({ clubName: l.club_name, sport: l.sport, city: l.city, contactName: l.contact_name, email: l.email, phone: l.phone })}
                  target="_blank"
                  rel="noreferrer"
                  className="underline underline-offset-4"
                >
                  WhatsApp
                </a>
                {" · "}
                <a href={`mailto:${l.email}`} className="underline underline-offset-4">
                  Correo
                </a>
              </TableCell>
              <TableCell>
                <VipStatus id={l.id} status={l.status} label={l.club_name} />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
