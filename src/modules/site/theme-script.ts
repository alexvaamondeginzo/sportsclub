/**
 * The appearance choice before the first paint. Kept out of the client
 * module so the root layout (a server component) gets the plain string.
 */
export const THEME_KEY = "magma-theme";
export const LIGHT_QUERY = "(prefers-color-scheme: light)";

/** «light», or «system» on a device in light mode, marks <html data-theme="light">; the club app's CSS does the rest. */
export const THEME_SCRIPT = `(function(){try{var t=localStorage.getItem("${THEME_KEY}");if(t==="system")t=matchMedia("${LIGHT_QUERY}").matches?"light":"dark";if(t==="light")document.documentElement.setAttribute("data-theme","light")}catch(e){}})()`;
