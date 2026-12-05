import "server-only";
import { cache } from "react";
import { notFound } from "next/navigation";
import { z } from "zod";
import { requireUser } from "@/core/auth/session";
import { MODULES, PERMISSIONS, ROLES, type ModuleKey, type Permission, type Role } from "@/core/auth/roles";
import { createClient } from "@/core/db/server";
import { isSport, sportTerms, type Sport, type SportTerms } from "@/core/sports";

/**
 * Everything a club page needs about "me in this club". It comes from
 * public.my_club_context, i.e. from the membership verified in the
 * database, never from anything the browser sends.
 */
export type TenantContext = {
  clubId: string;
  slug: string;
  name: string;
  timezone: string;
  /** Null until the admin chooses it (clubs created before R2). */
  sport: Sport | null;
  /** The words of this club's sport: «campo» or «pista», «Equipo» or «Grupo»… */
  terms: SportTerms;
  roles: Role[];
  permissions: ReadonlySet<Permission>;
  modules: ReadonlySet<ModuleKey>;
  branding: {
    displayName: string;
    logoPath: string | null;
    primaryColor: string;
    secondaryColor: string;
    contactEmail: string | null;
    contactPhone: string | null;
    address: string | null;
    website: string | null;
    /** Premium: hide "con MAGMA". Switched on by the platform only. */
    whiteLabel: boolean;
  };
  /** Who pays and how the subscription stands (null before migration 20261210000100). */
  billing: {
    mode: "self" | "institution" | "invoice";
    status: "trialing" | "active" | "past_due" | "canceled";
    trialEndsAt: string | null;
    periodEnd: string | null;
    hasCard: boolean;
    /** The trial (or the last paid month) ended over a week ago without payment: staff cannot change anything. */
    readOnly: boolean;
  } | null;
};

const contextSchema = z.object({
  club_id: z.uuid(),
  slug: z.string(),
  name: z.string(),
  timezone: z.string(),
  // Before migration 20261123000300 the key is missing.
  sport: z.string().nullable().optional(),
  // Unknown roles are ignored (e.g. «assistant» before migration 20261123000200).
  roles: z.array(z.string()).transform((list) => list.filter((r): r is Role => (ROLES as readonly string[]).includes(r))),
  // Unknown keys are ignored (a newer database must not break an older app).
  permissions: z.array(z.string()).transform((list) =>
    list.filter((p): p is Permission => (PERMISSIONS as readonly string[]).includes(p)),
  ),
  modules: z.array(z.string()).transform((list) =>
    list.filter((m): m is ModuleKey => (MODULES as readonly string[]).includes(m)),
  ),
  branding: z.object({
    display_name: z.string(),
    logo_path: z.string().nullable(),
    primary_color: z.string(),
    secondary_color: z.string(),
    contact_email: z.string().nullable(),
    contact_phone: z.string().nullable(),
    address: z.string().nullable(),
    website: z.string().nullable(),
    // Older databases (before migration 1600) do not send it.
    white_label: z.boolean().optional().default(false),
  }),
  billing: z
    .object({
      mode: z.enum(["self", "institution", "invoice"]),
      status: z.enum(["trialing", "active", "past_due", "canceled"]),
      trial_ends_at: z.string().nullable(),
      period_end: z.string().nullable(),
      has_card: z.boolean(),
      read_only: z.boolean(),
    })
    .nullable()
    .optional()
    .catch(null),
});

export function parseTenantContext(raw: unknown): TenantContext | null {
  if (raw === null || raw === undefined) return null;
  const parsed = contextSchema.safeParse(raw);
  if (!parsed.success) return null;
  const c = parsed.data;
  return {
    clubId: c.club_id,
    slug: c.slug,
    name: c.name,
    timezone: c.timezone,
    sport: isSport(c.sport) ? c.sport : null,
    terms: sportTerms(c.sport),
    roles: c.roles,
    permissions: new Set(c.permissions),
    modules: new Set(c.modules),
    branding: {
      displayName: c.branding.display_name,
      logoPath: c.branding.logo_path,
      primaryColor: c.branding.primary_color,
      secondaryColor: c.branding.secondary_color,
      contactEmail: c.branding.contact_email,
      contactPhone: c.branding.contact_phone,
      address: c.branding.address,
      website: c.branding.website,
      whiteLabel: c.branding.white_label,
    },
    billing: c.billing
      ? {
          mode: c.billing.mode,
          status: c.billing.status,
          trialEndsAt: c.billing.trial_ends_at,
          periodEnd: c.billing.period_end,
          hasCard: c.billing.has_card,
          readOnly: c.billing.read_only,
        }
      : null,
  };
}

const SLUG = /^[a-z0-9](?:[a-z0-9-]{1,46}[a-z0-9])$/;

/** Cached per request, so the layout and the page share one query. */
export const getTenantContext = cache(async (slug: string): Promise<TenantContext | null> => {
  if (!SLUG.test(slug)) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("my_club_context", { p_slug: slug });
  if (error) return null;
  return parseTenantContext(data);
});

/** For pages: signed in + active member, or 404 (never reveals whether the club exists). */
export async function requireTenant(slug: string): Promise<TenantContext> {
  await requireUser(`/club/${slug}/mi-zona`);
  const ctx = await getTenantContext(slug);
  if (!ctx) notFound();
  return ctx;
}

export function can(ctx: TenantContext, permission: Permission): boolean {
  return ctx.permissions.has(permission);
}

export function hasModule(ctx: TenantContext, module: ModuleKey): boolean {
  return ctx.modules.has(module);
}

/** For pages that need a permission: 404 when missing, same as a club you are not in. */
export async function requireClubPermission(slug: string, permission: Permission): Promise<TenantContext> {
  const ctx = await requireTenant(slug);
  if (!can(ctx, permission)) notFound();
  return ctx;
}

type Requirement = {
  permission?: Permission;
  module?: ModuleKey;
  /** Allowed while the club is read-only for not paying (the subscription itself). */
  whileUnpaid?: boolean;
};

/** Staff of a club that is read-only for not paying: they can look, not change. Families are not affected. */
export function blockedForUnpaid(ctx: TenantContext): boolean {
  return !!ctx.billing?.readOnly && ctx.roles.some((r) => r === "admin" || r === "coach");
}

/**
 * For Server Actions: re-checks session, membership, permission and
 * module on every call, whatever the interface showed. Returns null
 * instead of throwing, so the form can show a message.
 */
export async function authorizeClubAction(slug: unknown, req: Requirement = {}): Promise<TenantContext | null> {
  if (typeof slug !== "string") return null;
  const ctx = await getTenantContext(slug);
  if (!ctx) return null;
  if (req.permission && !can(ctx, req.permission)) return null;
  if (req.module && !hasModule(ctx, req.module)) return null;
  if (!req.whileUnpaid && blockedForUnpaid(ctx)) return null;
  return ctx;
}
