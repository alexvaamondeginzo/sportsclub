export const CLUB_PHOTOS_BUCKET = "club-photos";

/** The thumbnail sits next to the photo: <club>/<album>/<id>-t.webp. */
export const thumbPath = (path: string) => path.replace(/\.webp$/, "-t.webp");

/** A friendly name for where a video link points. */
export function videoSource(url: string): string {
  let host = "";
  try {
    host = new URL(url).hostname.replace(/^www\./, "").toLowerCase();
  } catch {
    return "Vídeo";
  }
  if (host === "youtu.be" || host.endsWith("youtube.com")) return "YouTube";
  if (host.endsWith("vimeo.com")) return "Vimeo";
  if (host === "drive.google.com") return "Google Drive";
  if (host.endsWith("instagram.com")) return "Instagram";
  if (host.endsWith("tiktok.com")) return "TikTok";
  if (host.endsWith("dropbox.com")) return "Dropbox";
  if (host.endsWith("onedrive.live.com") || host === "1drv.ms" || host.endsWith("sharepoint.com")) return "OneDrive";
  return host;
}
