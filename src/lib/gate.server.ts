import { redirect } from "@tanstack/react-router";
import { useSession } from "@tanstack/react-start/server";
import { createHash, randomUUID, timingSafeEqual } from "node:crypto";

const SHARED_OWNER_EMAIL = "owner@gatitopolarizado.app";

type GateSession = { unlocked?: boolean };

function getSessionConfig() {
  const password = process.env.SESSION_SECRET;
  if (!password) throw new Error("SESSION_SECRET no está configurado");

  return {
    password,
    name: "gatito-polarizado-gate",
    maxAge: 60 * 60 * 24 * 30,
    cookie: {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax" as const,
      path: "/",
    },
  };
}

function passwordMatches(input: string, expected: string): boolean {
  const inputHash = createHash("sha256").update(input, "utf8").digest();
  const expectedHash = createHash("sha256").update(expected, "utf8").digest();
  return timingSafeEqual(inputHash, expectedHash);
}

export async function unlockWithPassword(input: string) {
  const expected = process.env.SITE_PASSWORD;
  if (!expected) throw new Error("SITE_PASSWORD no está configurado");

  if (!passwordMatches(input, expected)) return { ok: false as const };

  const session = await useSession<GateSession>(getSessionConfig());
  await session.update({ unlocked: true });
  return { ok: true as const };
}

export async function getGateStatus() {
  const session = await useSession<GateSession>(getSessionConfig());
  return { unlocked: Boolean(session.data.unlocked) };
}

export async function requireUnlocked() {
  const session = await useSession<GateSession>(getSessionConfig());
  if (!session.data.unlocked) throw redirect({ to: "/auth" });
  return session;
}

export async function lockGate() {
  const session = await useSession<GateSession>(getSessionConfig());
  await session.clear();
  return { ok: true as const };
}

export async function getSharedOwnerUserId() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.auth.admin.listUsers({ page: 1, perPage: 1000 });
  if (error) throw new Error(error.message);

  const existing = data.users.find((user) => user.email === SHARED_OWNER_EMAIL);
  if (existing) return existing.id;

  const { data: created, error: createError } = await supabaseAdmin.auth.admin.createUser({
    email: SHARED_OWNER_EMAIL,
    password: `${randomUUID()}-${randomUUID()}`,
    email_confirm: true,
    user_metadata: { app: "gatito-polarizado" },
  });

  if (createError) {
    if (createError.message.toLowerCase().includes("already")) {
      const retry = await supabaseAdmin.auth.admin.listUsers({ page: 1, perPage: 1000 });
      if (retry.error) throw new Error(retry.error.message);
      const user = retry.data.users.find((item) => item.email === SHARED_OWNER_EMAIL);
      if (user) return user.id;
    }
    throw new Error(createError.message);
  }

  if (!created.user) throw new Error("No se pudo preparar el acceso del panel");
  return created.user.id;
}