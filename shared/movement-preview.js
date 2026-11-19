const MOVEMENT_BLESSINGS = new Set(["fallen", "risen", "mercenary"]);

function cloneBoard(board) {
  return structuredClone(board);
}

function columnIndexes(index, rows) {
  const column = Math.floor(index / rows);
  return Array.from({ length: rows }, (_, row) => column * rows + row);
}

function rowIndexes(index, rows, columns) {
  const row = index % rows;
  return Array.from({ length: columns }, (_, column) => column * rows + row);
}

export function isMovementPiece(piece) {
  return Boolean(piece?.blessing && MOVEMENT_BLESSINGS.has(piece.blessing));
}

export function buildMovementPreview(snapshot, placement, piece) {
  const rows = snapshot.mode === "hard" ? 3 : 2;
  const columns = 2;
  const board = cloneBoard(snapshot.board);
  const placedUid = "preview-placement";
  board[placement.side][placement.index] = {
    uid: placedUid,
    pieceId: piece.id,
    originalId: piece.id,
    nullified: false,
    ownerAtPlacement: placement.side,
    category: piece.category,
    blessing: piece.blessing,
  };
  const initialBoard = cloneBoard(board);
  const steps = [];

  const activations = [];
  for (let index = 0; index < initialBoard.p1.length; index += 1) {
    for (const side of ["p1", "p2"]) {
      const tile = initialBoard[side][index];
      if (!tile || tile.nullified || !MOVEMENT_BLESSINGS.has(tile.blessing)) continue;
      activations.push({
        side,
        index,
        pieceId: tile.pieceId,
        blessing: tile.blessing,
      });
    }
  }

  for (const activation of activations) {
    const { side, index, blessing } = activation;
    const tile = board[side][index];
    if (!tile) continue;
      if (blessing === "fallen" || blessing === "risen") {
        const indexes = columnIndexes(index, rows);
        const source = indexes.map((tileIndex) => board[side][tileIndex]);
        const direction = blessing === "risen" ? -1 : 1;
        indexes.forEach((tileIndex, destinationRow) => {
          const sourceRow =
            ((destinationRow - direction) % indexes.length + indexes.length) %
            indexes.length;
          board[side][tileIndex] = source[sourceRow];
        });
        steps.push({
          type: "column-shift",
          side,
          index,
          pieceId: activation.pieceId,
          blessing,
          boardAfter: cloneBoard(board),
        });
      } else if (blessing === "mercenary") {
        const destinations = rowIndexes(index, rows, columns).filter(
          (tileIndex) => tileIndex !== index,
        );
        if (destinations.length > 0) {
          const destination = destinations[0];
          [board[side][index], board[side][destination]] = [
            board[side][destination],
            board[side][index],
          ];
          steps.push({
            type: "move",
            side,
            from: index,
            to: destination,
          pieceId: activation.pieceId,
            boardAfter: cloneBoard(board),
          });
        }
    }
  }

  return {
    initialBoard,
    steps,
    finalBoard: cloneBoard(board),
  };
}
