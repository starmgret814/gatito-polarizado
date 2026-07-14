import { useEffect, useMemo, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import type { DateRange } from "react-day-picker";
import { Calendar as CalendarIcon, Copy } from "lucide-react";
import { cn } from "@/lib/utils";
import { createCita, updateCita } from "@/lib/citas.functions";
import type { Cita, EstadoCita, EstadoPago } from "@/types/cita";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  cita?: Cita | null;
}

const empty = {
  responsable: "NEILS",
  nombre: "",
  estado: "programada" as EstadoCita,
  pago: "pendiente" as EstadoPago,
  dni: "",
  contrasena: "",
  fechas: "",
  notas: "",
  telefono: "",
};

function formatRange(range: DateRange | undefined): string {
  if (!range?.from) return "";
  const end = range.to ?? range.from;
  const days: string[] = [];
  const cur = new Date(range.from);
  cur.setHours(0, 0, 0, 0);
  const stop = new Date(end);
  stop.setHours(0, 0, 0, 0);
  while (cur <= stop) {
    days.push(`"${format(cur, "dd/MM/yyyy")}",`);
    cur.setDate(cur.getDate() + 1);
  }
  return days.join("\n");
}

export function CitaFormDialog({ open, onOpenChange, cita }: Props) {
  const [form, setForm] = useState(empty);
  const [range, setRange] = useState<DateRange | undefined>();
  const qc = useQueryClient();
  const create = useServerFn(createCita);
  const update = useServerFn(updateCita);

  useEffect(() => {
    if (open) {
      setRange(undefined);
      setForm(
        cita
          ? {
            responsable: cita.responsable,
            nombre: cita.nombre,
            estado: cita.estado,
            pago: cita.pago,
            dni: cita.dni,
            contrasena: cita.contrasena,
            fechas: cita.fechas,
            notas: cita.notas,
            telefono: cita.telefono,
          }
          : empty,
      );
    }
  }, [open, cita]);

  const rangeLabel = useMemo(() => {
    if (!range?.from) return "Seleccionar rango de fechas";
    if (!range.to || range.to.getTime() === range.from.getTime()) {
      return format(range.from, "dd 'de' MMM yyyy", { locale: es });
    }
    return `${format(range.from, "dd MMM", { locale: es })} → ${format(range.to, "dd MMM yyyy", { locale: es })}`;
  }, [range]);

  const applyRange = () => {
    const text = formatRange(range);
    if (!text) {
      toast.error("Selecciona un rango primero");
      return;
    }
    setForm((f) => ({ ...f, fechas: text }));
    toast.success("Fechas generadas");
  };

  const copyFechas = async () => {
    if (!form.fechas.trim()) {
      toast.error("No hay fechas para copiar");
      return;
    }
    try {
      await navigator.clipboard.writeText(form.fechas);
      toast.success("Fechas copiadas");
    } catch {
      toast.error("No se pudo copiar");
    }
  };

  const mutation = useMutation({
    mutationFn: async () => {
      if (cita) return update({ data: { id: cita.id, ...form } });
      return create({ data: form });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["citas"] });
      toast.success(cita ? "Cita actualizada" : "Cita creada");
      onOpenChange(false);
    },
    onError: (e: unknown) => {
      const msg = e instanceof Error ? e.message : "Error al guardar";
      toast.error(msg);
    },
  });

  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) =>
    setForm((f) => ({ ...f, [k]: v }));

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg card-neon border-neon max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="title-display text-xl">
            {cita ? "Editar cita" : "Nueva cita"}
          </DialogTitle>
          <DialogDescription>
            Completa los datos del cliente y el estado del trámite.
          </DialogDescription>
        </DialogHeader>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!form.responsable.trim() || !form.nombre.trim()) {
              toast.error("Responsable y nombre son obligatorios");
              return;
            }
            mutation.mutate();
          }}
          className="space-y-4"
        >
          <div className="grid grid-cols-2 gap-3">
            <Field label="Responsable">
              <Select
                value={form.responsable}
                onValueChange={(v) => set("responsable", v)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Seleccionar responsable" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="—">—</SelectItem>
                  <SelectItem value="NEILS">NEILS</SelectItem>
                  <SelectItem value="JEREC">JEREC</SelectItem>
                </SelectContent>
              </Select>
            </Field>
            <Field label="Nombre cliente">
              <Input
                value={form.nombre}
                onChange={(e) => set("nombre", e.target.value)}
                placeholder="Neils"
              />
            </Field>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Estado">
              <Select value={form.estado} onValueChange={(v) => set("estado", v as EstadoCita)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="programada">Programada</SelectItem>
                  <SelectItem value="completada">Completada</SelectItem>
                  <SelectItem value="en_busqueda">En búsqueda</SelectItem>
                  <SelectItem value="cancelada">Cancelada</SelectItem>
                </SelectContent>
              </Select>
            </Field>
            <Field label="Pago">
              <Select value={form.pago} onValueChange={(v) => set("pago", v as EstadoPago)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="pendiente">Pendiente</SelectItem>
                  <SelectItem value="pagado">Pagado</SelectItem>
                </SelectContent>
              </Select>
            </Field>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Field label="DNI">
              <Input value={form.dni} onChange={(e) => set("dni", e.target.value)} />
            </Field>
            <Field label="Contraseña">
              <Input
                value={form.contrasena}
                onChange={(e) => set("contrasena", e.target.value)}
                placeholder="••••••••"
              />
            </Field>
          </div>

          <Field label="Teléfono (para WhatsApp)">
            <Input
              value={form.telefono}
              onChange={(e) => set("telefono", e.target.value)}
              placeholder="+51 999 999 999"
            />
          </Field>

          <Field label="Fechas">
            <div className="space-y-2">
              <div className="flex flex-wrap gap-2">
                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      type="button"
                      variant="outline"
                      className={cn(
                        "flex-1 min-w-[220px] justify-start bg-secondary text-left font-normal",
                        !range?.from && "text-muted-foreground",
                      )}
                    >
                      <CalendarIcon className="mr-2 h-4 w-4" />
                      {rangeLabel}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar
                      mode="range"
                      selected={range}
                      onSelect={setRange}
                      numberOfMonths={2}
                      locale={es}
                      initialFocus
                      className={cn("p-3 pointer-events-auto")}
                    />
                    <div className="flex justify-end gap-2 border-t border-border p-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => setRange(undefined)}
                      >
                        Limpiar
                      </Button>
                      <button
                        type="button"
                        onClick={applyRange}
                        className="btn-neon px-3 py-1.5 text-sm"
                      >
                        Generar fechas
                      </button>
                    </div>
                  </PopoverContent>
                </Popover>
                <Button
                  type="button"
                  variant="outline"
                  onClick={copyFechas}
                  className="bg-secondary"
                  title="Copiar fechas"
                >
                  <Copy className="mr-2 h-4 w-4" />
                  Copiar
                </Button>
              </div>
              <Textarea
                value={form.fechas}
                onChange={(e) => set("fechas", e.target.value)}
                rows={4}
                placeholder={`"10/07/2026",\n"11/07/2026",`}
                className="font-mono text-sm"
              />
            </div>
          </Field>

          <Field label="Notas">
            <Textarea
              value={form.notas}
              onChange={(e) => set("notas", e.target.value)}
              rows={3}
            />
          </Field>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              className="bg-secondary"
            >
              Cancelar
            </Button>
            <button type="submit" disabled={mutation.isPending} className="btn-neon px-4 py-2">
              {mutation.isPending ? "Guardando..." : cita ? "Actualizar" : "Crear cita"}
            </button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label className="text-xs uppercase tracking-wider text-muted-foreground">{label}</Label>
      {children}
    </div>
  );
}
