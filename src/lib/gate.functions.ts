import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export const unlockSite = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z.object({ password: z.string().min(1).max(200) }).parse(input),
  )
  .handler(async ({ data }) => {
    const { unlockWithPassword } = await import("./gate.server");
    return unlockWithPassword(data.password);
  });

export const getSiteGateStatus = createServerFn({ method: "GET" }).handler(async () => {
  const { getGateStatus } = await import("./gate.server");
  return getGateStatus();
});

export const requireSiteUnlocked = createServerFn({ method: "GET" }).handler(async () => {
  const { requireUnlocked } = await import("./gate.server");
  await requireUnlocked();
  return { ok: true as const };
});

export const lockSite = createServerFn({ method: "POST" }).handler(async () => {
  const { lockGate } = await import("./gate.server");
  return lockGate();
});