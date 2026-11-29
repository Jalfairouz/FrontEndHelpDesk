const RIYADH_OFFSET_MS = 3 * 60 * 60 * 1000;

export function calculateDueDate(startUtc: Date, workingDays: number): Date {
  const local = new Date(startUtc.getTime() + RIYADH_OFFSET_MS);
  let remaining = workingDays;

  while (remaining > 0) {
    local.setUTCDate(local.getUTCDate() + 1);
    const day = local.getUTCDay();
    if (day !== 5 && day !== 6) remaining--;
  }

  return new Date(local.getTime() - RIYADH_OFFSET_MS);
}
