import {
  BOTS,
  BOT_BY_ID,
  BLESSING,
  CATEGORY,
  PIECES,
  PIECE_BY_ID,
  BASE_PIECE_BY_CATEGORY,
} from "/shared/pieces.js";
import {
  FlockadeGame,
  chooseBotAction,
} from "/shared/game-core.js";
import { tileDisplayOrder } from "/shared/board-layout.js";
import { stanceForDuelResult } from "/shared/duel-view.js";
import { AudioController, musicTrackForPhase } from "/js/audio.js";
import { buildMovementPreview, isMovementPiece } from "/shared/movement-preview.js";
import { P2PSession } from "/js/p2p-session.js";
import {
  DEFAULT_LOCALE,
  describeGameResult,
  displayPlayerName,
  displayPlayerRole,
  localizedBlessing,
  localizedBot,
  localizedCategory,
  localizedErrorMessage,
  localizedPiece,
  normalizeLocale,
  tr,
} from "/shared/i18n.js";

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const storedLocale = normalizeLocale(localStorage.getItem("flockade-language"));

const state = {
  locale: storedLocale ?? DEFAULT_LOCALE,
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
  p2pAdvanceTimer: null,
  roomCountdownTimer: null,
  codexFilter: "all",
  codexQuery: "",
  pendingAction: false,
  cinematicVersion: -1,
  choiceAudioSignature: "",
  inspectorHideTimer: null,
  pendingPlacement: null,
  previewData: null,
  previewBoard: null,
  previewPlaying: false,
};

const audio = new AudioController();

function t(key, values = {}) {
  return tr(state.locale, key, values);
}

function localizedPlayerName(snapshot, side) {
  return displayPlayerName(snapshot, side, state.locale, Boolean(state.pvp));
}

function localizedPlayerRole(snapshot, side) {
  return displayPlayerRole(snapshot, side, state.locale, Boolean(state.pvp));
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function applyStaticTranslations() {
  document.documentElement.lang = state.locale;
  document.title = t("meta.title");
  $('meta[name="description"]').setAttribute("content", t("meta.description"));
  $("#languageSelect").value = state.locale;
  $("#languageSelect").setAttribute("aria-label", t("language.label"));
  for (const element of $$("[data-i18n]")) {
    element.textContent = t(element.dataset.i18n);
  }
  for (const element of $$("[data-i18n-aria]")) {
    element.setAttribute("aria-label", t(element.dataset.i18nAria));
  }
  for (const element of $$("[data-i18n-placeholder]")) {
    element.setAttribute("placeholder", t(element.dataset.i18nPlaceholder));
  }
  for (const element of $$(".dialog-close")) {
    element.setAttribute("aria-label", t("common.close"));
  }
}

function applyLanguage(locale, { persist = true } = {}) {
  state.locale = normalizeLocale(locale);
  if (persist) localStorage.setItem("flockade-language", state.locale);
  applyStaticTranslations();
  updateAudioButton();
  setConnection(Boolean(state.pvp?.connected));
  if (state.snapshot && state.screen === "game") renderGame();
  if (!$("#opponentScreen").hidden) renderOpponentScreen();
  if ($("#codexDialog").open) renderCodex();
}

function toast(message, kind = "info") {
  const element = document.createElement("div");
  element.className = `toast${kind === "error" ? " is-error" : ""}`;
  element.textContent = message;
  $("#toastRegion").append(element);
  setTimeout(() => element.remove(), 3600);
}

function updateAudioButton() {
  $("#audioButton").textContent = audio.muted
    ? t("audio.off")
    : audio.unlocked
      ? t("audio.on")
      : t("audio.unlock");
}

function updateMusicForSnapshot(snapshot) {
  if (!snapshot) return;
  audio.setMusic(musicTrackForPhase(snapshot.phase));
}

function hidePieceInspector() {
  clearTimeout(state.inspectorHideTimer);
  state.inspectorHideTimer = setTimeout(() => {
    $("#pieceInspector").hidden = true;
  }, 80);
}

function showPieceInspector(pieceId) {
  const sourcePiece = PIECE_BY_ID[pieceId];
  if (!sourcePiece) return;
  const piece = localizedPiece(sourcePiece, state.locale);
  clearTimeout(state.inspectorHideTimer);
  const inspector = $("#pieceInspector");
  const blessing = localizedBlessing(
    piece.blessing ? BLESSING[piece.blessing] : null,
    state.locale,
  );
  const cycleCategories = ["sword", "scribe", "shield"];
  const positions = ["top", "right", "left"];
  const sourceCategory = CATEGORY[piece.category];
  const category = localizedCategory(piece.category, state.locale);
  const blessingDescription = blessing?.short.replaceAll("[KIND]", category.name) ?? "";
  const relation =
    piece.category === "shepherd"
      ? t("relation.shepherd")
      : t("relation.beats", {
          category: category.name,
          beaten: sourceCategory.beats
            ? localizedCategory(sourceCategory.beats, state.locale).name
            : "",
        });
  inspector.style.setProperty("--blessing-color", blessing?.color ?? "#8e857e");
  inspector.innerHTML = `
    <div class="inspector-copy">
      <div class="inspector-heading">
        <img src="${piece.image}" alt="">
        <div>
          <small>${escapeHtml(piece.title)}</small>
          <strong>${escapeHtml(piece.name)}</strong>
        </div>
      </div>
      <p class="inspector-lore">${escapeHtml(piece.lore)}</p>
      <p class="inspector-description">${escapeHtml(piece.description)}</p>
      ${
        blessing
          ? `<div class="inspector-blessing">
              <img src="${blessing.icon}" alt="">
              <span>${escapeHtml(blessing.name)}: ${escapeHtml(blessingDescription)}</span>
            </div>`
          : ""
      }
    </div>
    <div class="inspector-cycle" aria-label="${escapeHtml(relation)}">
      ${cycleCategories
        .map(
          (categoryId, index) => {
            const cycleCategory = localizedCategory(categoryId, state.locale);
            return `<span class="cycle-node cycle-node--${positions[index]}${piece.category === categoryId ? " is-current" : ""}">
            <img src="${cycleCategory.icon}" alt="${escapeHtml(cycleCategory.name)}">
          </span>`;
          },
        )
        .join("")}
      <span class="cycle-relation">${escapeHtml(relation)}</span>
    </div>
  `;
  inspector.hidden = false;
}

function bindPieceInspector(element, pieceId) {
  if (!pieceId) return;
  element.addEventListener("mouseenter", () => showPieceInspector(pieceId));
  element.addEventListener("mouseleave", hidePieceInspector);
  element.addEventListener("focus", () => showPieceInspector(pieceId));
  element.addEventListener("blur", hidePieceInspector);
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
  $("span", pill).textContent = connected
    ? t("connection.connected")
    : t("connection.reconnecting");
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
  element.classList.toggle("portrait--compact", compact);
  const displayBot = localizedBot(agent, state.locale);
  element.innerHTML += `<img class="portrait__single" src="${bot.avatarImage}" alt="${escapeHtml(displayBot.name)}">`;
}

function botCard(sourceBot) {
  const bot = localizedBot(sourceBot.id, state.locale);
  return `<button class="opponent-card${bot.id === state.selectedBotId ? " is-selected" : ""}"
      type="button" data-bot="${bot.id}" style="--accent:${bot.accent}">
    <span class="opponent-card__glow"></span>
    ${portraitHtml(bot.id)}
    <span class="opponent-card__text">
      <small>${escapeHtml(bot.title)}</small>
      <strong>${escapeHtml(bot.name)}</strong>
      <span class="opponent-card__difficulty" aria-label="${escapeHtml(t("bot.difficultyAria", { difficulty: bot.difficulty }))}">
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
  const sourceBot = BOT_BY_ID[state.selectedBotId];
  const bot = localizedBot(state.selectedBotId, state.locale);
  $("#opponentDetail").innerHTML = `
    ${portraitHtml(sourceBot.id)}
    <h3>${escapeHtml(bot.name)}</h3>
    <p class="detail-title">${escapeHtml(bot.title)}</p>
    <blockquote>“${escapeHtml(bot.line)}”</blockquote>
    <div class="detail-stats">
      <span>${escapeHtml(t("bot.difficulty"))}<b>${bot.difficulty} / 10</b></span>
      <span>${escapeHtml(t("bot.maxBet"))}<b>${bot.maxBet} ${escapeHtml(t("bot.wool"))}</b></span>
      <span>${escapeHtml(t("bot.board"))}<b>${state.boardMode === "standard" ? "2 × 2" : "2 × 3"}</b></span>
      <span>${escapeHtml(t("bot.target"))}<b>${escapeHtml(t("bot.twoRounds"))}</b></span>
    </div>
    <button class="primary-button" id="startPveButton" type="button">${escapeHtml(t("bot.play", { name: bot.name }))}</button>
  `;
  paintPortrait($(".portrait", $("#opponentDetail")), sourceBot.id, sourceBot.accent);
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
  state.cinematicVersion = -1;
  state.choiceAudioSignature = "";
  clearPendingPlacement();
  $("#pieceInspector").hidden = true;
  showScreen("game");
  audio.unlock();
  audio.setMusic("excited");
  audio.play("round_start_board", { volume: 0.45 });
  setTimeout(() => audio.play("round_start_text", { volume: 0.38 }), 260);
  renderGame();
  scheduleBotTurn();
}

function resetToLanding() {
  clearTimeout(state.aiTimer);
  clearTimeout(state.p2pAdvanceTimer);
  state.p2pAdvanceTimer = null;
  if (state.pvp) state.pvp.closing = true;
  if (state.pvp?.session) state.pvp.session.close();
  if (state.pvp?.role === "host" && state.pvp.roomId) {
    fetch(`/api/p2p/rooms/${state.pvp.roomId}/close`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token: state.pvp.token }),
      keepalive: true,
    }).catch(() => {});
  }
  state.pvp = null;
  state.game = null;
  state.snapshot = null;
  state.selectedChoiceUid = null;
  clearPendingPlacement();
  clearRoomCountdown();
  audio.stopAll();
  $("#pieceInspector").hidden = true;
  $("#connectionPill").hidden = true;
  $("#roomTimerBadge").hidden = true;
  $("#duelCinematic")?.remove();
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
  if (state.pendingPlacement) {
    return [{ side: state.pendingPlacement.side, index: state.pendingPlacement.index }];
  }
  const choice = state.snapshot.choices.find((entry) => entry.uid === state.selectedChoiceUid);
  return choice ? availableTilesFromSnapshot(state.snapshot, side, choice.pieceId) : [];
}

function clearPendingPlacement() {
  state.pendingPlacement = null;
  state.previewData = null;
  state.previewBoard = null;
  state.previewPlaying = false;
}

function updatePreviewButtons() {
  for (const button of $$("[data-preview-side]")) {
    const side = button.dataset.previewSide;
    const visible =
      side === state.viewerSide &&
      state.snapshot?.phase === "placing" &&
      state.snapshot?.currentPlayer === state.viewerSide;
    button.hidden = !visible;
    button.disabled = !state.pendingPlacement || state.previewPlaying;
    button.textContent = state.previewPlaying
      ? t("game.previewing")
      : state.previewBoard
        ? t("game.repreview")
        : t("game.preview");
  }
}

async function playPendingPreview() {
  if (!state.pendingPlacement || !state.previewData || state.previewPlaying) return;
  const pending = state.pendingPlacement;
  const preview = state.previewData;
  state.previewPlaying = true;
  updatePreviewButtons();
  state.previewBoard = preview.initialBoard;
  $("#gameScreen").classList.add("is-settling");
  renderGame();
  try {
    const completed = await animateBoardSteps(
      preview.initialBoard,
      preview.steps,
      () =>
        state.pendingPlacement?.choiceUid !== pending.choiceUid ||
        state.pendingPlacement?.side !== pending.side ||
        state.pendingPlacement?.index !== pending.index,
    );
    if (completed) state.previewBoard = preview.finalBoard;
  } finally {
    state.previewPlaying = false;
    $("#gameScreen").classList.remove("is-settling");
    updatePreviewButtons();
    if (state.pendingPlacement) renderGame();
  }
}

function visualPieceForTile(tile) {
  if (!tile) return null;
  if (tile.nullified) {
    return BASE_PIECE_BY_CATEGORY[tile.category];
  }
  return PIECE_BY_ID[tile.pieceId];
}

function tileHtml(side, index, tile, available) {
  const actionable = available.some((entry) => entry.side === side && entry.index === index);
  const displayPiece = localizedPiece(visualPieceForTile(tile), state.locale);
  const activeBlessing = localizedBlessing(
    tile && !tile.nullified && tile.blessing ? BLESSING[tile.blessing] : null,
    state.locale,
  );
  const displayCategory = displayPiece
    ? localizedCategory(displayPiece.category, state.locale)
    : null;
  const playerName = state.snapshot
    ? localizedPlayerName(state.snapshot, side)
    : side === "p1"
      ? "Lamb"
      : "Goat";
  const ariaLabel = t("board.label", {
    who: playerName,
    index: index + 1,
    piece: displayPiece?.name ?? t("board.empty"),
  });
  return `<button class="tile${actionable ? " is-actionable" : ""}"
      type="button" data-side="${side}" data-index="${index}" data-order="${index + 1}"
      ${tile?.uid ? `data-piece-uid="${escapeHtml(tile.uid)}"` : ""}
      ${tile?.pieceId ? `data-piece-id="${escapeHtml(tile.pieceId)}"` : ""}
      aria-label="${escapeHtml(ariaLabel)}">
    <img class="tile-pedestal" src="/assets/ui/tiles/FlockadeTilePedestal.png" alt="">
    ${
      displayPiece
        ? `<img class="tile-piece${tile.nullified ? " is-nullified" : ""}"
            src="${displayPiece.image}" alt="${escapeHtml(displayPiece.name)}">`
        : ""
    }
    ${
      displayPiece
        ? `<img class="tile-category" src="${displayCategory.icon}" alt="">`
        : ""
    }
    ${
      activeBlessing
        ? `<img class="tile-blessing" src="${activeBlessing.icon}" alt="${escapeHtml(activeBlessing.name)}">`
        : tile?.nullified && tile.blessing
          ? `<img class="tile-blessing is-nullified" src="${BLESSING[tile.blessing].icon}" alt="${escapeHtml(t("blessing.nullified"))}">`
          : ""
    }
  </button>`;
}

function renderBoard(side, available, boardState = state.snapshot.board) {
  const boardElement = $(`#${side}Board`);
  const mode = state.snapshot.mode;
  boardElement.dataset.mode = mode;
  boardElement.setAttribute(
    "aria-label",
    t("game.boardAria", { side: side === "p1" ? "1P" : "2P" }),
  );
  boardElement.innerHTML = tileDisplayOrder(side, mode)
    .map((index) => tileHtml(side, index, boardState[side][index], available))
    .join("");
  for (const tile of $$(".tile", boardElement)) {
    tile.addEventListener("click", () => handleTileClick(tile.dataset.side, Number(tile.dataset.index)));
    bindPieceInspector(tile, tile.dataset.pieceId);
    if (
      state.pendingPlacement?.side === side &&
      state.pendingPlacement?.index === Number(tile.dataset.index)
    ) {
      tile.classList.add("is-pending-target");
    }
  }
}

function capturePieceRects() {
  return new Map(
    $$(".tile[data-piece-uid]").map((tile) => [
      tile.dataset.pieceUid,
      $(".tile-piece", tile)?.getBoundingClientRect() ?? tile.getBoundingClientRect(),
    ]),
  );
}

async function animateBoardSteps(initialBoard, steps, shouldCancel) {
  renderBoard("p1", [], initialBoard);
  renderBoard("p2", [], initialBoard);
  await wait(720);

  for (const step of steps) {
    if (shouldCancel()) return false;
    const before = capturePieceRects();
    renderBoard("p1", [], step.boardAfter);
    renderBoard("p2", [], step.boardAfter);
    const animations = [];
    for (const tile of $$(".tile[data-piece-uid]")) {
      const previous = before.get(tile.dataset.pieceUid);
      if (!previous) continue;
      const piece = $(".tile-piece", tile);
      if (!piece) continue;
      const current = piece.getBoundingClientRect();
      const dx = previous.left - current.left;
      const dy = previous.top - current.top;
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) continue;
      animations.push(
        piece.animate(
          [
            { transform: `translate(${dx}px, ${dy}px)`, zIndex: 12 },
            { transform: "translate(0, 0)", zIndex: 12 },
          ],
          {
            duration: 1520,
            easing: "cubic-bezier(0.2, 0.78, 0.26, 1)",
            fill: "both",
          },
        ),
      );
    }
    if (step.type === "column-shift") {
      audio.play(
        step.blessing === "risen"
          ? "piece_blessing_risen_activate"
          : "piece_blessing_fallen_activate",
        { volume: 0.52 },
      );
      const shifted = $(`.tile[data-side="${step.side}"][data-index="${step.index}"]`);
      shifted?.classList.add("is-settlement-focus");
    } else if (step.type === "transform") {
      audio.play("piece_transform", { volume: 0.52 });
      const transformed = $(`.tile[data-side="${step.side}"][data-index="${step.index}"]`);
      transformed?.classList.add("is-settlement-focus");
      const transformedPiece = transformed ? $(".tile-piece", transformed) : null;
      if (transformedPiece) {
        animations.push(
          transformedPiece.animate(
            [
              { transform: "scale(0.74)", opacity: 0.45 },
              { transform: "scale(1.08)", opacity: 1 },
              { transform: "scale(1)", opacity: 1 },
            ],
            { duration: 1240, easing: "ease-out", fill: "both" },
          ),
        );
      }
    } else if (step.type === "move") {
      audio.play("piece_move", { volume: 0.52 });
    }
    await Promise.all(animations.map((animation) => animation.finished.catch(() => {})));
    await wait(720);
  }
  return true;
}

async function playBoardSettlement(snapshot, version) {
  const settlement = snapshot.settlement;
  if (!settlement?.steps?.length) return;
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
  $("#gameScreen").classList.add("is-settling");
  $("#p1Points").textContent = "0";
  $("#p2Points").textContent = "0";
  try {
    await animateBoardSteps(
      settlement.initialBoard,
      settlement.steps,
      () => state.snapshot?.version !== version,
    );
  } finally {
    if (state.snapshot?.version === version) {
      renderBoard("p1", []);
      renderBoard("p2", []);
    }
    $("#gameScreen").classList.remove("is-settling");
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
  const displayName = localizedPlayerName(state.snapshot, side);
  $(`#${side}Name`).textContent = displayName;
  $(`#${side}Role`).textContent = localizedPlayerRole(state.snapshot, side);
  $(`#${side}Points`).textContent = state.snapshot.points[side];
  $(`#${side}Victories`).setAttribute("aria-label", t("victory.aria"));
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
        ? t("player.you")
        : t("player.keyboard")
      : player.isBot
        ? t("player.bot", {
            title:
              localizedBot(player.botId, state.locale)?.title ??
              t("player.defaultBotTitle"),
            difficulty: player.difficulty,
          })
        : t("player.pvp");
}

function choiceCard(choice) {
  const piece = localizedPiece(PIECE_BY_ID[choice.pieceId], state.locale);
  const blessing = localizedBlessing(
    piece.blessing ? BLESSING[piece.blessing] : null,
    state.locale,
  );
  const category = localizedCategory(piece.category, state.locale);
  return `<button class="piece-choice${choice.uid === state.selectedChoiceUid ? " is-selected" : ""}"
      type="button" data-choice="${choice.uid}" data-piece-id="${escapeHtml(choice.pieceId)}"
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
    <img class="piece-choice__category" src="${category.icon}" alt="">
  </button>`;
}

function renderChoices() {
  const canChoose = isHumanTurn();
  $("#bagCount").textContent = state.snapshot.bagCount;
  const cards = $("#choiceCards");
  if (canChoose && state.snapshot.choices.length > 0) {
    $("#choiceEyebrow").textContent = t("game.handEyebrow");
    $("#choiceTitle").textContent = state.selectedChoiceUid
      ? state.pendingPlacement
        ? t("game.confirmOrPreview")
        : t("game.chooseTarget")
      : t("game.choosePiece");
    cards.innerHTML = state.snapshot.choices.map(choiceCard).join("");
    const signature = state.snapshot.choices.map((choice) => choice.uid).join(",");
    if (signature && signature !== state.choiceAudioSignature) {
      audio.play("pieces_appear", { volume: 0.42 });
      state.choiceAudioSignature = signature;
    }
    for (const button of $$(".piece-choice", cards)) {
      bindPieceInspector(button, button.dataset.pieceId);
      button.addEventListener("click", () => {
        clearPendingPlacement();
        state.selectedChoiceUid = button.dataset.choice;
        renderGame();
        requestAnimationFrame(() => $(".tile.is-actionable")?.focus());
      });
    }
    return;
  }

  $("#choiceEyebrow").textContent = t("game.currentPhaseEyebrow");
  if (state.snapshot.phase === "duel" || state.snapshot.phase === "round-result") {
    $("#choiceTitle").textContent = t("game.fateDuel");
    cards.innerHTML = `<div class="choice-empty">${escapeHtml(t("game.settling"))}</div>`;
  } else if (state.snapshot.phase === "game-over") {
    $("#choiceTitle").textContent = t("game.ended");
    cards.innerHTML = `<div class="choice-empty">${escapeHtml(
      describeGameResult(state.snapshot, state.viewerSide, state.locale),
    )}</div>`;
  } else {
    const currentName =
      localizedPlayerName(state.snapshot, state.snapshot.currentPlayer) ||
      t("relation.unknown");
    $("#choiceTitle").textContent = t("game.waitingFor", { name: currentName });
    cards.innerHTML = `<div class="choice-empty">${escapeHtml(
      t("game.thinking", { name: currentName }),
    )}</div>`;
  }
}

function eventLogHtml() {
  const recent = state.snapshot.events.slice(-4);
  if (recent.length === 0) {
    return `<p>${escapeHtml(t("game.initialLog"))}</p>`;
  }
  return recent
    .map((event) => {
      if (event.type === "placed") {
        const piece = localizedPiece(PIECE_BY_ID[event.pieceId], state.locale);
        const player = localizedPlayerName(state.snapshot, event.player);
        return `<p><b>${escapeHtml(player)}</b> ${escapeHtml(
          t("log.placed", {
            player: "",
            piece: piece?.name ?? t("board.empty"),
          }).trim(),
        )}</p>`;
      }
      if (event.type === "duel") {
        const left = localizedPlayerName(state.snapshot, "p1");
        const right = localizedPlayerName(state.snapshot, "p2");
        return `<p>${escapeHtml(left)} ${event.points.p1} : ${event.points.p2} ${escapeHtml(right)}</p>`;
      }
      if (event.type === "nullify") {
        return `<p>${escapeHtml(t("log.nullify"))}</p>`;
      }
      if (event.type === "effect") {
        const piece = localizedPiece(PIECE_BY_ID[event.pieceId], state.locale);
        const text =
          event.blessing === "risen"
            ? t("log.risen", { piece: piece?.name ?? "" })
            : event.blessing === "fallen"
              ? t("log.fallen", { piece: piece?.name ?? "" })
              : event.blessing === "mercenary"
                ? t("log.mercenary", { piece: piece?.name ?? "" })
                : event.blessing === "tricksterShepherd"
                  ? t("log.reversed")
                  : state.locale === "en"
                    ? ""
                    : event.text;
        return text ? `<p>${escapeHtml(text)}。</p>` : "";
      }
      if (event.type === "round-result") {
        return `<p><b>${escapeHtml(t("log.roundEnd", { round: event.round }))}</b></p>`;
      }
      if (event.type === "turn-skipped") {
        return `<p>${escapeHtml(
          t("log.skipped", {
            name: localizedPlayerName(state.snapshot, event.player),
          }),
        )}</p>`;
      }
      return "";
    })
    .join("");
}

function renderTurnMeta() {
  const snapshot = state.snapshot;
  const playerName = localizedPlayerName(snapshot, snapshot.currentPlayer);
  $("#matchEyebrow").textContent = t(
    state.pvp ? "game.matchPvp" : "game.matchPve",
  );
  $("#matchTitle").textContent =
    snapshot.phase === "game-over"
      ? t("phase.gameOver")
      : t("phase.round", { round: snapshot.round });
  $("#matchScore").innerHTML = `<span>${escapeHtml(localizedPlayerName(snapshot, "p1"))}</span>
    <b>${snapshot.victories.p1}</b><i>:</i><b>${snapshot.victories.p2}</b>
    <span>${escapeHtml(localizedPlayerName(snapshot, "p2"))}</span>`;
  $("#roundCounter").innerHTML = `${escapeHtml(
    t(snapshot.mode === "hard" ? "phase.hard" : "phase.standard"),
  )}<br>${escapeHtml(t("phase.bag", { count: snapshot.bagCount }))}`;
  const duelCount = snapshot.mode === "hard" ? 6 : 4;
  $("#orderChip").textContent = t("game.order", {
    order: Array.from({ length: duelCount }, (_, index) => index + 1).join(" → "),
  });
  if (snapshot.phase === "placing") {
    const isYou = snapshot.currentPlayer === state.viewerSide;
    $("#turnBanner").innerHTML = `${escapeHtml(t("turn.yours", { name: playerName }))}
      <small>${escapeHtml(
        isYou
          ? state.selectedChoiceUid
            ? t("turn.chooseTarget")
            : t("turn.choosePiece")
          : t("turn.wait"),
      )}</small>`;
  } else if (snapshot.phase === "round-result") {
    $("#turnBanner").innerHTML = `${escapeHtml(t("turn.roundSettled"))}
      <small>${escapeHtml(t("turn.openReport"))}</small>`;
  } else if (snapshot.phase === "game-over") {
    $("#turnBanner").innerHTML = `${escapeHtml(
      describeGameResult(snapshot, state.viewerSide, state.locale),
    )}
      <small>${escapeHtml(
        snapshot.matchWinner === "draw" ? t("turn.draw") : t("turn.silent"),
      )}</small>`;
  } else {
    $("#turnBanner").innerHTML = `${escapeHtml(t("turn.duel"))}
      <small>${escapeHtml(t("turn.blessings"))}</small>`;
  }
  $("#roundLog").innerHTML = eventLogHtml();
}

function renderGame() {
  if (!state.snapshot) return;
  if (
    state.snapshot.phase !== "placing" ||
    state.snapshot.currentPlayer !== state.viewerSide
  ) {
    clearPendingPlacement();
  }
  const available = currentAvailableTiles();
  const displayBoard = state.previewBoard ?? state.snapshot.board;
  renderPlayer("p1");
  renderPlayer("p2");
  renderBoard("p1", available, displayBoard);
  renderBoard("p2", available, displayBoard);
  renderChoices();
  renderTurnMeta();
  updatePreviewButtons();
  updateMusicForSnapshot(state.snapshot);
  maybeShowResult();
}

async function handleTileClick(side, index) {
  if (state.previewPlaying) {
    toast(t("preview.playing"));
    return;
  }
  if (!isHumanTurn() || !state.selectedChoiceUid) {
    if (isHumanTurn()) toast(t("preview.chooseFirst"));
    return;
  }
  const selectedChoice = state.snapshot.choices.find(
    (choice) => choice.uid === state.selectedChoiceUid,
  );
  const selectedPiece = selectedChoice ? PIECE_BY_ID[selectedChoice.pieceId] : null;
  if (!selectedPiece) return;
  const wasConfirming =
    state.pendingPlacement?.side === side &&
    state.pendingPlacement?.index === index;
  if (state.pendingPlacement) {
    if (
      state.pendingPlacement.side !== side ||
      state.pendingPlacement.index !== index
    ) {
      toast(t("preview.confirmOriginal"));
      return;
    }
    clearPendingPlacement();
  }
  const target = currentAvailableTiles().find(
    (entry) => entry.side === side && entry.index === index,
  );
  if (!target) {
    toast(PIECE_BY_ID[state.snapshot.choices.find((c) => c.uid === state.selectedChoiceUid)?.pieceId]?.blessing === "scout"
      ? t("preview.scoutTarget")
      : t("preview.emptyTarget"));
    return;
  }
  if (isMovementPiece(selectedPiece) && !wasConfirming) {
    const preview = buildMovementPreview(
      state.snapshot,
      { side, index },
      selectedPiece,
    );
    state.pendingPlacement = {
      choiceUid: state.selectedChoiceUid,
      side,
      index,
      pieceId: selectedPiece.id,
    };
    state.previewData = preview;
    state.previewBoard = preview.initialBoard;
    renderGame();
    toast(t("preview.marked"));
    return;
  }
  const choiceUid = state.selectedChoiceUid;
  audio.play("piece_place", { volume: 0.58 });
  state.selectedChoiceUid = null;
  state.pendingAction = true;
  let localActionCompleted = false;
  try {
    if (state.pvp) {
      await sendPvpAction({ type: "place", choiceUid, tileSide: side, index });
      localActionCompleted = state.pvp.role === "host";
    } else {
      state.game.place("p1", choiceUid, side, index);
      state.snapshot = state.game.snapshotFor("p1");
      localActionCompleted = true;
    }
  } catch (error) {
    toast(localizedErrorMessage(error.message, state.locale) || t("error.place"), "error");
  } finally {
    state.pendingAction = false;
    if (localActionCompleted) {
      renderGame();
      scheduleBotTurn();
    }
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
      toast(t("error.bot"), "error");
    }
  }, 760 + Math.round(Math.random() * 420));
}

function resultSummary(snapshot) {
  const resolution = snapshot.lastResolution;
  if (!resolution) return "";
  if (resolution.winner === "draw") return t("result.bothRound");
  return t("result.summaryWin", {
    winner:
      resolution.winner === state.viewerSide
        ? t("result.you")
        : t("result.opponent"),
    p1: resolution.points.p1,
    p2: resolution.points.p2,
  });
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function cinematicImage(pieceId, stance = "normal") {
  const piece = PIECE_BY_ID[pieceId];
  if (!piece) return "";
  const suffixByVariant = {
    base: "",
    just: "Just",
    fallen: "Fallen",
    risen: "Risen",
    prize: "Prize",
    rotten: "Cursed",
    scout: "Scout",
    mercenary: "Mercenary",
    marked: "Marked",
    trickster: "Trickster",
    lone: "Lone",
    wandering: "Wandering",
    guardian: "Guardian",
    false: "False",
    golden: "Golden",
  };
  if (stance === "normal") return piece.image;
  if (stance === "attacking" && piece.category === "shepherd") return piece.image;
  if (stance === "flinching" && piece.id === "scribe-mercenary") {
    return "/assets/pieces/FlockadeScribeFlinching.png";
  }
  const stanceSuffix = stance === "attacking" ? "Attacking" : "Flinching";
  const category = piece.category[0].toUpperCase() + piece.category.slice(1);
  return `/assets/pieces/Flockade${category}${suffixByVariant[piece.variant] ?? ""}${stanceSuffix}.png`;
}

async function playDuelCinematic(snapshot, version) {
  const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  if (reducedMotion) return;
  $("#duelCinematic")?.remove();
  const overlay = document.createElement("div");
  overlay.id = "duelCinematic";
  overlay.className = "duel-cinematic";
  overlay.innerHTML = `
    <div class="cinematic-vignette"></div>
    <div class="cinematic-stage">
      <div class="cinematic-piece cinematic-piece--left"><img alt=""></div>
      <div class="cinematic-impact"></div>
      <i class="cinematic-beam"></i>
      <div class="cinematic-piece cinematic-piece--right"><img alt=""></div>
    </div>
    <p class="cinematic-caption"></p>
    <div class="cinematic-score">
      <span>${escapeHtml(localizedPlayerName(snapshot, "p1"))} <b>0</b></span>
      <i>:</i>
      <span><b>0</b> ${escapeHtml(localizedPlayerName(snapshot, "p2"))}</span>
    </div>
  `;
  $("#gameScreen").append(overlay);
  const leftImage = $(".cinematic-piece--left img", overlay);
  const rightImage = $(".cinematic-piece--right img", overlay);
  const caption = $(".cinematic-caption", overlay);
  const score = $$(".cinematic-score b", overlay);
  const duelEvents = snapshot.events.filter((event) => event.type === "duel");
  const imageUrls = new Set();
  for (const event of duelEvents) {
    for (const side of ["left", "right"]) {
      const pieceId = event[side].pieceId;
      imageUrls.add(cinematicImage(pieceId));
      imageUrls.add(cinematicImage(pieceId, "attacking"));
      imageUrls.add(cinematicImage(pieceId, "flinching"));
    }
  }
  await Promise.all(
    [...imageUrls].map(
      (src) =>
        new Promise((resolve) => {
          const image = new Image();
          image.onload = image.onerror = resolve;
          image.src = src;
        }),
    ),
  );
  if (state.snapshot?.version !== version) {
    overlay.remove();
    return;
  }

  try {
    audio.play("battle_phase_start_whoosh", { volume: 0.45 });
    setTimeout(() => audio.play("battle_phase_start_text", { volume: 0.4 }), 260);
    for (const event of duelEvents) {
      if (state.snapshot?.version !== version) return;
      const left = PIECE_BY_ID[event.left.pieceId];
      const right = PIECE_BY_ID[event.right.pieceId];
      leftImage.src = cinematicImage(event.left.pieceId);
      rightImage.src = cinematicImage(event.right.pieceId);
      score[0].textContent = event.points.p1;
      score[1].textContent = event.points.p2;
      $("#p1Points").textContent = event.points.p1;
      $("#p2Points").textContent = event.points.p2;
      caption.textContent = t("duel.caption", {
        index: event.index + 1,
        left: localizedPiece(left, state.locale).name,
        right: localizedPiece(right, state.locale).name,
      });
      overlay.dataset.result =
        event.left.result > 0 ? "left" : event.left.result < 0 ? "right" : "tie";
      audio.play("battle_duel_start", { volume: 0.48 });
      overlay.classList.remove("is-duel", "is-impact", "is-clash");
      void overlay.offsetWidth;
      overlay.classList.add("is-duel");
      await wait(840);
      leftImage.src = cinematicImage(
        event.left.pieceId,
        stanceForDuelResult(event.left.result, "left"),
      );
      rightImage.src = cinematicImage(
        event.right.pieceId,
        stanceForDuelResult(event.left.result, "right"),
      );
      const attackPiece =
        event.left.result < 0 ? right : left;
      audio.play(`battle_${attackPiece.category}_attack`, { volume: 0.62 });
      overlay.classList.add("is-clash", "is-impact");
      setTimeout(
        () => audio.play(`battle_${attackPiece.category}_impact`, { volume: 0.66 }),
        180,
      );
      await wait(960);
      overlay.classList.remove("is-impact");
      if (event.leftGain > 0) audio.play("point_gain_player_tick", { volume: 0.36 });
      if (event.rightGain > 0) audio.play("point_gain_opponent_tick", { volume: 0.36 });
      if (event.left.result > 0) {
        audio.play("battle_duel_result_player_victory", { volume: 0.34 });
      } else if (event.left.result < 0) {
        audio.play("battle_duel_result_opponent_victory", { volume: 0.34 });
      } else {
        audio.play("battle_duel_result_draw", { volume: 0.34 });
      }
      await wait(760);
    }
    overlay.classList.add("is-complete");
    await wait(260);
  } finally {
    overlay.remove();
  }
}

function showResultDialog(snapshot) {
  const resolution = snapshot.lastResolution;
  if (!resolution) return;
  const isMatchOver = snapshot.phase === "game-over";
  if (isMatchOver) {
    audio.stopMusic();
    audio.play(
      resolution.winner === "draw"
        ? "sting_draw"
        : resolution.winner === state.viewerSide
          ? "sting_win"
          : "sting_lose",
      { volume: 0.5 },
    );
  } else if (resolution.winner === "draw") {
    audio.play("battle_phase_end_draw", { volume: 0.42 });
  } else {
    audio.play(
      resolution.winner === state.viewerSide
        ? "battle_phase_end_player_victory"
        : "battle_phase_end_opponent_victory",
      { volume: 0.46 },
    );
  }
  $("#resultEyebrow").textContent = t(
    isMatchOver ? "result.eyebrowMatch" : "result.eyebrowRound",
  );
  $("#resultTitle").textContent = isMatchOver
    ? describeGameResult(snapshot, state.viewerSide, state.locale)
    : resolution.winner === "draw"
      ? t("result.roundDraw")
      : resolution.winner === state.viewerSide
        ? t("result.roundWin")
        : t("result.roundLoss");
  $("#resultScore").innerHTML = `<span>${escapeHtml(localizedPlayerName(snapshot, "p1"))}</span>
    <b>${resolution.points.p1}</b><span>:</span><b>${resolution.points.p2}</b>
    <span>${escapeHtml(localizedPlayerName(snapshot, "p2"))}</span>`;
  $("#resultCopy").textContent = isMatchOver
    ? t("result.finalScore", {
        p1: snapshot.victories.p1,
        p2: snapshot.victories.p2,
        draw: resolution.winner === "draw" ? t("result.finalDraw") : "",
      })
    : resultSummary(snapshot);
  const duelEvents = snapshot.events.filter((event) => event.type === "duel");
  $("#resultDuels").innerHTML = duelEvents
    .map((event) => {
      const left = localizedPiece(PIECE_BY_ID[event.left.pieceId], state.locale);
      const right = localizedPiece(PIECE_BY_ID[event.right.pieceId], state.locale);
      const outcome = event.left.result > 0 ? "left-win" : event.left.result < 0 ? "right-win" : "tie";
      return `<div class="result-duel result-duel--${outcome}" style="--delay:${event.index * 90}ms">
        <b>${escapeHtml(t("result.duel", { index: event.index + 1 }))}</b>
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
      ? t("result.returnMatch")
      : t("result.home")
    : state.pvp
      ? t("result.hide")
      : t("result.nextRound");
  if (!$("#resultDialog").open) $("#resultDialog").showModal();
}

async function maybeShowResult() {
  if (!state.snapshot) return;
  if (!["round-result", "game-over"].includes(state.snapshot.phase)) return;
  if (state.resultVersion === state.snapshot.version) return;
  if (state.cinematicVersion === state.snapshot.version) return;
  if (!state.snapshot.lastResolution) return;
  const version = state.snapshot.version;
  state.cinematicVersion = version;
  await playBoardSettlement(state.snapshot, version);
  if (state.snapshot?.version !== version) return;
  await playDuelCinematic(state.snapshot, version);
  if (state.snapshot?.version !== version) return;
  state.resultVersion = version;
  showResultDialog(state.snapshot);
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
  state.cinematicVersion = -1;
  state.choiceAudioSignature = "";
  clearPendingPlacement();
  $("#resultDialog").close();
  audio.setMusic("excited");
  audio.play("round_start_board", { volume: 0.42 });
  setTimeout(() => audio.play("round_start_text", { volume: 0.36 }), 260);
  renderGame();
  scheduleBotTurn();
}

function openCodex() {
  $("#codexTitle").textContent = t("codex.count", { count: PIECES.length });
  renderCodex();
  $("#codexDialog").showModal();
}

function renderCodex() {
  const query = state.codexQuery.trim().toLowerCase();
  const pieces = PIECES.filter((piece) => {
    const displayPiece = localizedPiece(piece, state.locale);
    const displayBlessing = localizedBlessing(
      piece.blessing ? BLESSING[piece.blessing] : null,
      state.locale,
    );
    const categoryMatch =
      state.codexFilter === "all" || piece.category === state.codexFilter;
    const text = `${displayPiece.name} ${displayPiece.title} ${displayPiece.description} ${
      displayBlessing?.name ?? ""
    }`.toLowerCase();
    return categoryMatch && (!query || text.includes(query));
  });
  $("#codexGrid").innerHTML = pieces
    .map((piece) => {
      const displayPiece = localizedPiece(piece, state.locale);
      const blessing = localizedBlessing(
        piece.blessing ? BLESSING[piece.blessing] : null,
        state.locale,
      );
      const category = localizedCategory(piece.category, state.locale);
      return `<article class="codex-item">
        <img src="${displayPiece.image}" alt="">
        <div>
          <small>${escapeHtml(category.fullName)}${blessing ? ` · ${escapeHtml(blessing.name)}` : ""}</small>
          <h3>${escapeHtml(displayPiece.name)}</h3>
          <p>${escapeHtml(displayPiece.description)}</p>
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
  if (!response.ok) {
    throw new Error(
      localizedErrorMessage(body.error, state.locale) ||
        `${t("pvp.requestFailed")} (${response.status})`,
    );
  }
  return body;
}

async function createPvpRoom() {
  const button = $("#createRoomButton");
  const hostName = $("#hostName").value.trim() || "Lamb";
  button.disabled = true;
  button.textContent = t("pvp.creating");
  try {
    const data = await fetchJson("/api/p2p/rooms", {
      method: "POST",
      body: JSON.stringify({ mode: state.pvpMode, name: hostName }),
    });
    sessionStorage.setItem(`flockade-token-${data.roomId}`, data.token);
    sessionStorage.setItem(`flockade-name-${data.roomId}`, hostName);
    $("#pvpDialog").close();
    enterPvpRoom(data);
    const url = new URL(location.href);
    url.searchParams.set("room", data.roomId);
    url.searchParams.set("key", data.inviteKey);
    history.replaceState({}, "", url);
    showRoomDialog(data.roomId, data.side, data.shareBase);
    connectRoomEvents();
  } catch (error) {
    toast(error.message, "error");
  } finally {
    button.disabled = false;
    button.textContent = t("pvp.create");
  }
}

function enterPvpRoom(data) {
  state.pvp = {
    roomId: data.roomId,
    token: data.token,
    inviteKey: data.inviteKey ?? null,
    side: data.side,
    shareBase: data.shareBase || location.origin,
    lanUrls: data.lanUrls || [],
    mode: data.mode || "standard",
    role: data.side === "p1" ? "host" : "guest",
    iceServers: data.iceServers || [],
    players: data.players || null,
    session: null,
    snapshot: null,
    closeAt: data.closeAt ?? null,
    connected: false,
  };
  $("#connectionPill").hidden = false;
  $("#roomTimerBadge").hidden = true;
  setConnection(false);
}

function showRoomDialog(roomId, side, shareBase = location.origin) {
  const bases = [
    shareBase,
    ...(state.pvp?.lanUrls || []),
  ]
    .filter(Boolean)
    .map((base) => base.replace(/\/+$/, ""))
    .filter((base, index, values) => values.indexOf(base) === index);
  const urlFor = (base) => {
    const url = new URL(`${base}/`);
    url.searchParams.set("room", roomId);
    if (state.pvp?.inviteKey) url.searchParams.set("key", state.pvp.inviteKey);
    return url.toString();
  };
  const url = urlFor(bases[0] || location.origin);
  $("#roomCode").textContent = roomId;
  $("#shareUrl").value = url;
  $("#roomTitle").textContent =
    side === "p1" ? t("room.waitHost") : t("room.waitGuest");
  $("#roomMessage").textContent = t("room.copyDetailed");
  $("#countdownPanel").hidden = false;
  const alternatives = $("#shareAlternatives");
  alternatives.innerHTML = bases
    .map(
      (base, index) => `<button class="${index === 0 ? "is-active" : ""}" type="button"
        data-share-base="${escapeHtml(base)}">${escapeHtml(base.replace(/^https?:\/\//, ""))}</button>`,
    )
    .join("");
  alternatives.hidden = bases.length < 2;
  for (const button of $$("[data-share-base]", alternatives)) {
    button.addEventListener("click", () => {
      $("#shareUrl").value = urlFor(button.dataset.shareBase);
      for (const option of $$("[data-share-base]", alternatives)) {
        option.classList.toggle("is-active", option === button);
      }
    });
  }
  if (!$("#roomDialog").open) $("#roomDialog").showModal();
}

function connectRoomEvents() {
  if (!state.pvp) return;
  state.pvp.session?.close();
  const session = new P2PSession({
    roomId: state.pvp.roomId,
    token: state.pvp.token,
    role: state.pvp.role,
    iceServers: state.pvp.iceServers,
    onRoom: handleP2PRoomPayload,
    onOpen: startP2PSession,
    onMessage: handleP2PMessage,
    onClose: handleP2PDisconnect,
    onError: (error) => {
      if (!state.pvp || error.message === "Signaling connection interrupted") return;
      console.error(error);
    },
  });
  state.pvp.session = session;
  session.connect().catch((error) => {
    state.pvp.connected = false;
    setConnection(false);
    toast(localizedErrorMessage(error.message, state.locale), "error");
  });
}

function p2pPlayerName(side, fallback) {
  return state.pvp?.players?.[side]?.name || fallback;
}

function handleP2PRoomPayload(room) {
  if (!state.pvp || state.pvp.closing) return;
  state.pvp.closeAt = room.closeAt;
  state.pvp.players = room.players;
  renderRoomPlayers(room.players);

  if (room.status === "closed") {
    state.pvp.closedByServer = true;
    clearRoomCountdown();
    $("#roomTitle").textContent = t("room.closed");
    $("#roomMessage").textContent =
      room.closedReason === "timer"
        ? t("room.closedTimer")
        : t("room.closedOther");
    $("#countdownPanel").hidden = true;
    $("#roomCode").textContent = room.roomId;
    if (!$("#roomDialog").open) $("#roomDialog").showModal();
    $("#resultDialog").open && $("#resultDialog").close();
    return;
  }

  if (!state.snapshot) {
    showRoomDialog(room.roomId, state.pvp.side, state.pvp.shareBase);
    if (room.connectedCount === 2) {
      $("#roomMessage").textContent = t("room.connecting");
    }
    if (room.closeAt) scheduleRoomCountdown();
  }
}

function startP2PSession() {
  if (!state.pvp) return;
  state.pvp.connected = true;
  setConnection(true);
  clearRoomCountdown();
  $("#roomTimerBadge").hidden = true;
  if (state.pvp.role === "guest") {
    $("#roomMessage").textContent = t("room.connecting");
    return;
  }

  const game = new FlockadeGame({
    mode: state.pvp.mode,
    players: {
      p1: {
        id: "p1",
        name: p2pPlayerName("p1", "Lamb"),
        avatar: "lamb",
      },
      p2: {
        id: "p2",
        name: p2pPlayerName("p2", "Goat"),
        avatar: "goat",
      },
    },
  });
  game.start();
  state.game = game;
  state.viewerSide = "p1";
  state.selectedChoiceUid = null;
  state.resultVersion = -1;
  state.cinematicVersion = -1;
  state.choiceAudioSignature = "";
  clearPendingPlacement();
  showScreen("game");
  if ($("#roomDialog").open) $("#roomDialog").close();
  $("#pieceInspector").hidden = true;
  audio.unlock();
  audio.setMusic("excited");
  audio.play("round_start_board", { volume: 0.45 });
  setTimeout(() => audio.play("round_start_text", { volume: 0.38 }), 260);
  syncP2PHostSnapshot();
}

function syncP2PHostSnapshot() {
  if (state.pvp?.role !== "host" || !state.game) return;
  state.snapshot = state.game.snapshotFor("p1");
  state.pvp.snapshot = state.snapshot;
  renderGame();
  state.pvp.session?.send({
    type: "snapshot",
    snapshot: state.game.snapshotFor("p2"),
  });
  scheduleP2PAutoAdvance();
}

function applyP2PSnapshot(snapshot) {
  if (state.pvp?.role !== "guest" || !snapshot) return;
  const previous = state.pvp.snapshot;
  const roundChanged = previous && snapshot.round > previous.round;
  state.pvp.snapshot = snapshot;
  state.snapshot = snapshot;
  state.viewerSide = "p2";
  if (snapshot.phase === "placing" && $("#resultDialog").open) {
    $("#resultDialog").close();
  }
  showScreen("game");
  if ($("#roomDialog").open) $("#roomDialog").close();
  if (roundChanged) {
    audio.play("round_start_board", { volume: 0.42 });
    setTimeout(() => audio.play("round_start_text", { volume: 0.36 }), 260);
  }
  renderGame();
}

function handleP2PMessage(message) {
  if (!state.pvp) return;
  if (message?.type === "snapshot" && state.pvp.role === "guest") {
    applyP2PSnapshot(message.snapshot);
    return;
  }
  if (message?.type === "error" && state.pvp.role === "guest") {
    state.pendingAction = false;
    toast(localizedErrorMessage(message.message, state.locale), "error");
    renderGame();
    return;
  }
  if (message?.type !== "action" || state.pvp.role !== "host" || !state.game) {
    return;
  }
  try {
    if (message.action?.type === "place") {
      state.game.place(
        "p2",
        message.action.choiceUid,
        message.action.tileSide,
        Number(message.action.index),
      );
    } else if (message.action?.type === "forfeit") {
      state.game.forfeit("p2");
    } else {
      throw new Error("未知操作。");
    }
    syncP2PHostSnapshot();
  } catch (error) {
    state.pvp.session?.send({
      type: "error",
      message: error.message || t("error.place"),
    });
  }
}

function scheduleP2PAutoAdvance() {
  clearTimeout(state.p2pAdvanceTimer);
  state.p2pAdvanceTimer = null;
  if (
    state.pvp?.role !== "host" ||
    !state.pvp.connected ||
    state.game?.phase !== "round-result"
  ) {
    return;
  }
  state.p2pAdvanceTimer = setTimeout(() => {
    if (
      state.pvp?.role !== "host" ||
      !state.pvp.connected ||
      state.game?.phase !== "round-result"
    ) {
      return;
    }
    state.game.advanceRound();
    if ($("#resultDialog").open) $("#resultDialog").close();
    audio.setMusic("excited");
    audio.play("round_start_board", { volume: 0.42 });
    setTimeout(() => audio.play("round_start_text", { volume: 0.36 }), 260);
    syncP2PHostSnapshot();
  }, 32000);
}

function handleP2PDisconnect() {
  if (!state.pvp || state.pvp.closing) return;
  state.pvp.connected = false;
  clearTimeout(state.p2pAdvanceTimer);
  state.p2pAdvanceTimer = null;
  setConnection(false);
  if (state.pvp.closedByServer) return;
  if (state.snapshot) {
    showRoomDialog(state.pvp.roomId, state.pvp.side, state.pvp.shareBase);
    $("#roomMessage").textContent = t("room.peerDisconnected");
  }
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
        <span>${side.toUpperCase()} · <b>${player ? escapeHtml(player.name) : escapeHtml(t("room.emptySeat"))}</b></span>
      </div>`;
    })
    .join("");
}

async function sendPvpAction(action) {
  if (!state.pvp) return;
  try {
    if (state.pvp.role === "host") {
      if (!state.game) throw new Error(t("room.peerDisconnected"));
      if (action.type === "place") {
        state.game.place("p1", action.choiceUid, action.tileSide, action.index);
      } else if (action.type === "forfeit") {
        state.game.forfeit("p1");
      } else {
        throw new Error(t("error.place"));
      }
      syncP2PHostSnapshot();
    } else if (!state.pvp.session?.send({ type: "action", action })) {
      throw new Error(t("room.peerDisconnected"));
    }
  } catch (error) {
    state.pendingAction = false;
    toast(localizedErrorMessage(error.message, state.locale), "error");
    renderGame();
  }
}

async function autoJoinRoom(roomId) {
  const key = `flockade-token-${roomId}`;
  const token = sessionStorage.getItem(key);
  const inviteKey = new URLSearchParams(location.search).get("key");
  const name =
    sessionStorage.getItem(`flockade-name-${roomId}`) || (token ? "Lamb" : "Goat");
  $("#roomTitle").textContent = t("room.joining");
  $("#roomMessage").textContent = t("room.joiningCopy");
  $("#countdownPanel").hidden = true;
  $("#roomCode").textContent = roomId;
  if (!$("#roomDialog").open) $("#roomDialog").showModal();
  try {
    const data = await fetchJson(`/api/p2p/rooms/${encodeURIComponent(roomId)}/join`, {
      method: "POST",
      body: JSON.stringify({ token, name, key: inviteKey }),
    });
    sessionStorage.setItem(key, data.token);
    enterPvpRoom(data);
    showRoomDialog(data.roomId, data.side, data.shareBase);
    connectRoomEvents();
  } catch (error) {
    $("#roomTitle").textContent = t("room.cannotJoin");
    $("#roomMessage").textContent = error.message;
    $("#countdownPanel").hidden = true;
    toast(error.message, "error");
  }
}

async function closeRoomFromWaiting() {
  if (!state.pvp) return;
  try {
    await fetchJson(`/api/p2p/rooms/${state.pvp.roomId}/close`, {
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
  $("#copyLinkButton").textContent = t("room.copied");
  toast(t("invite.copied"));
  setTimeout(() => {
    $("#copyLinkButton").textContent = t("room.copyButton");
  }, 1500);
}

function bindEvents() {
  $("#languageSelect").addEventListener("change", (event) => {
    applyLanguage(event.target.value);
  });
  const unlockAudio = () => {
    audio.unlock();
    updateAudioButton();
    updateMusicForSnapshot(state.snapshot);
  };
  document.addEventListener("pointerdown", unlockAudio, {
    once: true,
    capture: true,
  });
  document.addEventListener("keydown", unlockAudio, {
    once: true,
    capture: true,
  });
  $("#brandButton").addEventListener("click", resetToLanding);
  $("#pveButton").addEventListener("click", () => {
    renderOpponentScreen();
    showScreen("opponents");
  });
  $("#opponentBackButton").addEventListener("click", () => showScreen("landing"));
  $("#pvpButton").addEventListener("click", () => {
    audio.play("open_menu", { volume: 0.35 });
    $("#pvpDialog").showModal();
  });
  $("#rulesButton").addEventListener("click", () => {
    audio.play("open_menu", { volume: 0.35 });
    $("#rulesDialog").showModal();
  });
  $("#rulesCloseButton").addEventListener("click", () => $("#rulesDialog").close());
  $("#codexButton").addEventListener("click", openCodex);
  $("#codexCloseButton").addEventListener("click", () => $("#codexDialog").close());
  $("#createRoomButton").addEventListener("click", createPvpRoom);
  $("#copyLinkButton").addEventListener("click", copyInvite);
  $("#cancelRoomButton").addEventListener("click", closeRoomFromWaiting);
  $("#resultContinueButton").addEventListener("click", advanceAfterResult);
  $("#leaveMatchButton").addEventListener("click", resetToLanding);
  for (const button of $$("[data-preview-side]")) {
    button.addEventListener("click", playPendingPreview);
  }
  $("#audioButton").addEventListener("click", () => {
    audio.unlock();
    const enabled = audio.toggle();
    updateAudioButton();
    if (enabled) updateMusicForSnapshot(state.snapshot);
  });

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
    if (event.key === "Escape" && state.pendingPlacement) {
      clearPendingPlacement();
      renderGame();
    }
  });
}

function setupGamepadNavigation() {
  let lastInput = 0;
  let lastButton = false;
  const focusable = () =>
    $$(
      "button:not(:disabled), input:not(:disabled), select:not(:disabled), [tabindex='0']",
      document,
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
  const changeSelect = (direction) => {
    const select = document.activeElement;
    if (!(select instanceof HTMLSelectElement)) return false;
    const delta = direction === "left" ? -1 : 1;
    select.selectedIndex =
      (select.selectedIndex + delta + select.options.length) % select.options.length;
    select.dispatchEvent(new Event("change", { bubbles: true }));
    return true;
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
        if (!changeSelect("left")) moveFocus("left");
        lastInput = performance.now();
      } else if (pad.buttons[15]?.pressed) {
        if (!changeSelect("right")) moveFocus("right");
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
  applyLanguage(state.locale, { persist: false });
  bindEvents();
  setupGamepadNavigation();
  const room = new URLSearchParams(location.search).get("room");
  if (room) await autoJoinRoom(room);
}

boot();
