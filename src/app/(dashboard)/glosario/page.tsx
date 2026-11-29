import type { Metadata } from "next";
import { GlossaryView } from "@/components/glossary/GlossaryView";

export const metadata: Metadata = {
  title: "Glosario",
};

export default function GlosarioPage() {
  return <GlossaryView />;
}
