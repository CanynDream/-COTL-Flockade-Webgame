import {
  BOTS,
  BOT_BY_ID,
  BLESSING,
  CATEGORY,
  PIECES,
  PIECE_BY_ID,
} from "/shared/pieces.js";
import {
  FlockadeGame,
  chooseBotAction,
  describeResult,
} from "/shared/game-core.js";

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

const state = {
  screen: "landing",
  boardMode: "standard",
  selectedBotId: "ananiel",
  game: null,
  snapshot: null,
  viewerSide: "p1",
  selectedChoiceUid: null,
  aiTimer: null,
  resultVersion: -1,
  pvpMode: "standard",
  pvp: null,
  roomCountdownTimer: null,
  codexFilter: "all",
  codexQuery: "",
  pendingAction: false,
};

const portraitLayouts = {
  ananiel: [
    { key: "hair", x: 0, y: -4, size: 1.1, z: 1 },
    { key: "horns", x: 0, y: -2, size: 1.02, z: 2 },
    { key: "face2", x: 0, y: 13, size: 0.86, z: 3 },
    { key: "face", x: 0, y: 13, size: 0.86, z: 4 },
    { key: "eyes", x: 0, y: 18, size: 0.72, z: 5 },
  ],
  baraqiel: [
    { key: "hat", x: 0, y: -7, size: 1.04, z: 1 },
    { key: "face", x: 0, y: 12, size: 0.9, z: 2 },
    { key: "eyes", x: 0, y: 16, size: 0.72, z: 3 },
  ],
  ratau: [
    { key: "hair", x: 0, y: -2, size: 1.15, z: 1 },
    { key: "horns", x: 0, y: -10, size: 0.9, z: 2 },
    { key: "face", x: 0, y: 15, size: 0.92, z: 3 },
    { key: "eyes", x: 0, y: 16, size: 0.72, z: 4 },
  ],
  ramiel: [
    { key: "horns", x: 0, y: -9, size: 1.08, z: 1 },
    { key: "head", x: 0, y: 6, size: 0.92, z: 2 },
    { key: "mask", x: 0, y: 12, size: 0.9, z: 3 },
    { key: "eyes", x: 0, y: 15, size: 0.7, z: 4 },
  ],
  chazaqiel: [
    { key: "horns", x: 0, y: -7, size: 1.08, z: 1 },
    { key: "face", x: 0, y: 12, size: 0.94, z: 2 },
    { key: "eyes", x: 0, y: 16, size: 0.72, z: 3 },
  ],
  armaros: [
    { key: "hat", x: 0, y: -8, size: 1.03, z: 1 },
    { key: "hair", x: 0, y: 4, size: 0.98, z: 2 },
    { key: "face", x: 0, y: 15, size: 0.92, z: 3 },
    { key: "eyes", x: 0, y: 17, size: 0.72, z: 4 },
  ],
};

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function toast(message, kind = "info") {
  const element = document.createElement("div");
  element.className = `toast${kind === "error" ? " is-error" : ""}`;
  element.textContent = message;
  $("#toastRegion").append(element);
  setTimeout(() => element.remove(), 3600);
}

function showScreen(name) {
  state.screen = name;
  $("#landingScreen").hidden = name !== "landing";
  $("#opponentScreen").hidden = name !== "opponents";
  $("#gameScreen").hidden = name !== "game";
}

function setConnection(connected) {
  const pill = $("#connectionPill");
  pill.hidden = !state.pvp;
  if (!state.pvp) return;
  pill.classList.toggle("is-offline", !connected);
  $("span", pill).textContent = connected ? "已连接" : "重连中";
}

function portraitHtml(agent, extraClass = "") {
  return `<div class="portrait ${extraClass}" data-portrait="${escapeHtml(agent)}">
    <span class="portrait__halo"></span>
  </div>`;
}

function paintPortrait(element, agent, accent = "#c5a86c", compact = false) {
  if (!element) return;
  element.innerHTML = `<span class="portrait__halo"></span>`;
  element.style.setProperty("--accent", accent);
  if (agent === "lamb") {
    element.innerHTML += `<img class="portrait__single" src="/assets/avatars/Coop_Indicator_Lamb.png" alt="Lamb">`;
    return;
  }
  if (agent === "goat") {
    element.innerHTML += `<img class="portrait__single" src="/assets/avatars/Coop_Indicator_Goat.png" alt="Goat">`;
    return;
  }
  const bot = BOT_BY_ID[agent];
  if (!bot) return;
  const layout = portraitLayouts[agent] ?? [];
  const byKey = new Map(
    bot.avatarLayers.map((filename) => {
      const lower = filename.toLowerCase();
      const key = lower.includes("eyes")
        ? "eyes"
        : lower.includes("horns")
          ? "horns"
          : lower.includes("mask")
            ? "mask"
            : lower.includes("head")
              ? "head"
              : lower.includes("hat")
                ? "hat"
                : lower.includes("hair")
                  ? "hair"
                  : lower.includes("face2")
                    ? "face2"
                    : lower.includes("face")
                      ? "face"
                      : "";
      return [key, filename];
    }),
  );
  for (const layer of layout) {
    if (compact && layer.key === "hair") continue;
    const filename = byKey.get(layer.key);
    if (!filename) continue;
    const image = document.createElement("img");
    image.className = "portrait-layer";
    image.src = `/assets/avatars/${encodeURIComponent(filename).replaceAll("%20", "%20")}`;
    image.alt = "";
    image.style.width = `${layer.size * 100}%`;
    image.style.zIndex = layer.z;
    image.style.transform = `translate(calc(-50% + ${layer.x}%), calc(-50% + ${layer.y}%))`;
    element.append(image);
  }
}

function botCard(bot) {
  return `<button class="opponent-card${bot.id === state.selectedBotId ? " is-selected" : ""}"
      type="button" data-bot="${bot.id}" style="--accent:${bot.accent}">
    <span class="opponent-card__glow"></span>
    ${portraitHtml(bot.id)}
    <span class="opponent-card__text">
      <small>${escapeHtml(bot.title)}</small>
      <strong>${escapeHtml(bot.name)}</strong>
      <span class="opponent-card__difficulty" aria-label="难度 ${bot.difficulty}/10">
        ${Array.from(
          { length: 10 },
          (_, index) => `<i class="${index < bot.difficulty ? "is-on" : ""}"></i>`,
        ).join("")}
      </span>
    </span>
  </button>`;
}

function renderOpponentScreen() {
  $("#opponentList").innerHTML = BOTS.map(botCard).join("");
  for (const card of $$(".opponent-card")) {
    const bot = BOT_BY_ID[card.dataset.bot];
    paintPortrait($(".portrait", card), bot.id, bot.accent);
    card.addEventListener("click", () => {
      state.selectedBotId = bot.id;
      renderOpponentScreen();
    });
  }
  renderOpponentDetail();
}

function renderOpponentDetail() {
  const bot = BOT_BY_ID[state.selectedBotId];
  $("#opponentDetail").innerHTML = `
    ${portraitHtml(bot.id)}
    <h3>${escapeHtml(bot.name)}</h3>
    <p class="detail-title">${escapeHtml(bot.title)}</p>
    <blockquote>“${escapeHtml(bot.line)}”</blockquote>
    <div class="detail-stats">
      <span>难度<b>${bot.difficulty} / 10</b></span>
      <span>最高赌注<b>${bot.maxBet} 羊毛</b></span>
      <span>棋盘<b>${state.boardMode === "standard" ? "2 × 2" : "2 × 3"}</b></span>
      <span>对局目标<b>两轮胜利</b></span>
    </div>
    <button class="primary-button" id="startPveButton" type="button">与 ${escapeHtml(bot.name)} 对弈</button>
  `;
  paintPortrait($(".portrait", $("#opponentDetail")), bot.id, bot.accent);
  $("#startPveButton").addEventListener("click", startPve);
}

function createPveGame(bot) {
  return new FlockadeGame({
    mode: state.boardMode,
    players: {
      p1: { id: "p1", name: "Lamb", avatar: "lamb" },
      p2: {
        id: "p2",
        name: bot.name,
        avatar: bot.id,
        botId: bot.id,
        difficulty: bot.difficulty,
        isBot: true,
      },
    },
  });
}

function startPve() {
  const bot = BOT_BY_ID[state.selectedBotId];
  clearTimeout(state.aiTimer);
  state.game = createPveGame(bot);
  state.game.start();
  state.viewerSide = "p1";
  state.snapshot = state.game.snapshotFor("p1");
  state.selectedChoiceUid = null;
  state.resultVersion = -1;
  showScreen("game");
  renderGame();
  scheduleBotTurn();
}

function resetToLanding() {
  clearTimeout(state.aiTimer);
  if (state.pvp?.events) state.pvp.events.close();
  if (state.pvp && state.pvp.roomId) {
    fetch(`/api/rooms/${state.pvp.roomId}/action`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        token: state.pvp.token,
        action: { type: "forfeit" },
      }),
      keepalive: true,
    }).catch(() => {});
  }
  state.pvp = null;
  state.game = null;
  state.snapshot = null;
  state.selectedChoiceUid = null;
  clearRoomCountdown();
  $("#connectionPill").hidden = true;
  $("#roomTimerBadge").hidden = true;
  for (const dialog of $$("dialog[open]")) dialog.close();
  if (location.search) history.replaceState({}, "", location.pathname);
  showScreen("landing");
}

function availableTilesFromSnapshot(snapshot, side, pieceId) {
  if (!snapshot || snapshot.phase !== "placing") return [];
  const piece = PIECE_BY_ID[pieceId];
  if (!piece) return [];
  const ownBoard = snapshot.board[side];
  const enemySide = side === "p1" ? "p2" : "p1";
  const enemyBoard = snapshot.board[enemySide];
  if (piece.blessing === "scout" && enemyBoard.some(Boolean)) {
    return enemyBoard
      .map((tile, index) => (tile ? { side: enemySide, index } : null))
      .filter(Boolean);
  }
  return ownBoard
    .map((tile, index) => (tile === null ? { side, index } : null))
    .filter(Boolean);
}

function currentAvailableTiles() {
  if (!state.snapshot || !state.selectedChoiceUid) return [];
  const side = state.viewerSide;
  if (state.snapshot.currentPlayer !== side || state.snapshot.phase !== "placing") return [];
  const choice = state.snapshot.choices.find((entry) => entry.uid === state.selectedChoiceUid);
  return choice ? availableTilesFromSnapshot(state.snapshot, side, choice.pieceId) : [];
}

function visualPieceForTile(tile) {
  if (!tile) return null;
  if (tile.nullified) {
    return PIECES.find((piece) => piece.variant === "base" && piece.category === tile.category);
  }
  return PIECE_BY_ID[tile.pieceId];
}

function boardOrder(mode) {
  return mode === "hard" ? [3, 0, 4, 1, 5, 2] : [2, 0, 3, 1];
}

function tileHtml(side, index, tile, available) {
  const actionable = available.some((entry) => entry.side === side && entry.index === index);
  const displayPiece = visualPieceForTile(tile);
  const activeBlessing =
    tile && !tile.nullified && tile.blessing ? BLESSING[tile.blessing] : null;
  return `<button class="tile${actionable ? " is-actionable" : ""}"
      type="button" data-side="${side}" data-index="${index}" data-order="${index + 1}"
      aria-label="${tile ? `${side === "p1" ? "Lamb" : "Goat"} 第 ${index + 1} 格，${displayPiece?.name}` : `${side === "p1" ? "Lamb" : "Goat"} 第 ${index + 1} 格，空位`}">
    <img class="tile-pedestal" src="/assets/ui/tiles/FlockadeTilePedestal.png" alt="">
    ${
      displayPiece
        ? `<img class="tile-piece${tile.nullified ? " is-nullified" : ""}"
            src="${displayPiece.image}" alt="${escapeHtml(displayPiece.name)}">`
        : ""
    }
    ${
      displayPiece
        ? `<img class="tile-category" src="${CATEGORY[displayPiece.category].icon}" alt="">`
        : ""
    }
    ${
      activeBlessing
        ? `<img class="tile-blessing" src="${activeBlessing.icon}" alt="${escapeHtml(activeBlessing.name)}">`
        : tile?.nullified && tile.blessing
          ? `<img class="tile-blessing is-nullified" src="${BLESSING[tile.blessing].icon}" alt="祝福已失效">`
          : ""
    }
  </button>`;
}

function renderBoard(side, available) {
  const boardElement = $(`#${side}Board`);
  const mode = state.snapshot.mode;
  boardElement.dataset.mode = mode;
  boardElement.innerHTML = boardOrder(mode)
    .map((index) => tileHtml(side, index, state.snapshot.board[side][index], available))
    .join("");
  for (const tile of $$(".tile", boardElement)) {
    tile.addEventListener("click", () => handleTileClick(tile.dataset.side, Number(tile.dataset.index)));
  }
}

function victoryPips(side) {
  const victories = state.snapshot?.victories?.[side] ?? 0;
  return Array.from({ length: 2 }, (_, index) => `<i class="${index < victories ? "is-on" : ""}"></i>`).join("");
}

function isHumanTurn() {
  return (
    state.snapshot?.phase === "placing" &&
    state.snapshot.currentPlayer === state.viewerSide &&
    !state.pendingAction
  );
}

function renderPlayer(side) {
  const player = state.snapshot.players[side];
  $(`#${side}Name`).textContent = player.name;
  $(`#${side}Points`).textContent = state.snapshot.points[side];
  $(`#${side}Victories`).innerHTML = victoryPips(side);
  const isActive = state.snapshot.currentPlayer === side && state.snapshot.phase === "placing";
  $(`.player-panel--${side}`).classList.toggle("is-active", isActive);
  $(`.player-panel--${side}`).classList.toggle(
    "is-inactive",
    state.snapshot.phase === "placing" && !isActive,
  );
  const avatar = $(`#${side}Avatar`);
  paintPortrait(
    avatar,
    player.avatar,
    side === "p1" ? "#e6c88f" : player.botId ? BOT_BY_ID[player.botId]?.accent : "#8d83c7",
    true,
  );
  $(`#${side}Line`).textContent =
    side === "p1"
      ? state.pvp
        ? "1P · Lamb"
        : "1P · 键盘 / 鼠标"
      : player.isBot
        ? `${BOT_BY_ID[player.botId]?.title ?? "旧日棋手"} · 难度 ${player.difficulty}/10`
        : "2P · Goat";
}

function choiceCard(choice) {
  const piece = PIECE_BY_ID[choice.pieceId];
  const blessing = piece.blessing ? BLESSING[piece.blessing] : null;
  return `<button class="piece-choice${choice.uid === state.selectedChoiceUid ? " is-selected" : ""}"
      type="button" data-choice="${choice.uid}"
      style="--blessing-color:${blessing?.color ?? "transparent"}">
    <span class="piece-choice__top">
      <img class="piece-choice__image" src="${piece.image}" alt="">
      ${
        blessing
          ? `<img class="piece-choice__blessing" src="${blessing.icon}" alt="${escapeHtml(blessing.name)}">`
          : `<span></span>`
      }
    </span>
    <strong class="piece-choice__name">${escapeHtml(piece.name)}</strong>
    <span class="piece-choice__title">${escapeHtml(piece.title)}</span>
    <span class="piece-choice__desc">${escapeHtml(piece.description)}</span>
    <img class="piece-choice__category" src="${CATEGORY[piece.category].icon}" alt="">
  </button>`;
}

function renderChoices() {
  const canChoose = isHumanTurn();
  $("#bagCount").textContent = state.snapshot.bagCount;
  const cards = $("#choiceCards");
  if (canChoose && state.snapshot.choices.length > 0) {
    $("#choiceEyebrow").textContent = "YOUR HAND";
    $("#choiceTitle").textContent = state.selectedChoiceUid
      ? "选择发光的格子"
      : "选择一枚棋子";
    cards.innerHTML = state.snapshot.choices.map(choiceCard).join("");
    for (const button of $$(".piece-choice", cards)) {
      button.addEventListener("click", () => {
        state.selectedChoiceUid = button.dataset.choice;
        renderGame();
        requestAnimationFrame(() => $(".tile.is-actionable")?.focus());
      });
    }
    return;
  }

  $("#choiceEyebrow").textContent = "CURRENT PHASE";
  if (state.snapshot.phase === "duel" || state.snapshot.phase === "round-result") {
    $("#choiceTitle").textContent = "命运正在决斗";
    cards.innerHTML = `<div class="choice-empty">祝福与棋子正在结算……</div>`;
  } else if (state.snapshot.phase === "game-over") {
    $("#choiceTitle").textContent = "棋局已经结束";
    cards.innerHTML = `<div class="choice-empty">${escapeHtml(
      describeResult(state.snapshot, state.viewerSide),
    )}</div>`;
  } else {
    const currentName = state.snapshot.players[state.snapshot.currentPlayer]?.name ?? "对手";
    $("#choiceTitle").textContent = `等待 ${currentName}`;
    cards.innerHTML = `<div class="choice-empty">${escapeHtml(currentName)} 正在思考……</div>`;
  }
}

function eventLogHtml() {
  const recent = state.snapshot.events.slice(-4);
  if (recent.length === 0) return "<p>选择一枚棋子，再选择棋盘上发光的格子。</p>";
  return recent
    .map((event) => {
      if (event.type === "placed") {
        const piece = PIECE_BY_ID[event.pieceId];
        const side = event.player === "p1" ? "Lamb" : "Goat";
        return `<p><b>${side}</b> 放出了 ${escapeHtml(piece?.name ?? "棋子")}。</p>`;
      }
      if (event.type === "duel") {
        const left = state.snapshot.players.p1.name;
        const right = state.snapshot.players.p2.name;
        return `<p>${escapeHtml(left)} ${event.points.p1} : ${event.points.p2} ${escapeHtml(right)}</p>`;
      }
      if (event.type === "nullify") {
        return "<p>腐化之力吞没了一行祝福。</p>";
      }
      if (event.type === "effect") return `<p>${escapeHtml(event.text)}。</p>`;
      if (event.type === "round-result") {
        return `<p><b>第 ${event.round} 轮结束。</b></p>`;
      }
      return "";
    })
    .join("");
}

function renderTurnMeta() {
  const snapshot = state.snapshot;
  const player = snapshot.players[snapshot.currentPlayer];
  $("#matchEyebrow").textContent = state.pvp ? "FLOCKADE · PVP" : "FLOCKADE · PVE";
  $("#matchTitle").textContent =
    snapshot.phase === "game-over" ? "棋局结束" : `第 ${snapshot.round} 轮`;
  $("#matchScore").innerHTML = `<span>${escapeHtml(snapshot.players.p1.name)}</span>
    <b>${snapshot.victories.p1}</b><i>:</i><b>${snapshot.victories.p2}</b>
    <span>${escapeHtml(snapshot.players.p2.name)}</span>`;
  $("#roundCounter").innerHTML = `${snapshot.mode === "hard" ? "困难 2×3" : "经典 2×2"}<br>袋中 ${snapshot.bagCount} 枚`;
  const duelCount = snapshot.mode === "hard" ? 6 : 4;
  $("#orderChip").textContent = `决斗顺序 · ${Array.from(
    { length: duelCount },
    (_, index) => index + 1,
  ).join(" → ")}`;
  if (snapshot.phase === "placing") {
    const isYou = snapshot.currentPlayer === state.viewerSide;
    $("#turnBanner").innerHTML = `${escapeHtml(player.name)} 的回合
      <small>${isYou ? (state.selectedChoiceUid ? "选择目标格" : "选择一枚候选棋子") : "等待对方落子"}</small>`;
  } else if (snapshot.phase === "round-result") {
    $("#turnBanner").innerHTML = "决斗结算完毕 <small>点击战报继续</small>";
  } else if (snapshot.phase === "game-over") {
    $("#turnBanner").innerHTML = `${escapeHtml(describeResult(snapshot, state.viewerSide))}
      <small>${snapshot.matchWinner === "draw" ? "双方都守住了自己的羊群" : "棋盘已经沉默"}</small>`;
  } else {
    $("#turnBanner").innerHTML = "决斗进行中 <small>祝福正在改变战线</small>";
  }
  $("#roundLog").innerHTML = eventLogHtml();
}

function renderGame() {
  if (!state.snapshot) return;
  const available = currentAvailableTiles();
  renderPlayer("p1");
  renderPlayer("p2");
  renderBoard("p1", available);
  renderBoard("p2", available);
  renderChoices();
  renderTurnMeta();
  maybeShowResult();
}

async function handleTileClick(side, index) {
  if (!isHumanTurn() || !state.selectedChoiceUid) {
    if (isHumanTurn()) toast("先从下方选择一枚棋子。");
    return;
  }
  const target = currentAvailableTiles().find(
    (entry) => entry.side === side && entry.index === index,
  );
  if (!target) {
    toast(PIECE_BY_ID[state.snapshot.choices.find((c) => c.uid === state.selectedChoiceUid)?.pieceId]?.blessing === "scout"
      ? "斥候必须替换一枚敌方棋子。"
      : "请选择发光的空格。");
    return;
  }
  const choiceUid = state.selectedChoiceUid;
  state.selectedChoiceUid = null;
  state.pendingAction = true;
  try {
    if (state.pvp) {
      await sendPvpAction({ type: "place", choiceUid, tileSide: side, index });
    } else {
      state.game.place("p1", choiceUid, side, index);
      state.snapshot = state.game.snapshotFor("p1");
      renderGame();
      scheduleBotTurn();
    }
  } catch (error) {
    toast(error.message || "无法放置这枚棋子。", "error");
  } finally {
    state.pendingAction = false;
  }
}

function scheduleBotTurn() {
  clearTimeout(state.aiTimer);
  if (
    state.pvp ||
    !state.game ||
    state.game.phase !== "placing" ||
    state.game.currentPlayer !== "p2"
  ) {
    return;
  }
  state.aiTimer = setTimeout(() => {
    if (!state.game || state.game.phase !== "placing" || state.game.currentPlayer !== "p2") {
      return;
    }
    const action = chooseBotAction(state.game, "p2");
    if (!action) return;
    try {
      state.game.place("p2", action.choiceUid, action.target.side, action.target.index);
      state.snapshot = state.game.snapshotFor("p1");
      renderGame();
      scheduleBotTurn();
    } catch (error) {
      console.error(error);
      toast("BOT 的落子状态异常。", "error");
    }
  }, 760 + Math.round(Math.random() * 420));
}

function resultSummary(snapshot) {
  const resolution = snapshot.lastResolution;
  if (!resolution) return "";
  if (resolution.winner === "draw") return "双方各得一轮胜利。";
  return `${
    resolution.winner === state.viewerSide ? "你" : "对手"
  }以 ${resolution.points.p1} : ${resolution.points.p2} 的决斗分赢下本轮。`;
}

function maybeShowResult() {
  if (!state.snapshot) return;
  if (!["round-result", "game-over"].includes(state.snapshot.phase)) return;
  if (state.resultVersion === state.snapshot.version) return;
  state.resultVersion = state.snapshot.version;
  const resolution = state.snapshot.lastResolution;
  if (!resolution) return;
  const isMatchOver = state.snapshot.phase === "game-over";
  $("#resultEyebrow").textContent = isMatchOver ? "MATCH COMPLETE" : "ROUND RESOLVED";
  $("#resultTitle").textContent = isMatchOver
    ? describeResult(state.snapshot, state.viewerSide)
    : resolution.winner === "draw"
      ? "本轮平局"
      : resolution.winner === state.viewerSide
        ? "本轮胜利"
        : "本轮败北";
  $("#resultScore").innerHTML = `<span>${escapeHtml(state.snapshot.players.p1.name)}</span>
    <b>${resolution.points.p1}</b><span>:</span><b>${resolution.points.p2}</b>
    <span>${escapeHtml(state.snapshot.players.p2.name)}</span>`;
  $("#resultCopy").textContent = isMatchOver
    ? `最终胜场 ${state.snapshot.victories.p1} : ${state.snapshot.victories.p2}。${resolution.winner === "draw" ? "双方都获得了最终一轮胜利。" : ""}`
    : resultSummary(state.snapshot);
  const duelEvents = state.snapshot.events.filter((event) => event.type === "duel");
  $("#resultDuels").innerHTML = duelEvents
    .map((event) => {
      const left = PIECE_BY_ID[event.left.pieceId];
      const right = PIECE_BY_ID[event.right.pieceId];
      const outcome = event.left.result > 0 ? "left-win" : event.left.result < 0 ? "right-win" : "tie";
      return `<div class="result-duel result-duel--${outcome}" style="--delay:${event.index * 90}ms">
        <b>DUEL ${event.index + 1}</b>
        <div class="result-duel__pieces">
          <img src="${left.image}" alt="${escapeHtml(left.name)}">
          <span>×</span>
          <img src="${right.image}" alt="${escapeHtml(right.name)}">
        </div>
        <span class="result-duel__points">
          ${left.name} ${event.leftGain > 0 ? `<strong>+${event.leftGain}</strong>` : ""}
          / ${right.name} ${event.rightGain > 0 ? `<strong>+${event.rightGain}</strong>` : ""}
        </span>
      </div>`;
    })
    .join("");
  $("#resultContinueButton").textContent = isMatchOver
    ? state.pvp
      ? "返回对局"
      : "返回主页"
    : state.pvp
      ? "收起战报"
      : "进入下一轮";
  if (!$("#resultDialog").open) $("#resultDialog").showModal();
}

function advanceAfterResult() {
  if (!state.snapshot) return;
  if (state.snapshot.phase === "game-over") {
    $("#resultDialog").close();
    if (state.pvp) {
      renderGame();
    } else {
      resetToLanding();
    }
    return;
  }
  if (state.pvp) {
    $("#resultDialog").close();
    return;
  }
  state.game.advanceRound();
  state.snapshot = state.game.snapshotFor("p1");
  state.resultVersion = -1;
  $("#resultDialog").close();
  renderGame();
  scheduleBotTurn();
}

function openCodex() {
  $("#codexTitle").textContent = `全部 ${PIECES.length} 枚棋子`;
  renderCodex();
  $("#codexDialog").showModal();
}

function renderCodex() {
  const query = state.codexQuery.trim().toLowerCase();
  const pieces = PIECES.filter((piece) => {
    const categoryMatch =
      state.codexFilter === "all" || piece.category === state.codexFilter;
    const text = `${piece.name} ${piece.title} ${piece.description} ${
      piece.blessing ? BLESSING[piece.blessing]?.name : ""
    }`.toLowerCase();
    return categoryMatch && (!query || text.includes(query));
  });
  $("#codexGrid").innerHTML = pieces
    .map((piece) => {
      const blessing = piece.blessing ? BLESSING[piece.blessing] : null;
      return `<article class="codex-item">
        <img src="${piece.image}" alt="">
        <div>
          <small>${escapeHtml(CATEGORY[piece.category].fullName)}${blessing ? ` · ${escapeHtml(blessing.name)}` : ""}</small>
          <h3>${escapeHtml(piece.name)}</h3>
          <p>${escapeHtml(piece.description)}</p>
        </div>
      </article>`;
    })
    .join("");
}

function setPvpMode(mode) {
  state.pvpMode = mode;
  for (const button of $$("[data-pvp-mode]")) {
    button.classList.toggle("is-active", button.dataset.pvpMode === mode);
  }
}

async function fetchJson(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: { "Content-Type": "application/json", ...(options.headers || {}) },
  });
  let body = {};
  try {
    body = await response.json();
  } catch {
    body = {};
  }
  if (!response.ok) throw new Error(body.error || `请求失败 (${response.status})`);
  return body;
}

async function createPvpRoom() {
  const button = $("#createRoomButton");
  const hostName = $("#hostName").value.trim() || "Lamb";
  button.disabled = true;
  button.textContent = "正在创建……";
  try {
    const data = await fetchJson("/api/rooms", {
      method: "POST",
      body: JSON.stringify({ mode: state.pvpMode, name: hostName }),
    });
    sessionStorage.setItem(`flockade-token-${data.roomId}`, data.token);
    sessionStorage.setItem(`flockade-name-${data.roomId}`, hostName);
    $("#pvpDialog").close();
    enterPvpRoom(data);
    const url = new URL(location.href);
    url.searchParams.set("room", data.roomId);
    history.replaceState({}, "", url);
    showRoomDialog(data.roomId, data.side, data.shareBase);
    connectRoomEvents();
  } catch (error) {
    toast(error.message, "error");
  } finally {
    button.disabled = false;
    button.textContent = "创建邀请链接";
  }
}

function enterPvpRoom(data) {
  state.pvp = {
    roomId: data.roomId,
    token: data.token,
    side: data.side,
    shareBase: data.shareBase || location.origin,
    mode: data.mode || "standard",
    events: null,
    snapshot: null,
    closeAt: data.closeAt ?? null,
    connected: false,
  };
  $("#connectionPill").hidden = false;
  $("#roomTimerBadge").hidden = true;
  setConnection(false);
}

function showRoomDialog(roomId, side, shareBase = location.origin) {
  const url = `${shareBase.replace(/\/+$/, "")}/?room=${encodeURIComponent(roomId)}`;
  $("#roomCode").textContent = roomId;
  $("#shareUrl").value = url;
  $("#roomTitle").textContent = side === "p1" ? "等待另一位棋手" : "正在等待房主";
  $("#roomMessage").textContent = "把链接发给朋友。房间在人数不足时最多保留 3 分钟。";
  $("#countdownPanel").hidden = false;
  if (!$("#roomDialog").open) $("#roomDialog").showModal();
}

function connectRoomEvents() {
  if (!state.pvp) return;
  state.pvp.events?.close();
  const source = new EventSource(
    `/api/rooms/${state.pvp.roomId}/events?token=${encodeURIComponent(state.pvp.token)}`,
  );
  state.pvp.events = source;
  source.addEventListener("open", () => setConnection(true));
  source.addEventListener("room", (event) => handleRoomPayload(JSON.parse(event.data)));
  source.addEventListener("closed", (event) => {
    const payload = JSON.parse(event.data);
    handleRoomPayload(payload);
    setConnection(false);
  });
  source.onerror = () => setConnection(false);
}

function scheduleRoomCountdown() {
  clearRoomCountdown();
  state.roomCountdownTimer = setInterval(updateRoomCountdown, 250);
  updateRoomCountdown();
}

function clearRoomCountdown() {
  if (state.roomCountdownTimer) {
    clearInterval(state.roomCountdownTimer);
    state.roomCountdownTimer = null;
  }
}

function updateRoomCountdown() {
  const closeAt = state.pvp?.closeAt;
  if (!closeAt) {
    $("#countdownPanel").hidden = true;
    $("#roomTimerBadge").hidden = true;
    return;
  }
  const remaining = Math.max(0, closeAt - Date.now());
  const total = 180000;
  const minutes = Math.floor(remaining / 60000);
  const seconds = Math.floor((remaining % 60000) / 1000);
  $("#countdownValue").textContent = `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
  $("#gameCountdownValue").textContent = `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
  $("#countdownRing").style.setProperty("--progress", `${(remaining / total) * 100}%`);
  $("#countdownPanel").hidden = false;
  $("#roomTimerBadge").hidden = !state.snapshot;
}

function renderRoomPlayers(players) {
  $("#roomPlayers").innerHTML = ["p1", "p2"]
    .map((side) => {
      const player = players?.[side];
      return `<div class="room-player${player?.connected ? " is-connected" : ""}">
        <i></i>
        <span>${side.toUpperCase()} · <b>${player ? escapeHtml(player.name) : "空位"}</b></span>
      </div>`;
    })
    .join("");
}

function handleRoomPayload(room) {
  if (!state.pvp) return;
  state.pvp.closeAt = room.closeAt;
  state.pvp.connected = room.connectedCount === 2;
  setConnection(state.pvp.events?.readyState !== EventSource.CLOSED);
  renderRoomPlayers(room.players);

  if (room.status === "closed") {
    clearRoomCountdown();
    $("#roomTitle").textContent = "房间已关闭";
    $("#roomMessage").textContent =
      room.closedReason === "timer"
        ? "人数不足两名，房间已按三分钟倒计时自动关闭。"
        : "该房间已经结束。";
    $("#countdownPanel").hidden = true;
    $("#roomCode").textContent = room.roomId;
    if (!$("#roomDialog").open) $("#roomDialog").showModal();
    $("#resultDialog").open && $("#resultDialog").close();
    return;
  }

  if (room.game) {
    if ($("#roomDialog").open) $("#roomDialog").close();
    if (room.game.phase === "placing" && $("#resultDialog").open) {
      $("#resultDialog").close();
    }
    showScreen("game");
    const gameChanged = state.pvp.snapshot?.version !== room.game.version;
    state.pvp.snapshot = room.game;
    state.snapshot = room.game;
    state.viewerSide = state.pvp.side;
    if (gameChanged) state.selectedChoiceUid = null;
    renderGame();
    if (room.closeAt) {
      scheduleRoomCountdown();
    } else {
      clearRoomCountdown();
      $("#roomTimerBadge").hidden = true;
    }
  } else {
    showRoomDialog(room.roomId, state.pvp.side, state.pvp.shareBase);
    scheduleRoomCountdown();
  }
}

async function sendPvpAction(action) {
  if (!state.pvp) return;
  try {
    await fetchJson(`/api/rooms/${state.pvp.roomId}/action`, {
      method: "POST",
      body: JSON.stringify({ token: state.pvp.token, action }),
    });
  } catch (error) {
    state.pendingAction = false;
    toast(error.message, "error");
    renderGame();
  }
}

async function autoJoinRoom(roomId) {
  const key = `flockade-token-${roomId}`;
  const token = sessionStorage.getItem(key);
  const name =
    sessionStorage.getItem(`flockade-name-${roomId}`) || (token ? "Lamb" : "Goat");
  $("#roomTitle").textContent = "正在加入房间";
  $("#roomMessage").textContent = "正在与棋桌建立连接……";
  $("#countdownPanel").hidden = true;
  $("#roomCode").textContent = roomId;
  if (!$("#roomDialog").open) $("#roomDialog").showModal();
  try {
    const data = await fetchJson(`/api/rooms/${encodeURIComponent(roomId)}/join`, {
      method: "POST",
      body: JSON.stringify({ token, name }),
    });
    sessionStorage.setItem(key, data.token);
    enterPvpRoom(data);
    showRoomDialog(data.roomId, data.side, data.shareBase);
    connectRoomEvents();
  } catch (error) {
    $("#roomTitle").textContent = "无法加入房间";
    $("#roomMessage").textContent = error.message;
    $("#countdownPanel").hidden = true;
    toast(error.message, "error");
  }
}

async function closeRoomFromWaiting() {
  if (!state.pvp) return;
  try {
    await fetchJson(`/api/rooms/${state.pvp.roomId}/close`, {
      method: "POST",
      body: JSON.stringify({ token: state.pvp.token }),
    });
  } catch {
    // The room will still expire on its own after three minutes.
  }
  resetToLanding();
}

async function copyInvite() {
  const input = $("#shareUrl");
  try {
    await navigator.clipboard.writeText(input.value);
  } catch {
    input.select();
    document.execCommand("copy");
  }
  $("#copyLinkButton").textContent = "已复制";
  toast("邀请链接已复制。");
  setTimeout(() => {
    $("#copyLinkButton").textContent = "复制";
  }, 1500);
}

function bindEvents() {
  $("#brandButton").addEventListener("click", resetToLanding);
  $("#pveButton").addEventListener("click", () => {
    renderOpponentScreen();
    showScreen("opponents");
  });
  $("#opponentBackButton").addEventListener("click", () => showScreen("landing"));
  $("#pvpButton").addEventListener("click", () => $("#pvpDialog").showModal());
  $("#rulesButton").addEventListener("click", () => $("#rulesDialog").showModal());
  $("#rulesCloseButton").addEventListener("click", () => $("#rulesDialog").close());
  $("#codexButton").addEventListener("click", openCodex);
  $("#codexCloseButton").addEventListener("click", () => $("#codexDialog").close());
  $("#createRoomButton").addEventListener("click", createPvpRoom);
  $("#copyLinkButton").addEventListener("click", copyInvite);
  $("#cancelRoomButton").addEventListener("click", closeRoomFromWaiting);
  $("#resultContinueButton").addEventListener("click", advanceAfterResult);
  $("#leaveMatchButton").addEventListener("click", resetToLanding);

  for (const button of $$("[data-board-mode]")) {
    button.addEventListener("click", () => {
      state.boardMode = button.dataset.boardMode;
      for (const item of $$("[data-board-mode]")) {
        item.classList.toggle("is-active", item === button);
      }
      renderOpponentDetail();
    });
  }
  for (const button of $$("[data-pvp-mode]")) {
    button.addEventListener("click", () => setPvpMode(button.dataset.pvpMode));
  }
  for (const button of $$("[data-filter]")) {
    button.addEventListener("click", () => {
      state.codexFilter = button.dataset.filter;
      for (const item of $$("[data-filter]")) {
        item.classList.toggle("is-active", item === button);
      }
      renderCodex();
    });
  }
  $("#codexSearch").addEventListener("input", (event) => {
    state.codexQuery = event.target.value;
    renderCodex();
  });
  $("#roomDialog").addEventListener("cancel", (event) => event.preventDefault());
  $("#resultDialog").addEventListener("cancel", (event) => event.preventDefault());
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      if ($("#codexDialog").open) $("#codexDialog").close();
      else if ($("#rulesDialog").open) $("#rulesDialog").close();
      else if ($("#pvpDialog").open) $("#pvpDialog").close();
    }
    if (state.screen === "game" && ["1", "2", "3"].includes(event.key) && isHumanTurn()) {
      const choice = state.snapshot.choices[Number(event.key) - 1];
      if (choice) {
        state.selectedChoiceUid = choice.uid;
        renderGame();
      }
    }
  });
}

function setupGamepadNavigation() {
  let lastInput = 0;
  let lastButton = false;
  const focusable = () =>
    $$(
      "button:not(:disabled), input:not(:disabled), [tabindex='0']",
      $("#app"),
    ).filter((element) => element.offsetParent !== null && !element.closest("[hidden]"));
  const moveFocus = (direction) => {
    const items = focusable();
    if (items.length === 0) return;
    const currentIndex = items.indexOf(document.activeElement);
    const delta = direction === "left" || direction === "up" ? -1 : 1;
    const nextIndex =
      currentIndex < 0
        ? 0
        : (currentIndex + delta + items.length) % items.length;
    items[nextIndex].focus();
  };
  const tick = () => {
    const pad = navigator.getGamepads?.().find(Boolean);
    if (pad && performance.now() - lastInput > 160) {
      if (pad.buttons[12]?.pressed) {
        moveFocus("up");
        lastInput = performance.now();
      } else if (pad.buttons[13]?.pressed) {
        moveFocus("down");
        lastInput = performance.now();
      } else if (pad.buttons[14]?.pressed) {
        moveFocus("left");
        lastInput = performance.now();
      } else if (pad.buttons[15]?.pressed) {
        moveFocus("right");
        lastInput = performance.now();
      }
      const primary = Boolean(pad.buttons[0]?.pressed || pad.buttons[9]?.pressed);
      if (primary && !lastButton) document.activeElement?.click?.();
      lastButton = primary;
      if (pad.buttons[1]?.pressed && performance.now() - lastInput > 220) {
        if ($("#codexDialog").open) $("#codexDialog").close();
        else if ($("#rulesDialog").open) $("#rulesDialog").close();
        else if ($("#pvpDialog").open) $("#pvpDialog").close();
        lastInput = performance.now();
      }
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

async function boot() {
  bindEvents();
  setupGamepadNavigation();
  const room = new URLSearchParams(location.search).get("room");
  if (room) await autoJoinRoom(room);
}

boot();
