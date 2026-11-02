import { Badge } from "@/components/ui/badge";

const LABELS: Record<string, { label: string; variant: "default" | "secondary" | "destructive" | "outline" }> = {
  trial: { label: "Prueba", variant: "outline" },
  active: { label: "Activo", variant: "default" },
  suspended: { label: "Suspendido", variant: "destructive" },
  archived: { label: "Archivado", variant: "secondary" },
};

export function ClubStatusBadge({ status }: { status: string }) {
  const s = LABELS[status] ?? { label: status, variant: "outline" as const };
  return <Badge variant={s.variant}>{s.label}</Badge>;
}
