import { createFileRoute } from "@tanstack/react-router";
import { DesignLabDirection } from "@/components/design-lab/lab";

export const Route = createFileRoute("/design/$direction")({
  component: DirectionPage,
});

function DirectionPage() {
  const { direction } = Route.useParams();
  return <DesignLabDirection slug={direction} />;
}
