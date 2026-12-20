import type { Metadata } from "next";
import { IncidentsClient } from "@/components/IncidentsClient";

export const metadata: Metadata = { title: "Incidents Console" };

/**
 * OWNER: Person C (layout) + Person B (hooks).
 * GuardRO Breach Detection, Scoping & Regulator Draft Console (/incidents).
 */
export default function IncidentsPage() {
  return <IncidentsClient />;
}

