import { createFileRoute, Outlet } from "@tanstack/react-router";

export const Route = createFileRoute("/design")({
  component: DesignLayout,
});

function DesignLayout() {
  return <Outlet />;
}
