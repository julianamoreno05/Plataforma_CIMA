import type { Metadata } from "next";
import { AcercaView } from "@/components/about/AcercaView";

export const metadata: Metadata = {
  title: "Acerca y fuentes",
};

export default function AcercaPage() {
  return <AcercaView />;
}
