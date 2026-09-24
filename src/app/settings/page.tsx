import { requirePageUser } from "@/lib/server/page";
import { SettingsView } from "@/components/SettingsView";

export const metadata = { title: "Settings" };
export default async function Settings() {
  await requirePageUser();
  return <SettingsView />;
}
