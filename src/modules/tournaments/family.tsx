import { Button } from "@/components/ui/button";
import type { TenantContext } from "@/core/tenant/context";
import { enterMyPlayer } from "./actions";

/** "Apuntar a Lucía": one button per own player not entered yet. */
export function addEntryForm(ctx: TenantContext, tournamentId: string, playerId: string, firstName: string) {
  return (
    <form key={playerId} action={enterMyPlayer}>
      <input type="hidden" name="slug" value={ctx.slug} />
      <input type="hidden" name="tournamentId" value={tournamentId} />
      <input type="hidden" name="playerId" value={playerId} />
      <Button type="submit">Apuntar a {firstName}</Button>
    </form>
  );
}
