import { requirePageUser } from "@/lib/server/page";
import { LabView } from "@/components/LabView";

export const metadata = { title: "Code Lab" };
export default async function Lab() {
  await requirePageUser();
  return <LabView />;
}
