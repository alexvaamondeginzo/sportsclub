import "server-only";
import { cache } from "react";
import { notFound } from "next/navigation";
import { requireUser } from "@/core/auth/session";
import { createClient } from "@/core/db/server";
import type { InstitutionKind } from "./catalog";

export type InstitutionContext = {
  id: string;
  slug: string;
  name: string;
  kind: InstitutionKind;
  subsidyKeyword: string | null;
  role: "admin" | "staff";
  userId: string;
  email: string;
};

/** The institution and the user's role in it, or null if they are not part of its team. */
export const getInstitutionContext = cache(async (slug: string): Promise<InstitutionContext | null> => {
  const user = await requireUser(`/institucion/${slug}`);
  const supabase = await createClient();
  const { data: inst } = await supabase
    .from("institutions")
    .select("id, slug, name, kind, subsidy_keyword, status")
    .eq("slug", slug)
    .maybeSingle();
  if (!inst || inst.status !== "active") return null;
  const { data: member } = await supabase
    .from("institution_members")
    .select("role")
    .eq("institution_id", inst.id)
    .eq("user_id", user.id)
    .maybeSingle();
  if (!member) return null;
  return {
    id: inst.id,
    slug: inst.slug,
    name: inst.name,
    kind: inst.kind as InstitutionKind,
    subsidyKeyword: inst.subsidy_keyword,
    role: member.role === "admin" ? "admin" : "staff",
    userId: user.id,
    email: user.email,
  };
});

/** Page guard: 404 to anyone outside the institution's team (does not reveal it exists). */
export async function requireInstitution(slug: string, opts: { admin?: boolean } = {}): Promise<InstitutionContext> {
  const ctx = await getInstitutionContext(slug);
  if (!ctx || (opts.admin && ctx.role !== "admin")) notFound();
  return ctx;
}

export type SchoolContext = { schoolId: string; schoolName: string; institutionId: string; institutionName: string; userId: string; email: string };

/** A school account: the school and its institution, if the user belongs to it. */
export const getSchoolContext = cache(async (schoolId: string): Promise<SchoolContext | null> => {
  const user = await requireUser(`/centro/${schoolId}`);
  if (!/^[0-9a-f-]{36}$/.test(schoolId)) return null;
  const supabase = await createClient();
  const { data: member } = await supabase.from("school_members").select("school_id").eq("school_id", schoolId).eq("user_id", user.id).maybeSingle();
  if (!member) return null;
  const { data: school } = await supabase
    .from("schools")
    .select("id, name, institution_id, institutions(name, status)")
    .eq("id", schoolId)
    .maybeSingle();
  const inst = school?.institutions as { name: string; status: string } | null | undefined;
  if (!school || !inst || inst.status !== "active") return null;
  return { schoolId: school.id, schoolName: school.name, institutionId: school.institution_id, institutionName: inst.name, userId: user.id, email: user.email };
});

export async function requireSchool(schoolId: string): Promise<SchoolContext> {
  const ctx = await getSchoolContext(schoolId);
  if (!ctx) notFound();
  return ctx;
}
