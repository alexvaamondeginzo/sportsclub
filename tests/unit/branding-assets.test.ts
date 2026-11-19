import { describe, expect, it, vi } from "vitest";

vi.mock("@/core/env", () => ({ publicEnv: () => ({ NEXT_PUBLIC_SUPABASE_URL: "https://abc.supabase.co" }) }));

const { clubAssetUrl, isClubLogoPath } = await import("@/core/branding/assets");
const { slugFromPath } = await import("@/modules/branding/paths");

const CLUB = "6f1c2b3a-1234-4abc-9def-0123456789ab";

describe("club logos", () => {
  it("builds the public URL of a logo", () => {
    expect(clubAssetUrl(`${CLUB}/logo-1762270000000.png`)).toBe(
      `https://abc.supabase.co/storage/v1/object/public/club-assets/${CLUB}/logo-1762270000000.png`,
    );
    expect(clubAssetUrl(null)).toBeNull();
  });

  it("accepts only logos in the club's own folder", () => {
    expect(isClubLogoPath(CLUB, `${CLUB}/logo-1762270000000.png`)).toBe(true);
    expect(isClubLogoPath(CLUB, `00000000-0000-4000-8000-000000000000/logo-1762270000000.png`)).toBe(false);
    expect(isClubLogoPath(CLUB, `${CLUB}/../x/logo-1762270000000.png`)).toBe(false);
    expect(isClubLogoPath(CLUB, `${CLUB}/logo-1762270000000.svg`)).toBe(false);
    expect(isClubLogoPath(CLUB, `${CLUB}/sub/logo-1762270000000.png`)).toBe(false);
  });
});

describe("branded sign-in", () => {
  it("finds the club a link points into", () => {
    expect(slugFromPath("/club/padel-sur/pagos")).toBe("padel-sur");
    expect(slugFromPath("/club/padel-sur/mi-zona")).toBe("padel-sur");
    expect(slugFromPath("/club/padel-sur")).toBe("padel-sur");
    expect(slugFromPath("/club/padel-sur/mi-zona?x=1")).toBe("padel-sur");
    expect(slugFromPath("/clubs")).toBeNull();
    expect(slugFromPath("/platform")).toBeNull();
    expect(slugFromPath(undefined)).toBeNull();
  });
});
