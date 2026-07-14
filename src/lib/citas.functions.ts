import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const estadoSchema = z.enum(["programada", "completada", "en_busqueda", "cancelada"]);
const pagoSchema = z.enum(["pendiente", "pagado"]);

const citaBase = {
  responsable: z.string().trim().min(1, "Responsable requerido").max(80),
  nombre: z.string().trim().min(1, "Nombre requerido").max(120),
  estado: estadoSchema,
  dni: z.string().trim().max(40).default(""),
  contrasena: z.string().max(200).default(""),
  pago: pagoSchema,
  fechas: z.string().max(20000).default(""),
  notas: z.string().trim().max(1000).default(""),
  telefono: z.string().trim().max(40).default(""),
};

const createSchema = z.object(citaBase);
const updateSchema = z.object({ id: z.string().uuid(), ...citaBase });
const idSchema = z.object({ id: z.string().uuid() });

export const listCitas = createServerFn({ method: "GET" })
  .handler(async ({ context }) => {
    const { requireUnlocked } = await import("./gate.server");
    await requireUnlocked();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin
      .from("citas")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    return data ?? [];
  });

export const createCita = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => createSchema.parse(input))
  .handler(async ({ data }) => {
    const { getSharedOwnerUserId, requireUnlocked } = await import("./gate.server");
    await requireUnlocked();
    const userId = await getSharedOwnerUserId();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row, error } = await supabaseAdmin
      .from("citas")
      .insert({ ...data, user_id: userId })
      .select()
      .single();
    if (error) throw new Error(error.message);
    return row;
  });

export const updateCita = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => updateSchema.parse(input))
  .handler(async ({ data }) => {
    const { requireUnlocked } = await import("./gate.server");
    await requireUnlocked();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { id, ...rest } = data;
    const { data: row, error } = await supabaseAdmin
      .from("citas")
      .update(rest)
      .eq("id", id)
      .select()
      .single();
    if (error) throw new Error(error.message);
    return row;
  });

export const deleteCita = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => idSchema.parse(input))
  .handler(async ({ data }) => {
    const { requireUnlocked } = await import("./gate.server");
    await requireUnlocked();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("citas").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
