import type { Metadata } from "next";
import { NotesWorkspace } from "@/components/notes/NotesWorkspace";

export const metadata: Metadata = {
  title: "Mis notas",
};

export default function NotasPage() {
  return <NotesWorkspace />;
}
