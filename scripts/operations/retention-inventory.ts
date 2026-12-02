import { INVENTORY_MAX_PAGES, INVENTORY_TOTAL_LIMIT } from "./bridge/lib/contract";

// Client-only read budgets; the deployed bridge's wire contract stays unchanged.
export function retentionInventoryBudget(retentionVerified: string | undefined) {
  return retentionVerified === "false"
    ? { mode: "dry-run", maximumPages: 256, maximumObjects: 256_000, maximumBytes: 128 * 1024 * 1024 } as const
    : { mode: "execution", maximumPages: INVENTORY_MAX_PAGES, maximumObjects: INVENTORY_TOTAL_LIMIT,
      maximumBytes: INVENTORY_MAX_PAGES * 1024 * 1024 } as const;
}

export function inventoryLimitReason(
  usage: { pages: number; objects: number; bytes: number },
  budget: ReturnType<typeof retentionInventoryBudget>,
) {
  if (usage.pages > budget.maximumPages) return "PAGE_BOUND";
  if (usage.objects > budget.maximumObjects) return "OBJECT_BOUND";
  if (usage.bytes > budget.maximumBytes) return "BYTE_BOUND";
  return null;
}
