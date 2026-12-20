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
  // The domain itself or one of its subdomains («m.youtube.com»), never a look-alike («fakeyoutube.com»).
  const is = (domain: string) => host === domain || host.endsWith(`.${domain}`);
  if (host === "youtu.be" || is("youtube.com")) return "YouTube";
  if (is("vimeo.com")) return "Vimeo";
  if (host === "drive.google.com") return "Google Drive";
  if (is("instagram.com")) return "Instagram";
  if (is("tiktok.com")) return "TikTok";
  if (is("dropbox.com")) return "Dropbox";
  if (is("onedrive.live.com") || host === "1drv.ms" || is("sharepoint.com")) return "OneDrive";
  return host;
}
