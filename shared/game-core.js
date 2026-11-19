import { BASE_PIECE_IDS, BLESSING, CATEGORY, PIECE_BY_ID, PIECES } from "./pieces.js";

export const BOARD_MODES = Object.freeze({
  standard: { id: "standard", label: "经典 2×2", columns: 2, rows: 2, duels: 4 },
  hard: { id: "hard", label: "困难 2×3", columns: 2, rows: 3, duels: 6 },
});

const DEFAULT_RNG = () => Math.random();

function shuffle(values, rng) {
  const copy = [...values];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const target = Math.floor(rng() * (index + 1));
    [copy[index], copy[target]] = [copy[target], copy[index]];
  }
  return copy;
}

function modulo(value, length) {
  return ((value % length) + length) % length;
}

function normalizePlayer(player, fallback) {
  return {
    id: player.id ?? fallback.id,
    name: player.name || fallback.name,
    avatar: player.avatar || fallback.avatar,
    botId: player.botId || null,
    difficulty: player.difficulty ?? null,
    isBot: Boolean(player.isBot),
  };
}

function categoryOf(piece) {
  return piece?.category ?? null;
}

function otherSide(side) {
  return side === "p1" ? "p2" : "p1";
}

function sideLabel(side) {
  return side === "p1" ? "Lamb" : "Goat";
}

export function categoryMatchup(leftPiece, rightPiece) {
  const left = categoryOf(leftPiece);
  const right = categoryOf(rightPiece);
  if (!left || !right) return 0;
  if (left === right) return 0;
  if (left === "shepherd") return -1;
  if (right === "shepherd") return 1;
  return CATEGORY[left].beats === right ? 1 : -1;
}

export function blessingIsActive(tile) {
  return Boolean(tile && !tile.nullified && PIECE_BY_ID[tile.pieceId]?.blessing);
}

export class FlockadeGame {
  constructor(options = {}) {
    this.id = options.id || crypto.randomUUID?.() || `game-${Date.now()}`;
    this.mode = BOARD_MODES[options.mode] ?? BOARD_MODES.standard;
    this.rng = options.rng ?? DEFAULT_RNG;
    this.players = {
      p1: normalizePlayer(options.players?.p1 ?? {}, {
        id: "p1",
        name: "Lamb",
        avatar: "lamb",
      }),
      p2: normalizePlayer(options.players?.p2 ?? {}, {
        id: "p2",
        name: "Goat",
        avatar: "goat",
      }),
    };
    this.board = {
      p1: Array(this.mode.duels).fill(null),
      p2: Array(this.mode.duels).fill(null),
    };
    this.bag = [];
    this.choices = [];
    this.currentPlayer = null;
    this.starter = null;
    this.round = 0;
    this.phase = "waiting";
    this.matchWinner = null;
    this.points = { p1: 0, p2: 0 };
    this.victories = { p1: 0, p2: 0 };
    this.events = [];
    this.lastResolution = null;
    this.settlement = null;
    this.uidCounter = 0;
    this.turnCounter = 0;
    this.version = 0;
  }

  start() {
    if (this.phase !== "waiting") return this.snapshot();
    this.starter = this.rng() < 0.5 ? "p1" : "p2";
    this.beginRound();
    return this.snapshot();
  }

  nextUid(prefix) {
    this.uidCounter += 1;
    return `${prefix}-${this.uidCounter}`;
  }

  piecePool() {
    const pool = [];
    for (const piece of PIECES) {
      pool.push(piece.id);
      if (piece.variant === "base") pool.push(piece.id);
    }
    for (const baseId of BASE_PIECE_IDS) {
      if (!pool.includes(baseId)) pool.push(baseId);
    }
    return pool;
  }

  beginRound() {
    this.round += 1;
    this.phase = "placing";
    this.board = {
      p1: Array(this.mode.duels).fill(null),
      p2: Array(this.mode.duels).fill(null),
    };
    this.points = { p1: 0, p2: 0 };
    this.lastResolution = null;
    this.settlement = null;
    this.events = [];
    this.bag = shuffle(this.piecePool(), this.rng);
    this.currentPlayer = this.starter;
    this.beginTurn();
  }

  beginTurn() {
    this.turnCounter += 1;
    this.phase = "placing";
    const count = this.lonePenaltyAgainst(this.currentPlayer) > 0 ? 1 : 3;
    const drawn = [];
    for (let index = 0; index < count && this.bag.length > 0; index += 1) {
      drawn.push({
        uid: this.nextUid("choice"),
        pieceId: this.bag.shift(),
      });
    }
    this.choices = drawn;
  }

  lonePenaltyAgainst(side) {
    const opposing = otherSide(side);
    return this.board[opposing].filter(
      (tile) => tile && blessingIsActive(tile) && PIECE_BY_ID[tile.pieceId].blessing === "lone",
    ).length;
  }

  getPlayer(side) {
    return side === "p1" ? this.players.p1 : this.players.p2;
  }

  getTile(side, index) {
    return this.board[side]?.[index] ?? null;
  }

  isOwnTileUnlocked(side, index) {
    return Boolean(this.board[side]?.[index] === null);
  }

  hasOpposingScoutTarget(side) {
    return this.board[otherSide(side)].some((tile) => tile !== null);
  }

  availableTiles(side, pieceId) {
    const piece = PIECE_BY_ID[pieceId];
    if (!piece) return [];
    if (piece.blessing === "scout" && this.hasOpposingScoutTarget(side)) {
      return this.board[otherSide(side)]
        .map((tile, index) => (tile ? { side: otherSide(side), index, replaces: tile.uid } : null))
        .filter(Boolean);
    }
    return this.board[side]
      .map((tile, index) => (tile === null ? { side, index, replaces: null } : null))
      .filter(Boolean);
  }

  hasOpenOwnTile(side) {
    return this.board[side].some((tile) => tile === null);
  }

  allTilesLocked() {
    return this.board.p1.every(Boolean) && this.board.p2.every(Boolean);
  }

  advanceToNextPlayableTurn(previousSide) {
    let nextSide = otherSide(previousSide);
    let skipped = otherSide(nextSide);
    if (!this.hasOpenOwnTile(nextSide)) {
      if (this.hasOpenOwnTile(skipped)) {
        this.events.push({ type: "turn-skipped", player: nextSide });
        nextSide = skipped;
      }
    }
    this.currentPlayer = nextSide;
    this.beginTurn();
  }

  availableTilesForChoice(playerId, choiceUid) {
    const side = this.sideFor(playerId);
    const choice = side === this.currentPlayer
      ? this.choices.find((entry) => entry.uid === choiceUid)
      : null;
    return choice ? this.availableTiles(side, choice.pieceId) : [];
  }

  sideFor(playerId) {
    if (playerId === this.players.p1.id || playerId === "p1") return "p1";
    if (playerId === this.players.p2.id || playerId === "p2") return "p2";
    return null;
  }

  validatePlacement(playerId, choiceUid, tileSide, index) {
    if (this.phase !== "placing") return "当前不在放置阶段。";
    const side = this.sideFor(playerId);
    if (!side) return "玩家身份无效。";
    if (side !== this.currentPlayer) return "还没有轮到你。";
    const choice = this.choices.find((entry) => entry.uid === choiceUid);
    if (!choice) return "这枚候选棋子已经失效。";
    const available = this.availableTiles(side, choice.pieceId);
    if (!available.some((tile) => tile.side === tileSide && tile.index === index)) {
      return "这枚棋子不能放在目标格。";
    }
    return null;
  }

  place(playerId, choiceUid, tileSide, index) {
    const error = this.validatePlacement(playerId, choiceUid, tileSide, index);
    if (error) throw new Error(error);
    const side = this.sideFor(playerId);
    const choice = this.choices.find((entry) => entry.uid === choiceUid);
    const piece = PIECE_BY_ID[choice.pieceId];
    const replaced = this.board[tileSide][index];

    this.choices
      .filter((entry) => entry.uid !== choiceUid)
      .forEach((entry) => this.bag.push(entry.pieceId));
    this.choices = [];
    this.bag = shuffle(this.bag, this.rng);

    const tile = {
      uid: this.nextUid("tile"),
      pieceId: piece.id,
      originalId: piece.id,
      nullified: false,
      ownerAtPlacement: side,
    };
    this.board[tileSide][index] = tile;
    this.events.push({
      type: "placed",
      player: side,
      pieceId: piece.id,
      tileSide,
      index,
      replacedUid: replaced?.uid ?? null,
    });

    if (piece.blessing === "rotten") {
      this.nullifyRow(otherSide(tileSide), index, side, piece);
    } else if (piece.blessing === "rottenShepherd") {
      for (let targetIndex = 0; targetIndex < this.mode.duels; targetIndex += 1) {
        this.nullifyTile(otherSide(tileSide), targetIndex, side, piece);
      }
    }

    if (this.allTilesLocked()) {
      this.runDuelPhase();
    } else {
      this.advanceToNextPlayableTurn(side);
    }
    this.version += 1;
    return this.snapshot();
  }

  nullifyRow(side, index, sourceSide, sourcePiece) {
    const row = index % this.mode.rows;
    for (let tileIndex = 0; tileIndex < this.mode.duels; tileIndex += 1) {
      if (tileIndex % this.mode.rows === row) {
        this.nullifyTile(side, tileIndex, sourceSide, sourcePiece);
      }
    }
  }

  nullifyTile(side, index, sourceSide, sourcePiece) {
    const tile = this.board[side][index];
    if (!tile || tile.nullified) return;
    const hadBlessing = Boolean(PIECE_BY_ID[tile.pieceId].blessing);
    tile.nullified = true;
    if (hadBlessing) {
      this.events.push({
        type: "nullify",
        sourceSide,
        sourcePieceId: sourcePiece.id,
        side,
        index,
        pieceId: tile.pieceId,
      });
    }
  }

  columnTiles(side, index) {
    const column = Math.floor(index / this.mode.rows);
    return Array.from({ length: this.mode.rows }, (_, row) => ({
      index: column * this.mode.rows + row,
      tile: this.board[side][column * this.mode.rows + row],
    }));
  }

  rowTiles(side, index) {
    const row = index % this.mode.rows;
    return Array.from({ length: this.mode.columns }, (_, column) => {
      const tileIndex = column * this.mode.rows + row;
      return { index: tileIndex, tile: this.board[side][tileIndex] };
    });
  }

  recomputePassives() {
    return {
      p1: {
        golden: this.pointsMultiplier("p1"),
        reverse: this.isOrderReversed(),
      },
      p2: {
        golden: this.pointsMultiplier("p2"),
        reverse: this.isOrderReversed(),
      },
    };
  }

  pointsMultiplier(side) {
    let multiplier = 1;
    for (const tile of this.board[side]) {
      if (
        tile &&
        blessingIsActive(tile) &&
        PIECE_BY_ID[tile.pieceId].blessing === "golden"
      ) {
        multiplier *= 2;
      }
    }
    return multiplier;
  }

  isOrderReversed() {
    return [...this.board.p1, ...this.board.p2].some(
      (tile) =>
        tile &&
        blessingIsActive(tile) &&
        PIECE_BY_ID[tile.pieceId].blessing === "tricksterShepherd",
    );
  }

  moveTile(side, fromIndex, toIndex) {
    const tile = this.board[side][fromIndex];
    const target = this.board[side][toIndex];
    this.board[side][toIndex] = tile;
    this.board[side][fromIndex] = target;
    const event = {
      type: "move",
      side,
      from: fromIndex,
      to: toIndex,
      pieceId: tile?.pieceId ?? null,
      displacedPieceId: target?.pieceId ?? null,
      boardAfter: this.publicBoardState(),
    };
    this.events.push(event);
    this.settlement?.steps.push(structuredClone(event));
    this.triggerMoved(side, toIndex);
  }

  triggerMoved(side, index) {
    const tile = this.board[side][index];
    if (
      tile &&
      blessingIsActive(tile) &&
      PIECE_BY_ID[tile.pieceId].blessing === "wandering"
    ) {
      const gained = 2;
      this.points[side] += gained;
      this.events.push({
        type: "points",
        side,
        amount: gained,
        source: "wandering",
        index,
        pieceId: tile.pieceId,
      });
    }
  }

  applyDuelPhaseBlessing(side, index, activation = null) {
    const tile = this.board[side][index];
    const activeBlessing = activation?.blessing ?? tile?.blessing;
    if (!tile || !activeBlessing || (!activation && !blessingIsActive(tile))) return;
    const activatedPieceId = activation?.pieceId ?? tile.pieceId;
    const piece = PIECE_BY_ID[activatedPieceId];
    switch (piece.blessing) {
      case "fallen":
      case "risen": {
        const column = this.columnTiles(side, index);
        const wasAt = column.findIndex((entry) => entry.index === index);
        const shift = piece.blessing === "risen" ? -1 : 1;
        const extracted = column.map((entry) => entry.tile);
        column.forEach((entry, sourceRow) => {
          this.board[side][entry.index] = extracted[modulo(sourceRow - shift, column.length)];
        });
        this.events.push({
          type: "column-shift",
          side,
          index,
        pieceId: activatedPieceId,
          blessing: piece.blessing,
          direction: shift,
          boardAfter: this.publicBoardState(),
        });
        this.settlement?.steps.push(structuredClone(this.events.at(-1)));
        column.forEach((entry) => this.triggerMoved(side, entry.index));
        this.events.push({
          type: "effect",
          side,
          index,
          pieceId: activatedPieceId,
          blessing: piece.blessing,
          text: `${piece.name}让同列棋子${piece.blessing === "risen" ? "上移" : "下移"}一格`,
          movedFrom: column[wasAt]?.index ?? index,
        });
        break;
      }
      case "mercenary": {
        const row = this.rowTiles(side, index).filter((entry) => entry.index !== index);
        if (row.length > 0) {
          this.moveTile(side, index, row[0].index);
          this.events.push({
            type: "effect",
            side,
            index,
            pieceId: piece.id,
            blessing: piece.blessing,
            text: `${piece.name}与同行棋子交换了位置`,
          });
        }
        break;
      }
      case "trickster": {
        const candidates = PIECES.filter(
          (candidate) =>
            candidate.variant === "base" &&
            candidate.category !== "shepherd" &&
            candidate.category !== piece.category,
        );
        const transformed = candidates[Math.floor(this.rng() * candidates.length)];
        this.board[side][index] = {
          ...tile,
          pieceId: transformed.id,
          originalId: tile.originalId,
          nullified: false,
        };
        this.events.push({
          type: "transform",
          side,
          index,
          fromPieceId: piece.id,
          pieceId: transformed.id,
          boardAfter: this.publicBoardState(),
        });
        this.settlement?.steps.push(structuredClone(this.events.at(-1)));
        break;
      }
      case "tricksterShepherd":
        this.events.push({
          type: "effect",
          side,
          index,
          pieceId: piece.id,
          blessing: piece.blessing,
          text: "决斗与祝福顺序已被逆转",
        });
        break;
      default:
        break;
    }
  }

  duelResult(leftTile, rightTile) {
    const leftPiece = PIECE_BY_ID[leftTile.pieceId];
    const rightPiece = PIECE_BY_ID[rightTile.pieceId];
    let result = categoryMatchup(leftPiece, rightPiece);
    let roundWinner = null;
    const leftJust = blessingIsActive(leftTile) && leftPiece.blessing === "just";
    const rightJust = blessingIsActive(rightTile) && rightPiece.blessing === "just";
    if (result === 0 && leftJust && !rightJust) result = 1;
    if (result === 0 && rightJust && !leftJust) result = -1;
    if (result === 0 && leftJust && rightJust) result = 0;

    if (
      blessingIsActive(leftTile) &&
      leftPiece.blessing === "guardian" &&
      blessingIsActive(rightTile) &&
      rightPiece.blessing === "marked"
    ) {
      result = 1;
      roundWinner = "p1";
    }
    if (
      blessingIsActive(rightTile) &&
      rightPiece.blessing === "guardian" &&
      blessingIsActive(leftTile) &&
      leftPiece.blessing === "marked"
    ) {
      result = -1;
      roundWinner = "p2";
    }
    return { result, roundWinner };
  }

  addDuelPoints(side, amount) {
    const multiplied = Math.round(amount * this.pointsMultiplier(side));
    this.points[side] += multiplied;
    return multiplied;
  }

  resolveDuel(index, leftTile, rightTile, result) {
    let leftGain = 0;
    let rightGain = 0;
    let leftLoss = 0;
    let rightLoss = 0;
    const leftPiece = PIECE_BY_ID[leftTile.pieceId];
    const rightPiece = PIECE_BY_ID[rightTile.pieceId];
    const leftBlessing = blessingIsActive(leftTile) ? leftPiece.blessing : null;
    const rightBlessing = blessingIsActive(rightTile) ? rightPiece.blessing : null;

    if (result > 0) {
      if (leftBlessing === "marked") {
        const stolen = Math.min(this.points.p2, 1);
        this.points.p2 -= stolen;
        rightLoss += stolen;
        leftGain = Math.round(1 * this.pointsMultiplier("p1"));
        this.points.p1 += leftGain;
      } else {
        leftGain =
          leftBlessing === "prize"
            ? this.addDuelPoints("p1", 2)
            : this.addDuelPoints("p1", 1);
      }
    } else if (result < 0) {
      if (rightBlessing === "marked") {
        const stolen = Math.min(this.points.p1, 1);
        this.points.p1 -= stolen;
        leftLoss += stolen;
        rightGain = Math.round(1 * this.pointsMultiplier("p2"));
        this.points.p2 += rightGain;
      } else {
        rightGain =
          rightBlessing === "prize"
            ? this.addDuelPoints("p2", 2)
            : this.addDuelPoints("p2", 1);
      }
    }

    if (result < 0 && leftBlessing === "false") {
      leftGain += this.addDuelPoints("p1", 2);
    }
    if (result > 0 && rightBlessing === "false") {
      rightGain += this.addDuelPoints("p2", 2);
    }

    this.events.push({
      type: "duel",
      index,
      left: {
        pieceId: leftTile.pieceId,
        blessing: leftBlessing,
        nullified: leftTile.nullified,
        result,
      },
      right: {
        pieceId: rightTile.pieceId,
        blessing: rightBlessing,
        nullified: rightTile.nullified,
        result,
      },
      leftGain,
      rightGain,
      leftLoss,
      rightLoss,
      points: { ...this.points },
    });
  }

  runDuelPhase() {
    this.phase = "duel";
    this.choices = [];
    this.settlement = {
      initialBoard: this.publicBoardState(),
      steps: [],
      finalBoard: null,
    };
    const reversed = this.isOrderReversed();
    const indexes = Array.from({ length: this.mode.duels }, (_, index) => index);
    if (reversed) indexes.reverse();
    const sideOrder = reversed ? ["p2", "p1"] : ["p1", "p2"];
    this.events.push({ type: "duel-phase", reversed });

    const activations = [];
    for (const index of indexes) {
      for (const side of sideOrder) {
        const tile = this.board[side][index];
        if (tile && blessingIsActive(tile)) {
          activations.push({
            side,
            index,
            pieceId: tile.pieceId,
            blessing: PIECE_BY_ID[tile.pieceId].blessing,
          });
        }
      }
    }
    for (const activation of activations) {
      this.applyDuelPhaseBlessing(activation.side, activation.index, activation);
    }

    let roundWinner = null;
    for (const index of indexes) {
      const leftTile = this.board.p1[index];
      const rightTile = this.board.p2[index];
      if (!leftTile || !rightTile) continue;
      const { result, roundWinner: guardianWinner } = this.duelResult(leftTile, rightTile);
      if (guardianWinner) {
        this.events.push({
          type: "duel",
          index,
          left: {
            pieceId: leftTile.pieceId,
            blessing: blessingIsActive(leftTile) ? PIECE_BY_ID[leftTile.pieceId].blessing : null,
            nullified: leftTile.nullified,
            result,
          },
          right: {
            pieceId: rightTile.pieceId,
            blessing: blessingIsActive(rightTile) ? PIECE_BY_ID[rightTile.pieceId].blessing : null,
            nullified: rightTile.nullified,
            result,
          },
          leftGain: 0,
          rightGain: 0,
          leftLoss: 0,
          rightLoss: 0,
          points: { ...this.points },
          roundEndingBlessing: "guardian",
        });
        roundWinner = guardianWinner;
        break;
      }
      this.resolveDuel(index, leftTile, rightTile, result);
    }

    if (!roundWinner) {
      if (this.points.p1 > this.points.p2) roundWinner = "p1";
      else if (this.points.p2 > this.points.p1) roundWinner = "p2";
      else roundWinner = "draw";
    }

    const victoriesAwarded = [];
    if (roundWinner === "draw") {
      this.victories.p1 += 1;
      this.victories.p2 += 1;
      victoriesAwarded.push("p1", "p2");
    } else {
      this.victories[roundWinner] += 1;
      victoriesAwarded.push(roundWinner);
    }

    this.lastResolution = {
      round: this.round,
      winner: roundWinner,
      points: { ...this.points },
      victories: { ...this.victories },
      victoriesAwarded,
    };
    this.events.push({
      type: "round-result",
      ...this.lastResolution,
    });

    if (this.victories.p1 >= 2 || this.victories.p2 >= 2) {
      this.phase = "game-over";
      this.matchWinner =
        this.victories.p1 > this.victories.p2
          ? "p1"
          : this.victories.p2 > this.victories.p1
            ? "p2"
            : "draw";
      this.events.push({ type: "match-result", winner: this.matchWinner });
    } else {
      this.phase = "round-result";
    }
    this.settlement.finalBoard = this.publicBoardState();
    this.version += 1;
  }

  advanceRound() {
    if (this.phase !== "round-result") return this.snapshot();
    const lastWinner = this.lastResolution?.winner;
    this.starter =
      lastWinner === "draw" || !lastWinner ? otherSide(this.starter) : lastWinner;
    this.beginRound();
    this.version += 1;
    return this.snapshot();
  }

  forfeit(playerId) {
    const side = this.sideFor(playerId);
    if (!side || this.phase === "game-over") return this.snapshot();
    this.phase = "game-over";
    this.matchWinner = otherSide(side);
    this.events.push({
      type: "match-result",
      winner: this.matchWinner,
      reason: "forfeit",
    });
    this.version += 1;
    return this.snapshot();
  }

  publicTile(tile) {
    if (!tile) return null;
    const piece = PIECE_BY_ID[tile.pieceId];
    return {
      uid: tile.uid,
      pieceId: tile.pieceId,
      originalId: tile.originalId,
      nullified: tile.nullified,
      ownerAtPlacement: tile.ownerAtPlacement,
      category: piece.category,
      blessing: piece.blessing,
    };
  }

  publicBoardState() {
    return {
      p1: this.board.p1.map((tile) => this.publicTile(tile)),
      p2: this.board.p2.map((tile) => this.publicTile(tile)),
    };
  }

  snapshot() {
    return {
      id: this.id,
      version: this.version,
      mode: this.mode.id,
      round: this.round,
      phase: this.phase,
      currentPlayer: this.currentPlayer,
      starter: this.starter,
      points: { ...this.points },
      victories: { ...this.victories },
      players: {
        p1: { ...this.players.p1 },
        p2: { ...this.players.p2 },
      },
      board: {
        p1: this.board.p1.map((tile) => this.publicTile(tile)),
        p2: this.board.p2.map((tile) => this.publicTile(tile)),
      },
      bagCount: this.bag.length,
      choices: this.choices.map((choice) => ({ ...choice })),
      lastResolution: this.lastResolution ? structuredClone(this.lastResolution) : null,
      matchWinner: this.matchWinner,
      events: structuredClone(this.events),
      settlement: this.settlement ? structuredClone(this.settlement) : null,
    };
  }

  snapshotFor(playerId) {
    const snapshot = this.snapshot();
    const side = this.sideFor(playerId);
    if (side !== this.currentPlayer || this.phase !== "placing") {
      snapshot.choices = [];
    }
    snapshot.you = side;
    return snapshot;
  }
}

export function createGame(options = {}) {
  const game = new FlockadeGame(options);
  game.start();
  return game;
}

function heuristicForPlacement(game, side, pieceId, target) {
  const piece = PIECE_BY_ID[pieceId];
  const opposing = game.board[otherSide(target.side)][target.index];
  let score = 0;
  if (opposing) {
    const matchup = categoryMatchup(piece, PIECE_BY_ID[opposing.pieceId]);
    score += matchup > 0 ? 16 : matchup < 0 ? -7 : 2;
  } else {
    score += 2;
  }
  const blessingWeights = {
    prize: 8,
    marked: 6,
    just: 4,
    golden: 11,
    false: 6,
    guardian: 7,
    scout: 5,
    rottenShepherd: 6,
    lone: 5,
    wandering: 3,
    fallen: 3,
    risen: 3,
    mercenary: 4,
    trickster: 2,
  };
  score += blessingWeights[piece.blessing] ?? 0;
  if (target.side !== side) score -= 7;
  const rowPressure = game.board[target.side].filter(Boolean).length;
  score += rowPressure * 0.25;
  return score;
}

export function chooseBotAction(game, playerId) {
  const side = game.sideFor(playerId);
  if (!side || side !== game.currentPlayer || game.phase !== "placing") return null;
  const bot = game.getPlayer(side);
  const randomness = Math.max(0, Math.min(1, 1 - (bot.difficulty ?? 5) / 10));
  const actions = [];
  for (const choice of game.choices) {
    for (const target of game.availableTiles(side, choice.pieceId)) {
      actions.push({
        choiceUid: choice.uid,
        pieceId: choice.pieceId,
        target,
        heuristic: heuristicForPlacement(game, side, choice.pieceId, target),
      });
    }
  }
  if (actions.length === 0) return null;
  if (game.rng() < randomness) {
    return actions[Math.floor(game.rng() * actions.length)];
  }
  actions.sort((left, right) => right.heuristic - left.heuristic);
  const best = actions[0].heuristic;
  const candidates = actions.filter((action) => action.heuristic === best);
  return candidates[Math.floor(game.rng() * candidates.length)];
}

export function describeResult(snapshot, viewerSide) {
  if (!snapshot?.matchWinner) return "";
  if (snapshot.matchWinner === "draw") return "平局";
  return snapshot.matchWinner === viewerSide ? "胜利" : "败北";
}

export function getBlessing(piece) {
  return piece?.blessing ? BLESSING[piece.blessing] : null;
}
