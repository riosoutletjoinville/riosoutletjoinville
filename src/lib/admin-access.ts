import "server-only";

import { getAdminClient } from "@/lib/supabase-admin";
import { createSupabaseServerClient } from "@/lib/supabase-server";

export async function getStaffActor(allowedRoles: string[] = ["admin"]) {
  const authClient = await createSupabaseServerClient();
  const { data: { user }, error: authError } = await authClient.auth.getUser();

  if (authError || !user) {
    return { user: null, status: 401 as const };
  }

  const { data: profile, error } = await getAdminClient()
    .from("usuarios")
    .select("tipo, ativo")
    .eq("id", user.id)
    .maybeSingle();

  if (error) throw error;

  if (!profile?.ativo || !allowedRoles.includes(profile.tipo)) {
    return { user: null, status: 403 as const };
  }

  return { user, role: profile.tipo, status: 200 as const };
}

export async function getAdminActor() {
  return getStaffActor(["admin"]);
}
