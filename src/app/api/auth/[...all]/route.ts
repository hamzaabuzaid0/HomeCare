// Better Auth's own endpoints: /api/auth/sign-in/email, /api/auth/two-factor/verify-totp, /api/auth/sign-out…
// The library handles password checks, sessions, 2FA and rate limiting here.
import { toNextJsHandler } from "better-auth/next-js";
import { auth } from "@/lib/auth";

export const { GET, POST } = toNextJsHandler(auth);
