import { route } from "@/lib/server/http";
import { SettingsSchema, getSettings, saveSettings } from "@/lib/server/users";

export const GET = route({ auth: "required" }, async ({ db, user }) => ({ settings: await getSettings(db, user!.id) }));
export const PUT = route({ auth: "required", body: SettingsSchema }, async ({ db, user, body }) => {
  await saveSettings(db, user!.id, body);
  return { settings: body };
});
