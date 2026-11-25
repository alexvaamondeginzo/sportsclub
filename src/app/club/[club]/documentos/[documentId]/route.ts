import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createClient } from "@/core/db/server";
import { DOCUMENTS_BUCKET } from "@/modules/documents/catalog";

/**
 * Opens a private document: the database decides whether this person may
 * see it (RLS on club_documents and on the file), then a link valid for
 * one minute is handed to the browser. Nothing is cached.
 */
export async function GET(_req: NextRequest, ctx: RouteContext<"/club/[club]/documentos/[documentId]">) {
  const { club, documentId } = await ctx.params;
  const notFound = () => new NextResponse("Documento no disponible.", { status: 404, headers: { "Cache-Control": "no-store" } });
  if (!/^[a-z0-9-]{2,60}$/.test(club) || !z.uuid().safeParse(documentId).success) return notFound();

  const supabase = await createClient();
  const { data: clubRow } = await supabase.from("clubs").select("id").eq("slug", club).maybeSingle();
  if (!clubRow) return notFound();
  const { data: doc } = await supabase
    .from("club_documents")
    .select("file_path")
    .eq("id", documentId)
    .eq("club_id", clubRow.id)
    .maybeSingle();
  if (!doc) return notFound();

  const { data } = await supabase.storage.from(DOCUMENTS_BUCKET).createSignedUrl(doc.file_path, 60);
  if (!data?.signedUrl) return notFound();
  return NextResponse.redirect(data.signedUrl, { status: 302, headers: { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } });
}
