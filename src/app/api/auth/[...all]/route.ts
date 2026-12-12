// Better Auth's own endpoints: /api/auth/sign-in/email, /api/auth/two-factor/verify-totp, /api/auth/sign-out…
// The library handles password checks, sessions, 2FA and rate limiting here.
//
// The library offers dozens of addresses; our site uses seven. Everything else answers "not found".
// Why it matters: the library's admin addresses (/admin/set-user-password, /admin/impersonate-user…)
// would skip OUR rules: mandatory 2FA and the activity log. Our staff page does the same jobs through
// Server Actions, which call the library directly on the server and are not affected.
import { toNextJsHandler } from "better-auth/next-js";
import { auth } from "@/lib/auth";

const ALLOWED = new Set([
  "GET /get-session",
  "POST /get-session",
  "POST /sign-in/email",
  "POST /sign-out",
  "POST /two-factor/enable",
  "POST /two-factor/verify-totp",
  "POST /two-factor/verify-backup-code",
]);

const handler = toNextJsHandler(auth);

function guard(handle: (request: Request) => Promise<Response>) {
  return async (request: Request) => {
    const path = new URL(request.url).pathname.replace(/^\/api\/auth/, "");
    if (!ALLOWED.has(`${request.method} ${path}`)) return new Response("Not Found", { status: 404 });
    return handle(request);
  };
}

export const GET = guard(handler.GET);
export const POST = guard(handler.POST);
