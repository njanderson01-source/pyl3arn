import { route } from "@/lib/server/http";
import { publicUser, getSettings } from "@/lib/server/users";

export const GET = route({}, async ({ db, user }) => {
  if (!user) return { user: null };
  return { user: publicUser(user), csrfToken: user.csrfToken, settings: await getSettings(db, user.id) };
});
