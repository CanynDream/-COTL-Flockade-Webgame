export function stanceForDuelResult(result, side) {
  if (result === 0) return "normal";
  if (side === "left") return result > 0 ? "attacking" : "flinching";
  return result < 0 ? "attacking" : "flinching";
}
