import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { queryOptions, useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import {
  Calendar,
  CheckCircle2,
  Clock,
  Copy,
  Eye,
  EyeOff,
  LogOut,
  Pencil,
  Plus,
  Search,
  SlidersHorizontal,
  Trash2,
} from "lucide-react";

import { deleteCita, listCitas, updateCita } from "@/lib/citas.functions";
import { lockSite } from "@/lib/gate.functions";
import type { Cita, EstadoCita, EstadoPago } from "@/types/cita";
import { CitaFormDialog } from "@/components/cita-form-dialog";

import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

const citasQO = queryOptions({
  queryKey: ["citas"] as const,
  queryFn: () => listCitas(),
});

export const Route = createFileRoute("/_authenticated/")({
  loader: ({ context }) => context.queryClient.ensureQueryData(citasQO),
  component: Dashboard,
});

function Dashboard() {
  const { data: citas } = useSuspenseQuery(citasQO);
  const navigate = useNavigate();
  const qc = useQueryClient();
  const delFn = useServerFn(deleteCita);
  const updateFn = useServerFn(updateCita);
  const lock = useServerFn(lockSite);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Cita | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<Cita | null>(null);
  const [showPw, setShowPw] = useState<Record<string, boolean>>({});

  const [search, setSearch] = useState("");
  const [fEstado, setFEstado] = useState<string>("todos");
  const [fPago, setFPago] = useState<string>("todos");
  const [fResponsable, setFResponsable] = useState<string>("todos");

  const del = useMutation({
    mutationFn: (id: string) => delFn({ data: { id } }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["citas"] });
      toast.success("Cita eliminada");
      setConfirmDelete(null);
    },
    onError: (e: unknown) =>
      toast.error(e instanceof Error ? e.message : "Error al eliminar"),
  });

  const updateMut = useMutation({
    mutationFn: (variables: { id: string; fields: Partial<Cita> }) => {
      const existing = citas.find((c) => c.id === variables.id);
      if (!existing) throw new Error("Cita no encontrada");
      return updateFn({
        data: {
          id: existing.id,
          responsable: existing.responsable,
          nombre: existing.nombre,
          estado: existing.estado,
          dni: existing.dni,
          contrasena: existing.contrasena,
          pago: existing.pago,
          fechas: existing.fechas,
          notas: existing.notas,
          telefono: existing.telefono,
          ...variables.fields,
        },
      });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["citas"] });
      toast.success("Cita actualizada");
    },
    onError: (e: unknown) => {
      toast.error(e instanceof Error ? e.message : "Error al actualizar");
    },
  });

  const responsables = useMemo(() => {
    const list = new Set(["NEILS", "JEREC", "—"]);
    citas.forEach((c) => {
      if (c.responsable) {
        list.add(c.responsable);
      }
    });
    return Array.from(list).sort();
  }, [citas]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return citas.filter((c) => {
      if (fEstado !== "todos" && c.estado !== fEstado) return false;
      if (fPago !== "todos" && c.pago !== fPago) return false;
      if (fResponsable !== "todos" && c.responsable !== fResponsable) return false;
      if (!q) return true;
      return (
        c.nombre.toLowerCase().includes(q) ||
        c.responsable.toLowerCase().includes(q) ||
        c.dni.toLowerCase().includes(q) ||
        c.notas.toLowerCase().includes(q)
      );
    });
  }, [citas, search, fEstado, fPago, fResponsable]);

  const stats = useMemo(() => {
    const total = citas.length;
    const completadas = citas.filter((c) => c.estado === "completada").length;
    const enBusqueda = citas.filter((c) => c.estado === "en_busqueda").length;
    const pendientes = citas.filter((c) => c.pago === "pendiente").length;
    return { total, completadas, enBusqueda, pendientes };
  }, [citas]);

  const pct = (n: number) => (stats.total ? Math.round((n / stats.total) * 100) : 0);

  const clearFilters = () => {
    setSearch("");
    setFEstado("todos");
    setFPago("todos");
    setFResponsable("todos");
  };

  const openNew = () => {
    setEditing(null);
    setDialogOpen(true);
  };
  const openEdit = (c: Cita) => {
    setEditing(c);
    setDialogOpen(true);
  };

  const handleSignOut = async () => {
    await qc.cancelQueries();
    qc.clear();
    await lock();
    navigate({ to: "/auth", replace: true });
  };

  const copyText = async (text: string, label = "Copiado") => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(label);
    } catch {
      toast.error("No se pudo copiar");
    }
  };

  const openWhatsApp = (c: Cita) => {
    const phone = c.telefono.replace(/[^\d]/g, "");
    const msg = encodeURIComponent(`Hola ${c.nombre}, te contactamos por tu trámite.`);
    if (!phone) return toast.error("Sin teléfono registrado");
    window.open(`https://wa.me/${phone}?text=${msg}`, "_blank");
  };

  return (
    <div className="min-h-screen px-4 py-6 md:px-8 md:py-8">
      <div className="mx-auto max-w-[1600px] space-y-6">
        {/* Header */}
        <header className="brush-corner flex flex-wrap items-center justify-between gap-4 rounded-xl p-2">
          <div className="flex items-center gap-4">
            <div className="icon-ring text-neon">
              <CatLogo />
            </div>
            <div>
              <h1 className="title-display text-3xl md:text-4xl">
                <span className="text-foreground">GATITO </span>
                <span className="text-neon">POLARIZADO</span>
              </h1>
              <p className="text-sm text-muted-foreground">Gestión de citas y responsables</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={openNew} className="btn-neon inline-flex items-center gap-2 px-5 py-3">
              <Plus className="h-5 w-5" />
              Nueva cita
            </button>
            <Button
              variant="outline"
              size="icon"
              onClick={handleSignOut}
              className="bg-secondary"
              title="Cerrar sesión"
            >
              <LogOut className="h-4 w-4" />
            </Button>
          </div>
        </header>

        {/* Stats */}
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            title="TOTAL DE CITAS"
            value={stats.total}
            hint="En el sistema"
            color="var(--neon)"
            icon={<Calendar className="h-6 w-6" />}
            active
          />
          <StatCard
            title="COMPLETADAS"
            value={stats.completadas}
            hint={`${pct(stats.completadas)}% del total`}
            color="var(--neon)"
            icon={<CheckCircle2 className="h-6 w-6" />}
          />
          <StatCard
            title="EN BÚSQUEDA"
            value={stats.enBusqueda}
            hint={`${pct(stats.enBusqueda)}% del total`}
            color="var(--cyan)"
            icon={<Search className="h-6 w-6" />}
          />
          <StatCard
            title="PENDIENTES"
            value={stats.pendientes}
            hint={`${pct(stats.pendientes)}% del total`}
            color="var(--amber)"
            icon={<Clock className="h-6 w-6" />}
          />
        </section>

        {/* Filters */}
        <section className="card-neon flex flex-wrap items-center gap-3 p-4">
          <div className="relative min-w-[240px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por nombre, DNI, nota..."
              className="pl-9"
            />
          </div>
          <FilterSelect
            label="Estado"
            value={fEstado}
            onChange={setFEstado}
            options={[
              ["todos", "Todos"],
              ["programada", "Programada"],
              ["completada", "Completada"],
              ["en_busqueda", "En búsqueda"],
              ["cancelada", "Cancelada"],
            ]}
          />
          <FilterSelect
            label="Pago"
            value={fPago}
            onChange={setFPago}
            options={[
              ["todos", "Todos"],
              ["pendiente", "Pendiente"],
              ["pagado", "Pagado"],
            ]}
          />
          <FilterSelect
            label="Responsable"
            value={fResponsable}
            onChange={setFResponsable}
            options={[["todos", "Todos"], ...responsables.map((r) => [r, r] as [string, string])]}
          />
          <Button variant="outline" onClick={clearFilters} className="bg-secondary">
            <SlidersHorizontal className="mr-2 h-4 w-4" />
            Limpiar filtros
          </Button>
        </section>

        {/* Table */}
        <section className="card-neon-active overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1100px] text-sm">
              <thead>
                <tr className="border-b border-border/70 text-xs uppercase tracking-wider text-muted-foreground">
                  <Th>ID</Th>
                  <Th>Responsable</Th>
                  <Th>Nombre</Th>
                  <Th>Estado</Th>
                  <Th>DNI</Th>
                  <Th>Contraseña</Th>
                  <Th>Pago</Th>
                  <Th>Fechas</Th>
                  <Th>Notas</Th>
                  <Th className="text-right">Acciones</Th>
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={10} className="py-16 text-center text-muted-foreground">
                      {citas.length === 0
                        ? "Aún no hay citas. Crea la primera con «Nueva cita»."
                        : "Sin resultados para los filtros aplicados."}
                    </td>
                  </tr>
                )}
                {filtered.map((c, index) => (
                  <tr
                    key={c.id}
                    className="border-b border-border/40 transition-colors hover:bg-accent/40"
                  >
                    <Td className="font-mono text-xs font-semibold text-muted-foreground">
                      {index + 1}
                    </Td>
                    <Td>
                      <ResponsableSelector
                        responsable={c.responsable}
                        onChange={(newResp) =>
                          updateMut.mutate({ id: c.id, fields: { responsable: newResp } })
                        }
                        disabled={updateMut.isPending}
                      />
                    </Td>
                    <Td>{c.nombre}</Td>
                    <Td>
                      <EstadoSelector
                        estado={c.estado}
                        onChange={(newEstado) =>
                          updateMut.mutate({ id: c.id, fields: { estado: newEstado } })
                        }
                        disabled={updateMut.isPending}
                      />
                    </Td>
                    <Td className="font-mono">{c.dni || "—"}</Td>
                    <Td>
                      <div className="flex items-center gap-2">
                        <span className="font-mono">
                          {c.contrasena
                            ? showPw[c.id]
                              ? c.contrasena
                              : "••••••••••"
                            : "—"}
                        </span>
                        {c.contrasena && (
                          <>
                            <IconBtn
                              title={showPw[c.id] ? "Ocultar" : "Mostrar"}
                              onClick={() =>
                                setShowPw((s) => ({ ...s, [c.id]: !s[c.id] }))
                              }
                            >
                              {showPw[c.id] ? (
                                <EyeOff className="h-3.5 w-3.5" />
                              ) : (
                                <Eye className="h-3.5 w-3.5" />
                              )}
                            </IconBtn>
                            <IconBtn
                              title="Copiar"
                              onClick={() => copyText(c.contrasena, "Contraseña copiada")}
                            >
                              <Copy className="h-3.5 w-3.5" />
                            </IconBtn>
                          </>
                        )}
                      </div>
                    </Td>
                    <Td>
                      <PagoSelector
                        pago={c.pago}
                        onChange={(newPago) =>
                          updateMut.mutate({ id: c.id, fields: { pago: newPago } })
                        }
                        disabled={updateMut.isPending}
                      />
                    </Td>
                    <Td>
                      <div className="flex items-center gap-2">
                        <Calendar className="h-3.5 w-3.5 flex-shrink-0 text-muted-foreground" />
                        <span className={`max-w-[150px] truncate font-mono text-xs ${!c.fechas ? "text-muted-foreground/60 italic" : ""}`}>
                          {c.fechas
                            ? c.fechas.split("\n")[0] +
                              (c.fechas.split("\n").length > 1 ? "..." : "")
                            : "Cualquier fecha"}
                        </span>
                        {c.fechas && (
                          <IconBtn
                            title="Copiar todas las fechas"
                            onClick={() => copyText(c.fechas, "Fechas copiadas")}
                          >
                            <Copy className="h-3.5 w-3.5" />
                          </IconBtn>
                        )}
                      </div>
                    </Td>
                    <Td className="max-w-[200px] truncate text-muted-foreground">
                      {c.notas || "—"}
                    </Td>
                    <Td>
                      <div className="flex items-center justify-end gap-1.5">
                        <ActionBtn color="var(--neon)" onClick={() => openEdit(c)} title="Editar">
                          <Pencil className="h-4 w-4" />
                        </ActionBtn>
                        <ActionBtn color="var(--cyan)" onClick={() => openWhatsApp(c)} title="WhatsApp">
                          <WhatsAppIcon />
                        </ActionBtn>
                        <ActionBtn
                          color="var(--cyan)"
                          onClick={() => {
                            if (!c.telefono) {
                              toast.error("Sin teléfono registrado");
                              return;
                            }
                            copyText(c.telefono, "Número de teléfono copiado");
                          }}
                          title="Copiar número de WhatsApp"
                        >
                          <Copy className="h-4 w-4" />
                        </ActionBtn>
                        <ActionBtn
                          color="var(--danger)"
                          onClick={() => setConfirmDelete(c)}
                          title="Eliminar"
                        >
                          <Trash2 className="h-4 w-4" />
                        </ActionBtn>
                      </div>
                    </Td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <CitaFormDialog open={dialogOpen} onOpenChange={setDialogOpen} cita={editing} />

      <AlertDialog
        open={!!confirmDelete}
        onOpenChange={(v) => !v && setConfirmDelete(null)}
      >
        <AlertDialogContent className="card-neon border-neon">
          <AlertDialogHeader>
            <AlertDialogTitle className="title-display">¿Eliminar cita?</AlertDialogTitle>
            <AlertDialogDescription>
              Vas a eliminar la cita de{" "}
              <span className="text-foreground font-semibold">
                {confirmDelete?.nombre}
              </span>
              . Esta acción no se puede deshacer.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="bg-secondary">Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => confirmDelete && del.mutate(confirmDelete.id)}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Eliminar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

/* ------------------------------- helpers ------------------------------- */

function Th({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <th className={`px-4 py-3 text-left font-semibold ${className}`}>{children}</th>;
}
function Td({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <td className={`px-4 py-3 align-middle ${className}`}>{children}</td>;
}

function StatCard({
  title,
  value,
  hint,
  color,
  icon,
  active,
}: {
  title: string;
  value: number;
  hint: string;
  color: string;
  icon: React.ReactNode;
  active?: boolean;
}) {
  return (
    <div
      className={active ? "card-neon-active p-5" : "card-neon p-5"}
      style={active ? { borderColor: color } : undefined}
    >
      <div className="flex items-center gap-4">
        <div className="icon-ring" style={{ color }}>
          {icon}
        </div>
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            {title}
          </p>
          <p className="title-display text-4xl leading-none" style={{ color }}>
            {value}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">{hint}</p>
        </div>
      </div>
    </div>
  );
}

function FilterSelect({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: [string, string][];
}) {
  return (
    <div className="flex min-w-[180px] items-center gap-2 rounded-md border border-border bg-input px-3">
      <span className="text-xs uppercase tracking-wider text-muted-foreground">{label}</span>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger className="border-0 bg-transparent focus:ring-0 focus:ring-offset-0 px-0 shadow-none">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map(([v, l]) => (
            <SelectItem key={v} value={v}>
              {l}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

function EstadoBadge({ estado }: { estado: EstadoCita }) {
  const map: Record<EstadoCita, { label: string; color: string; icon: React.ReactNode }> = {
    programada: {
      label: "Programada",
      color: "var(--info)",
      icon: <Calendar className="h-3 w-3" />,
    },
    completada: {
      label: "Completada",
      color: "var(--neon)",
      icon: <CheckCircle2 className="h-3 w-3" />,
    },
    en_busqueda: {
      label: "En búsqueda",
      color: "var(--cyan)",
      icon: <Search className="h-3 w-3" />,
    },
    cancelada: {
      label: "Cancelada",
      color: "var(--danger)",
      icon: <Trash2 className="h-3 w-3" />,
    },
  };
  const cfg = map[estado];
  return (
    <span className="badge-status" style={{ color: cfg.color }}>
      {cfg.icon}
      {cfg.label}
    </span>
  );
}

function EstadoSelector({
  estado,
  onChange,
  disabled,
}: {
  estado: EstadoCita;
  onChange: (v: EstadoCita) => void;
  disabled?: boolean;
}) {
  const map: Record<EstadoCita, { label: string; color: string; icon: React.ReactNode }> = {
    programada: {
      label: "Programada",
      color: "var(--info)",
      icon: <Calendar className="h-3 w-3" />,
    },
    completada: {
      label: "Completada",
      color: "var(--neon)",
      icon: <CheckCircle2 className="h-3 w-3" />,
    },
    en_busqueda: {
      label: "En búsqueda",
      color: "var(--cyan)",
      icon: <Search className="h-3 w-3" />,
    },
    cancelada: {
      label: "Cancelada",
      color: "var(--danger)",
      icon: <Trash2 className="h-3 w-3" />,
    },
  };
  const cfg = map[estado];

  return (
    <Select value={estado} onValueChange={(v) => onChange(v as EstadoCita)} disabled={disabled}>
      <SelectTrigger
        className="h-auto border-0 bg-transparent shadow-none focus:ring-0 focus:ring-offset-0 p-0 w-auto hover:brightness-125 transition-all text-left [&>span]:flex [&>span]:items-center [&>span]:gap-1.5 gap-2"
        style={{ color: cfg.color }}
      >
        <span className="badge-status inline-flex items-center gap-1.5 cursor-pointer" style={{ color: cfg.color }}>
          {cfg.icon}
          <span>{cfg.label}</span>
        </span>
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="programada">Programada</SelectItem>
        <SelectItem value="completada">Completada</SelectItem>
        <SelectItem value="en_busqueda">En búsqueda</SelectItem>
        <SelectItem value="cancelada">Cancelada</SelectItem>
      </SelectContent>
    </Select>
  );
}

function PagoBadge({ pago }: { pago: EstadoPago }) {
  const cfg =
    pago === "pagado"
      ? { label: "Pagado", color: "var(--neon)", icon: <CheckCircle2 className="h-3 w-3" /> }
      : { label: "Pendiente", color: "var(--amber)", icon: <Clock className="h-3 w-3" /> };
  return (
    <span className="badge-status" style={{ color: cfg.color }}>
      {cfg.icon}
      {cfg.label}
    </span>
  );
}

function PagoSelector({
  pago,
  onChange,
  disabled,
}: {
  pago: EstadoPago;
  onChange: (v: EstadoPago) => void;
  disabled?: boolean;
}) {
  const cfg =
    pago === "pagado"
      ? { label: "Pagado", color: "var(--neon)", icon: <CheckCircle2 className="h-3 w-3" /> }
      : { label: "Pendiente", color: "var(--amber)", icon: <Clock className="h-3 w-3" /> };

  return (
    <Select value={pago} onValueChange={(v) => onChange(v as EstadoPago)} disabled={disabled}>
      <SelectTrigger
        className="h-auto border-0 bg-transparent shadow-none focus:ring-0 focus:ring-offset-0 p-0 w-auto hover:brightness-125 transition-all text-left [&>span]:flex [&>span]:items-center [&>span]:gap-1.5 gap-2"
        style={{ color: cfg.color }}
      >
        <span className="badge-status inline-flex items-center gap-1.5 cursor-pointer" style={{ color: cfg.color }}>
          {cfg.icon}
          <span>{cfg.label}</span>
        </span>
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="pendiente">Pendiente</SelectItem>
        <SelectItem value="pagado">Pagado</SelectItem>
      </SelectContent>
    </Select>
  );
}

function ResponsableSelector({
  responsable,
  onChange,
  disabled,
}: {
  responsable: string;
  onChange: (v: string) => void;
  disabled?: boolean;
}) {
  const displayVal = responsable || "—";

  return (
    <Select value={displayVal} onValueChange={onChange} disabled={disabled}>
      <SelectTrigger
        className="h-auto border-0 bg-transparent shadow-none focus:ring-0 focus:ring-offset-0 p-0 w-auto hover:brightness-125 transition-all text-left font-semibold text-foreground [&>span]:flex [&>span]:items-center [&>span]:gap-3 gap-3 cursor-pointer"
      >
        <Avatar name={displayVal === "—" ? "?" : displayVal} />
        <span>{displayVal}</span>
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="—">—</SelectItem>
        <SelectItem value="NEILS">NEILS</SelectItem>
        <SelectItem value="JEREC">JEREC</SelectItem>
      </SelectContent>
    </Select>
  );
}

function Avatar({ name }: { name: string }) {
  const initial = name.charAt(0).toUpperCase() || "?";
  return (
    <span className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-neon text-xs font-bold text-neon bg-neon/10">
      {initial}
    </span>
  );
}

function IconBtn({
  children,
  onClick,
  title,
}: {
  children: React.ReactNode;
  onClick: () => void;
  title: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      className="rounded p-1 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
    >
      {children}
    </button>
  );
}

function ActionBtn({
  color,
  onClick,
  title,
  children,
}: {
  color: string;
  onClick: () => void;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      className="inline-flex h-8 w-8 items-center justify-center rounded-md border transition-all hover:brightness-125"
      style={{
        color,
        borderColor: color,
        background: `color-mix(in oklab, ${color} 12%, transparent)`,
      }}
    >
      {children}
    </button>
  );
}

function WhatsAppIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor">
      <path d="M20.5 3.5A11 11 0 0 0 3.6 17.7L2 22l4.4-1.5A11 11 0 1 0 20.5 3.5Zm-8.5 17a9 9 0 0 1-4.6-1.3l-.3-.2-2.6.9.9-2.6-.2-.3A9 9 0 1 1 12 20.5Zm5-6.5c-.3-.1-1.6-.8-1.9-.9-.2-.1-.4-.1-.6.1-.2.3-.7.9-.8 1-.2.2-.3.2-.6.1-1.6-.8-2.7-1.5-3.8-3.4-.3-.5.3-.5.8-1.5.1-.2 0-.4 0-.5-.1-.1-.6-1.4-.8-1.9-.2-.5-.4-.4-.6-.4h-.5c-.2 0-.5.1-.7.3-.3.2-1 1-1 2.5 0 1.5 1 2.9 1.2 3.1.1.2 2 3 4.7 4.2 1.7.7 2.4.8 3.2.7.5-.1 1.6-.7 1.8-1.3.2-.7.2-1.2.2-1.3-.1-.1-.3-.2-.6-.3Z" />
    </svg>
  );
}

function CatLogo() {
  return (
    <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M3 5l3 4h12l3-4v10a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5V5z" strokeLinejoin="round" />
      <circle cx="9" cy="13" r="1" fill="currentColor" />
      <circle cx="15" cy="13" r="1" fill="currentColor" />
    </svg>
  );
}
