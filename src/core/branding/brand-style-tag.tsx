import { brandStyle, type BrandColors } from "./theme";

/**
 * Applies a club's brand to the whole document (:root), so portalled UI
 * such as the mobile menu, dialogs and toasts picks it up too.
 * Safe to inline: brandStyle() only lets through #rrggbb colours, so no
 * other CSS can be injected from the database.
 */
export function BrandStyleTag({ brand }: { brand: Partial<BrandColors> }) {
  const vars = Object.entries(brandStyle(brand) as Record<string, string>)
    .map(([k, v]) => `${k}:${v}`)
    .join(";");
  return <style dangerouslySetInnerHTML={{ __html: `:root{${vars}}` }} />;
}
