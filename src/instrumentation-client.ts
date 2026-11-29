import { initBotId } from "botid/client/core";

/**
 * Vercel BotID: the browser attaches an invisible proof to these form posts
 * (Server Actions post to the page they live on). The server checks it in
 * guardPublicForm(). Only on Vercel (it sets NEXT_PUBLIC_VERCEL_ENV): anywhere
 * else the challenge cannot load and would hold the protected posts.
 */
if (process.env.NEXT_PUBLIC_VERCEL_ENV) {
  initBotId({
    protect: [
      { path: "/login", method: "POST" },
      { path: "/signup", method: "POST" },
      { path: "/forgot-password", method: "POST" },
      { path: "/inscripcion/*", method: "POST" },
      { path: "/", method: "POST" },
    ],
  });
}
