/** Anything with Supabase's `.from()`: the user client, the admin client, or a test fake. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type ProfileReader = { from: (table: string) => any };

export type PlanAndSlots = {
  plan: string | null;
  extra_code_slots: number;
};

/**
 * Reads a profile's plan and bought Forever code slots.
 *
 * If the extra_code_slots column does not exist yet (the code was deployed
 * before the migration), fall back to the plan alone with 0 extra slots, so a
 * Pro account is never mistaken for a Free one. Never throws.
 */
export async function fetchPlanAndSlots(
  client: ProfileReader,
  userId: string,
): Promise<PlanAndSlots> {
  const full = await client
    .from("profiles")
    .select("plan, extra_code_slots")
    .eq("id", userId)
    .maybeSingle();
  if (!full.error) {
    return {
      plan: full.data?.plan ?? null,
      extra_code_slots: Number(full.data?.extra_code_slots) || 0,
    };
  }
  const plain = await client
    .from("profiles")
    .select("plan")
    .eq("id", userId)
    .maybeSingle();
  return { plan: plain.data?.plan ?? null, extra_code_slots: 0 };
}
