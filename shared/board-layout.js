const DISPLAY_ORDERS = {
  standard: {
    p1: [2, 0, 3, 1],
    p2: [0, 2, 1, 3],
  },
  hard: {
    p1: [3, 0, 4, 1, 5, 2],
    p2: [0, 3, 1, 4, 2, 5],
  },
};

export function tileDisplayOrder(side, mode = "standard") {
  return DISPLAY_ORDERS[mode][side];
}
