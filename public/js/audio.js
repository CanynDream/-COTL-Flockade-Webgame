const PREFIX = "sfx_ui_flockade_minigame_";

function variants(name, indexes) {
  return indexes.map((index) => `${PREFIX}${name}_${String(index).padStart(2, "0")}.wav`);
}

export const SFX = Object.freeze({
  bag_open: [`${PREFIX}bag_open.wav`],
  bag_close: [`${PREFIX}bag_close.wav`],
  pieces_appear: variants("pieces_appear", [1, 2, 3]),
  pieces_hide: variants("pieces_hide", [1, 2, 3]),
  piece_place: variants("piece_place", [1, 2, 3]),
  piece_move: variants("piece_move", [1, 2, 3]),
  piece_transform: variants("piece_transform", [1, 2, 3]),
  battle_duel_start: variants("battle_duel_start", [1, 2, 3]),
  battle_duel_end: [`${PREFIX}battle_duel_end_01.wav`],
  battle_duel_lines_highlight: variants("battle_duel_lines_highlight", [1, 2, 3]),
  battle_sword_attack: variants("battle_sword_attack", [1, 2, 3]),
  battle_sword_impact: variants("battle_sword_impact", [1, 2, 3]),
  battle_shield_attack: variants("battle_shield_attack", [1, 2, 3]),
  battle_shield_impact: variants("battle_shield_impact", [1, 2, 3]),
  battle_scribe_attack: variants("battle_scribe_attack", [1, 2, 3]),
  battle_scribe_impact: variants("battle_scribe_impact", [1, 2, 3]),
  battle_shepherd_attack: variants("battle_shepherd_attack", [1, 2, 3]),
  battle_shepherd_impact: variants("battle_shepherd_impact", [1, 2, 3]),
  battle_duel_result_player_victory: variants(
    "battle_duel_result_player_victory",
    [1, 2, 3],
  ),
  battle_duel_result_opponent_victory: variants(
    "battle_duel_result_opponent_victory",
    [1, 2, 3],
  ),
  battle_duel_result_draw: variants("battle_point_draw", [1, 2, 3]),
  round_start_board: variants("round_start_board", [1, 2]),
  round_start_text: [`${PREFIX}round_start_text.wav`],
  round_start_whoosh: [`${PREFIX}round_start_whoosh.wav`],
  battle_phase_start_text: [`${PREFIX}battle_phase_start_text.wav`],
  battle_phase_start_whoosh: [`${PREFIX}battle_phase_start_whoosh.wav`],
  battle_phase_end_player_victory: [
    `${PREFIX}battle_phase_end_player_victory.wav`,
  ],
  battle_phase_end_opponent_victory: [
    `${PREFIX}battle_phase_end_opponent_victory.wav`,
  ],
  battle_phase_end_draw: variants("battle_point_draw", [1, 2, 3]),
  point_gain_player_tick: [`${PREFIX}battle_point_gain_player.wav`],
  point_gain_opponent_tick: [`${PREFIX}battle_point_gain_opponent.wav`],
  point_loss: [`${PREFIX}battle_point_loss.wav`],
  piece_blessing_activate: variants("piece_blessing_activate", [1, 2, 3]),
  piece_blessing_deactivate: variants("piece_blessing_deactivate", [1, 2, 3]),
  piece_blessing_fallen_activate: [`${PREFIX}piece_blessing_fallen_activate.wav`],
  piece_blessing_risen_activate: [`${PREFIX}piece_blessing_risen_activate.wav`],
  piece_blessing_just_activate: [`${PREFIX}piece_blessing_just_activate.wav`],
  piece_blessing_prize_activate: [`${PREFIX}piece_blessing_prize_activate.wav`],
  piece_blessing_rotten_activate: [`${PREFIX}piece_blessing_rotten_activate.wav`],
  piece_blessing_mercenary_activate: [
    `${PREFIX}piece_blessing_mercenary_activate.wav`,
  ],
  piece_blessing_marked_activate: [`${PREFIX}piece_blessing_marked_activate.wav`],
  piece_blessing_goldenshepherd_activate: [
    `${PREFIX}piece_blessing_activate_01.wav`,
    `${PREFIX}piece_blessing_activate_02.wav`,
    `${PREFIX}piece_blessing_activate_03.wav`,
  ],
  piece_blessing_loneshepherd_activate: [
    `${PREFIX}piece_blessing_loneshepherd_activate.wav`,
  ],
  piece_blessing_wanderingshepherd_activate: [
    `${PREFIX}piece_blessing_wanderingsherpherd_activate.wav`,
  ],
  piece_blessing_guardianshepherd_activate: [
    `${PREFIX}piece_blessing_guardianshepherd_activate.wav`,
  ],
  piece_blessing_guardianshepherd_activate_start: [
    `${PREFIX}piece_blessing_guardianshepherd_activate_start.wav`,
  ],
  piece_blessing_falseshepherd_activate: [
    `${PREFIX}piece_blessing_falseshepherd_activate.wav`,
  ],
  click_back: [`${PREFIX}click_back.wav`],
  sting_win: ["sting_win.wav"],
  sting_lose: ["sting_lose.wav"],
  sting_draw: ["sting_draw.wav"],
  open_menu: ["sfx_ui_open_menu.wav"],
});

export const MUSIC = Object.freeze({
  excited: "/assets/audio/music/flockade-excited.wav",
  epic: "/assets/audio/music/flockade-epic.wav",
});

export function musicTrackForPhase(phase) {
  return phase === "placing" ? "excited" : "epic";
}

function randomItem(items) {
  const random = new Uint32Array(1);
  crypto.getRandomValues(random);
  return items[random[0] % items.length];
}

export class AudioController {
  constructor() {
    this.unlocked = false;
    this.muted = localStorage.getItem("flockade-muted") === "1";
    this.music = new Audio();
    this.music.loop = true;
    this.music.preload = "none";
    this.musicName = null;
    this.pendingMusic = null;
    this.fadeTimer = null;
    this.activeSfx = new Set();
  }

  unlock() {
    this.unlocked = true;
    if (!this.muted && this.pendingMusic) {
      this.setMusic(this.pendingMusic);
      this.pendingMusic = null;
    }
  }

  toggle() {
    this.muted = !this.muted;
    localStorage.setItem("flockade-muted", this.muted ? "1" : "0");
    if (this.muted) {
      this.music.pause();
      for (const audio of this.activeSfx) audio.pause();
      this.activeSfx.clear();
    } else {
      this.unlocked = true;
      if (this.musicName) {
        this.music.play().catch(() => {});
      }
    }
    return !this.muted;
  }

  setMusic(name) {
    if (!MUSIC[name]) return;
    if (!this.unlocked) {
      this.pendingMusic = name;
      return;
    }
    if (this.muted || this.musicName === name) return;
    clearInterval(this.fadeTimer);
    const previous = this.music;
    const next = new Audio(MUSIC[name]);
    next.loop = true;
    next.preload = "auto";
    next.volume = 0;
    this.music = next;
    this.musicName = name;
    next
      .play()
      .then(() => {
        let volume = 0;
        this.fadeTimer = setInterval(() => {
          volume = Math.min(0.3, volume + 0.025);
          next.volume = volume;
          previous.volume = Math.max(0, previous.volume - 0.025);
          if (volume >= 0.3) {
            clearInterval(this.fadeTimer);
            previous.pause();
          }
        }, 45);
      })
      .catch(() => {});
  }

  stopMusic() {
    clearInterval(this.fadeTimer);
    this.music.pause();
    this.musicName = null;
    this.pendingMusic = null;
  }

  stopAll() {
    this.stopMusic();
    for (const audio of this.activeSfx) audio.pause();
    this.activeSfx.clear();
  }

  play(name, options = {}) {
    if (!this.unlocked || this.muted) return null;
    const files = SFX[name];
    if (!files?.length) return null;
    const audio = new Audio(`/assets/audio/sfx/${encodeURIComponent(randomItem(files))}`);
    audio.volume = options.volume ?? 0.55;
    if (options.rate) audio.playbackRate = options.rate;
    this.activeSfx.add(audio);
    audio.addEventListener(
      "ended",
      () => {
        this.activeSfx.delete(audio);
      },
      { once: true },
    );
    audio.play().catch(() => this.activeSfx.delete(audio));
    return audio;
  }
}
