import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Cat } from "lucide-react";
import { getSiteGateStatus, unlockSite } from "@/lib/gate.functions";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [{ title: "Acceso — Gatito Polarizado" }],
  }),
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const unlock = useServerFn(unlockSite);
  const getStatus = useServerFn(getSiteGateStatus);
  const [loading, setLoading] = useState(false);
  const [password, setPassword] = useState("");

  useEffect(() => {
    getStatus()
      .then(({ unlocked }) => {
        if (unlocked) navigate({ to: "/" });
      })
      .catch(() => undefined);
  }, [getStatus, navigate]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (password.length < 6) {
      toast.error("La clave debe tener al menos 6 caracteres");
      return;
    }
    setLoading(true);
    try {
      const result = await unlock({ data: { password } });
      setLoading(false);
      if (!result.ok) {
        toast.error("Clave incorrecta");
        return;
      }
      toast.success("Bienvenido");
      navigate({ to: "/" });
    } catch {
      setLoading(false);
      toast.error("No se pudo validar la clave");
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-8 flex flex-col items-center gap-3 text-center">
          <div className="icon-ring text-neon">
            <Cat className="h-6 w-6" />
          </div>
          <h1 className="title-display text-3xl">
            <span className="text-foreground">GATITO </span>
            <span className="text-neon">POLARIZADO</span>
          </h1>
          <p className="text-sm text-muted-foreground">Ingresa tu clave de acceso</p>
        </div>

        <div className="card-neon-active p-6 brush-corner">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="password">Clave</Label>
              <Input
                id="password"
                type="password"
                autoFocus
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                required
                minLength={6}
              />
            </div>
            <button type="submit" disabled={loading} className="btn-neon w-full py-2.5">
              {loading ? "Entrando..." : "Entrar"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
