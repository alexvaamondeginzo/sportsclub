import { initBotId } from "botid/client/core";

/**
 * Vercel BotID: the browser attaches an invisible proof to these form posts
 * (Server Actions post to the page they live on). The server checks it in
 * guardPublicForm(). Off Vercel it does nothing.
 */
initBotId({
  protect: [
    { path: "/login", method: "POST" },
    { path: "/signup", method: "POST" },
    { path: "/forgot-password", method: "POST" },
    { path: "/inscripcion/*", method: "POST" },
    { path: "/", method: "POST" },
  ],
});
