import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { getSiteGateStatus } from "@/lib/gate.functions";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    const { unlocked } = await getSiteGateStatus();
    if (!unlocked) {
      throw redirect({ to: "/auth" });
    }
  },
  component: () => <Outlet />,
});
