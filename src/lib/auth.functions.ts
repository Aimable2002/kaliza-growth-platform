import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { getAdminClient } from "./supabase-admin.server";

const signUpSchema = z.object({
  fullName: z.string().trim().min(1).max(120),
  email: z.string().trim().toLowerCase().email().max(254),
  password: z.string().min(8).max(72),
});

/** Creates an already-confirmed account so the owner can log in right away (owner's choice). */
export const registerAccount = createServerFn({ method: "POST" })
  .inputValidator((d) => signUpSchema.parse(d))
  .handler(async ({ data }) => {
    const admin = getAdminClient();
    const { error } = await admin.auth.admin.createUser({
      email: data.email,
      password: data.password,
      email_confirm: true,
      user_metadata: { full_name: data.fullName },
    });
    if (error) {
      const taken = /already|registered|exists/i.test(error.message);
      if (!taken) console.error("registerAccount failed", error.message);
      return {
        ok: false as const,
        error: taken
          ? "An account with this email already exists."
          : "We couldn't create your account. Please try again.",
      };
    }
    return { ok: true as const };
  });
