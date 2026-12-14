import { createFileRoute } from "@tanstack/react-router";
import { DesignLabHub } from "@/components/design-lab/lab";

export const Route = createFileRoute("/design/")({
  component: DesignLabHub,
});
