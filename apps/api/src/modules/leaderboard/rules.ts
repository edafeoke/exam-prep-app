/** What others see when a student hasn't chosen a name: "Student 3FA2". */
export function shownName(userId: string, publicName: string | null) {
  return (
    publicName ??
    `Student ${userId.replace(/-/g, '').slice(0, 4).toUpperCase()}`
  );
}

/**
 * The public list: places come from the full ranking (so a student who left
 * still takes up their place), but only students on the list are shown.
 */
export function publicEntries<
  T extends { rank: number; optedIn: boolean; points: number },
>(ranked: readonly T[], limit = 20) {
  return ranked.filter((row) => row.optedIn && row.points > 0).slice(0, limit);
}
