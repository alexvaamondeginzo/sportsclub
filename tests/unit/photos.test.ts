import { describe, expect, it } from "vitest";
import { thumbPath, videoSource } from "@/modules/photos/paths";
import { normalizeVideoUrl, videoSchema } from "@/modules/photos/schemas";

describe("team photos", () => {
  it("keeps the thumbnail next to the photo", () => {
    expect(thumbPath("c/a/i.webp")).toBe("c/a/i-t.webp");
  });

  it("accepts only https video links", () => {
    expect(normalizeVideoUrl(" https://youtu.be/abc123 ")).toBe("https://youtu.be/abc123");
    expect(normalizeVideoUrl("http://youtu.be/abc123")).toBeNull();
    expect(normalizeVideoUrl("javascript:alert(1)")).toBeNull();
    expect(normalizeVideoUrl("https://user:pass@example.com/v")).toBeNull();
    expect(normalizeVideoUrl("https://localhost/v")).toBeNull();
    expect(normalizeVideoUrl(`https://example.com/${"a".repeat(600)}`)).toBeNull();
  });

  it("explains a wrong link in the form", () => {
    const r = videoSchema.safeParse({ slug: "x", albumId: "3f1c1b9e-6a8f-4b7e-9a51-2a0f4b8c9d10", url: "ftp://x.es/v" });
    expect(r.success).toBe(false);
  });

  it("names where a video is", () => {
    expect(videoSource("https://www.youtube.com/watch?v=1")).toBe("YouTube");
    expect(videoSource("https://youtu.be/1")).toBe("YouTube");
    expect(videoSource("https://drive.google.com/file/d/1")).toBe("Google Drive");
    expect(videoSource("https://vimeo.com/1")).toBe("Vimeo");
    expect(videoSource("https://videos.miclub.es/1")).toBe("videos.miclub.es");
    expect(videoSource("no es un enlace")).toBe("Vídeo");
  });
});
