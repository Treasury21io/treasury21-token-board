export function contributorPoints(row: { merged: number; prs: number; claims: number }): number {
  return row.merged * 5 + row.prs * 2 + row.claims;
}
