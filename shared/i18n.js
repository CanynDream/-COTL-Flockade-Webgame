import { BOT_BY_ID, CATEGORY } from "./pieces.js";

export const SUPPORTED_LOCALES = Object.freeze(["zh-CN", "en"]);
export const DEFAULT_LOCALE = "zh-CN";

const CATEGORY_EN = Object.freeze({
  sword: {
    name: "Sword",
    fullName: "Sword",
    description: "A sword that cuts scripture.",
  },
  shield: {
    name: "Shield",
    fullName: "Shield",
    description: "A shield that blocks swords.",
  },
  scribe: {
    name: "Scribe",
    fullName: "Scribe",
    description: "Scripture that overcomes shields.",
  },
  shepherd: {
    name: "Shepherd",
    fullName: "Shepherd",
    description: "A Shepherd loses to Sword, Shield and Scribe.",
  },
});

const CATEGORY_ZH = Object.freeze({
  sword: {
    name: "利剑",
    fullName: "利剑",
    description: "利剑可以砍破文书。",
  },
  shield: {
    name: "盾牌",
    fullName: "盾牌",
    description: "盾牌可以抵挡利剑。",
  },
  scribe: {
    name: "文书",
    fullName: "文书",
    description: "文书可以击败盾牌。",
  },
  shepherd: {
    name: "牧羊人",
    fullName: "牧羊人",
    description: "牧羊人会输给利剑、盾牌和文书。",
  },
});

const BLESSING_EN = Object.freeze({
  just: {
    name: "Just",
    short:
      "If duelling against another [KIND], ties are won.",
  },
  fallen: {
    name: "Fallen",
    short:
      "When a duel phase begins, all pieces in the same column move down one square.",
  },
  risen: {
    name: "Risen",
    short:
      "When a duel phase begins, all pieces in the same column move up one square.",
  },
  prize: {
    name: "Prize",
    short: "If this piece wins a duel, 2 points are awarded instead of 1.",
  },
  rotten: {
    name: "Rotten",
    short: "When played, blessings on the opposite row are nullified.",
  },
  scout: {
    name: "Scout",
    short:
      "This piece must replace an opponent's piece if one is available; otherwise there is no effect.",
  },
  mercenary: {
    name: "Mercenary",
    short:
      "When a duel phase begins, this piece swaps places with the piece in the same row.",
  },
  marked: {
    name: "Marked",
    short:
      "Marked by the wolf. If this piece wins a duel, the opponent loses 1 point.",
  },
  trickster: {
    name: "Trickster",
    short:
      "When a duel phase begins, this piece will turn into any other piece.",
  },
  lone: {
    name: "Lone",
    short:
      "At the start of their turn, the opponent draws 1 piece instead of 3.",
  },
  wandering: {
    name: "Wandering",
    short: "Each time this piece moves, gain 2 points.",
  },
  guardian: {
    name: "Guardian",
    short:
      "If duelling against a piece marked by the wolf, the whole round is won.",
  },
  rottenShepherd: {
    name: "Rotten",
    short:
      "When played, all pieces on the opponent's side have blessings nullified.",
  },
  false: {
    name: "False",
    short: "If this piece loses a duel, 2 points are awarded.",
  },
  golden: {
    name: "Golden",
    short: "All points won in duels are doubled.",
  },
  tricksterShepherd: {
    name: "Trickster",
    short: "When a duel phase begins, the order of play and blessings is reversed.",
  },
});

const BLESSING_ZH = Object.freeze({
  just: {
    name: "公正",
    short: "如果与另一个[KIND]决斗，平局也算获胜。",
  },
  fallen: {
    name: "堕落",
    short: "决斗阶段开始时，同一列中的所有棋子都向下移动一个方格。",
  },
  risen: {
    name: "复活",
    short: "决斗阶段开始时，同一列中的所有棋子都向上移动一个方格。",
  },
  prize: {
    name: "奖赏",
    short: "如果这个棋子在决斗中获胜，得到 2 分而不是 1 分。",
  },
  rotten: {
    name: "腐朽",
    short: "使用该棋子时，对面一行都会失去祝福。",
  },
  scout: {
    name: "侦察",
    short: "如果对手还有棋子，这个棋子必须替换一枚对方棋子，否则无效。",
  },
  mercenary: {
    name: "雇佣兵",
    short: "决斗阶段开始时，这个棋子与同一排的棋子交换位置。",
  },
  marked: {
    name: "标记",
    short: "带有狼标记。如果这个棋子在决斗中获胜，对手会失去 1 分。",
  },
  trickster: {
    name: "骗术师",
    short: "决斗阶段开始时，这个棋子会变成另一个不一样的棋子。",
  },
  lone: {
    name: "孤独",
    short: "对手的回合开始时，只会抽取 1 个棋子，而不是 3 个。",
  },
  wandering: {
    name: "流浪",
    short: "这个棋子每次移动，都能获得 2 分。",
  },
  guardian: {
    name: "守护",
    short: "如果与带有狼标记的棋子决斗，则直接赢得整个回合。",
  },
  rottenShepherd: {
    name: "腐朽",
    short: "使用该棋子时，对方的所有棋子都会失去祝福。",
  },
  false: {
    name: "虚假",
    short: "如果这个棋子在决斗中输了，得到 2 分。",
  },
  golden: {
    name: "黄金",
    short: "在决斗中获得的所有分数变为两倍。",
  },
  tricksterShepherd: {
    name: "骗术师",
    short: "决斗阶段开始时，下棋和祝福的顺序颠倒。",
  },
});

const PIECE_LORE_EN = Object.freeze({
  sword: "Bravest of lamb warriors.",
  "sword-just": "Victor of the Ewefall skirmish.",
  "sword-fallen": "Upon their sword they fell, rather than surrender.",
  "sword-risen": "Her bleats signalled the charge at Lost Hoof.",
  "sword-prize": "One of lambkind's greatest champions.",
  "sword-rotten": "Dealt the killing blow against Tooth and Claw.",
  "sword-scout": "Quickest, quietest of soldiers.",
  "sword-mercenary": "Renowned for sharp blade and wit.",
  "sword-marked": "Marred by Claw, wounded by Tooth, they vanished.",
  "sword-trickster": "Ewe of the trickster flock.",
  shield: "A defender of lambkind.",
  "shield-just": "Defender of justice.",
  "shield-fallen": "The last defender, the lost victor.",
  "shield-risen": "The first to press forward against Tooth and Claw.",
  "shield-prize": "Protector of grand riches.",
  "shield-rotten": "Hero of the Grasslands.",
  "shield-scout": "Returned the Shepherd's Crook home.",
  "shield-mercenary": "Fleet of hoof, the wind brought her home.",
  "shield-marked": "Stood stalwart against predators.",
  "shield-trickster": "Ram of the trickster flock.",
  scribe: "Cleric of the order of lamb.",
  "scribe-just": "Knowledge keeper of culture, custom and law.",
  "scribe-fallen": "Recorder of history and all its repetitions.",
  "scribe-risen": "Writer of the great Comlambments.",
  "scribe-prize": "Tallier of the spoils of war.",
  "scribe-rotten": "Decipherer of ancient scrolls and tombs.",
  "scribe-scout": "Herald of victories, of surrender and of loss.",
  "scribe-mercenary": "Fell at the battle of Lost Hoof.",
  "scribe-marked": "Into the belly of Tooth and Claw he went.",
  "scribe-trickster": "Lamb of the trickster flock.",
  "shepherd-lone": "Shepherd, what of your flock?",
  "shepherd-wandering": "Shepherd of the Worldly Flock; we are all your Herd.",
  "shepherd-guardian": "By your Crook we do march.",
  "shepherd-rotten": "Purity now stained.",
  "shepherd-false": "May we know the False Shepherd when they come.",
  "shepherd-golden": "Guide us to Riches, of land, of lore, of herd.",
  "shepherd-trickster": "Head of the trickster flock.",
  shepherd: "The Shepherd.",
});

const PIECE_NAME_ZH = Object.freeze({
  sword: "羊肉利剑",
  "sword-just": "乌西乌，正义利剑",
  "sword-fallen": "乔皮尔，堕落利剑",
  "sword-risen": "杜马，复活利剑",
  "sword-prize": "马丹，奖赏利剑",
  "sword-rotten": "洛尼莱斯，腐朽利剑",
  "sword-scout": "菲恩，侦察利剑",
  "sword-mercenary": "卡伦，雇佣兵利剑",
  "sword-marked": "哈里亚斯，标记利剑",
  "sword-trickster": "母羊，骗术师利剑",
  shield: "羊肉盾牌",
  "shield-just": "米尔，公正盾牌",
  "shield-fallen": "凯尔森，堕落盾牌",
  "shield-risen": "艾迪奥尼乌斯，复活盾牌",
  "shield-prize": "多米埃尔，奖赏盾牌",
  "shield-rotten": "艾利翁，腐烂盾牌",
  "shield-scout": "伊西拉特，侦察盾牌",
  "shield-mercenary": "阿德里尔，雇佣兵盾牌",
  "shield-marked": "贾努罗斯，标记盾牌",
  "shield-trickster": "公羊，骗术师盾牌",
  scribe: "羊肉文书",
  "scribe-just": "塔蒂斯，公正文书",
  "scribe-fallen": "阿尼尔，堕落文书",
  "scribe-risen": "纳拉尤斯，复活文书",
  "scribe-prize": "瓦利克，奖赏文书",
  "scribe-rotten": "安托斯，腐朽文书",
  "scribe-scout": "普奥坎，侦察文书",
  "scribe-mercenary": "乔马泽尔，雇佣兵文书",
  "scribe-marked": "安戈尔，标记文书",
  "scribe-trickster": "兰姆，骗术师文书",
  "shepherd-lone": "孤独牧羊人",
  "shepherd-wandering": "流浪牧羊人",
  "shepherd-guardian": "守护牧羊人",
  "shepherd-rotten": "腐烂牧羊人",
  "shepherd-false": "伪牧羊人",
  "shepherd-golden": "黄金牧羊人",
  "shepherd-trickster": "骗术师牧羊人",
  shepherd: "无祝福牧羊人",
});

const PIECE_LORE_ZH = Object.freeze({
  sword: "羔羊勇士中最勇敢的一位。",
  "sword-just": "母羊之陨战斗的胜利者。",
  "sword-fallen": "宁愿战死剑下，也不愿投降。",
  "sword-risen": "她的叫声预示着在失蹄之战的冲锋。",
  "sword-prize": "羊族最伟大的勇士之一。",
  "sword-rotten": "对獠牙与利爪给予致命一击。",
  "sword-scout": "最快、最安静的士兵。",
  "sword-mercenary": "以锋利的剑刃和机智闻名。",
  "sword-marked": "被利爪划伤，被獠牙咬伤，他们消失了。",
  "sword-trickster": "骗术师教众的母羊。",
  shield: "羊群的捍卫者。",
  "shield-just": "正义的捍卫者。",
  "shield-fallen": "最后的捍卫者，失落的胜利者。",
  "shield-risen": "第一个冲向獠牙与利爪。",
  "shield-prize": "守护着巨额财富。",
  "shield-rotten": "草原的英雄。",
  "shield-scout": "将牧羊人的牧杖送回。",
  "shield-mercenary": "蹄步飞快，风将她送回了家。",
  "shield-marked": "坚定地抵御掠食者。",
  "shield-trickster": "骗术师教众的公羊。",
  scribe: "羔羊圣教的牧师。",
  "scribe-just": "文化、习俗与法律等知识的守护者。",
  "scribe-fallen": "历史及其重演的记录者。",
  "scribe-risen": "伟大著作《圣羊戒律》的作者。",
  "scribe-prize": "战利品的统计者。",
  "scribe-rotten": "古卷与古墓的解读者。",
  "scribe-scout": "胜利、投降与失败的使者。",
  "scribe-mercenary": "在失蹄之战中阵亡。",
  "scribe-marked": "深入虎穴。",
  "scribe-trickster": "骗术师教众的圣羊。",
  "shepherd-lone": "牧羊人，您的羊群如何了？",
  "shepherd-wandering": "世俗羊群的牧羊人；我们皆为您的羊群。",
  "shepherd-guardian": "我们依仗您的牧杖前行。",
  "shepherd-rotten": "纯洁已被玷污。",
  "shepherd-false": "愿我们能识破伪牧羊人。",
  "shepherd-golden": "引领我们走向财富，土地、知识、羊群。",
  "shepherd-trickster": "骗术师教众的首领。",
  shepherd: "",
});

const ERROR_MESSAGES_EN = Object.freeze({
  "当前不在放置阶段。": "Pieces cannot be placed in the current phase.",
  "玩家身份无效。": "The player identity is invalid.",
  "还没有轮到你。": "It is not your turn yet.",
  "这枚候选棋子已经失效。": "This piece is no longer available.",
  "这枚棋子不能放在目标格。": "This piece cannot be placed on that square.",
  "房间不存在或已经关闭。": "The room does not exist or is already closed.",
  "房间已经关闭。": "The room is already closed.",
  "房间已满。": "The room is full.",
  "房间凭证无效。": "The room credentials are invalid.",
  "邀请链接密钥无效。": "The invitation link key is invalid.",
  "对局尚未开始。": "The match has not started yet.",
  "对局已经结束。": "The match is already over.",
  "未知操作。": "Unknown action.",
  "操作无效。": "The action is invalid.",
  "只有房主可以关闭房间。": "Only the host can close the room.",
  "请求体过大。": "The request is too large.",
});

const UI = Object.freeze({
  "zh-CN": {
    "meta.description": "基于《Cult of the Lamb》Flockade 规则制作的网页棋盘游戏。",
    "meta.title": "Flockade · 羊群之围",
    "brand.home": "返回首页",
    "brand.subtitle": "羊群之围",
    "nav.aria": "辅助功能",
    "audio.on": "声音：开",
    "audio.off": "声音：关",
    "audio.unlock": "点击启用声音",
    "rules": "规则",
    "codex": "棋子图鉴",
    "connection.connected": "已连接",
    "connection.reconnecting": "重连中",
    "language.label": "语言",
    "common.close": "关闭",
    "ruleCycle.aria": "棋子克制关系",
    "landing.eyebrow": "羊群之围 · 牧羊人的棋桌",
    "landing.gameTitle": "羊群之围",
    "landing.title": "一款需要攻击、拦截和格挡的策略游戏，还有一点扭曲",
    "landing.lede":
      "利剑、盾牌和文书彼此克制。具有祝福的棋子会改写决斗阶段。先赢下两轮的人，才能带着羊群离开棋盘。",
    "pve.kicker": "独自赴局",
    "pve.title": "挑战旧日棋手",
    "pve.copy": "选择一位原版对手，与六名羊群之围棋手之一对弈。",
    "pve.enter": "进入棋局",
    "pvp.kicker": "两张王座",
    "pvp.title": "邀请另一位玩家",
    "pvp.copy":
      "第一位玩家作为主机并创建邀请链接。第二位玩家打开链接后，两台浏览器直接连接。",
    "pvp.enter": "创建链接",
    "relation.sword": "利剑",
    "relation.scribe": "文书",
    "relation.shield": "盾牌",
    "relation.beats": "胜",
    "landing.footer": "标准 2×2 · 四场决斗 · 三局两胜",
    "opponent.back": "返回",
    "opponent.eyebrow": "选择对手",
    "opponent.title": "谁在棋盘另一端等你？",
    "opponent.boardAria": "棋盘难度",
    "opponent.standard": "开始（普通）",
    "opponent.hard": "开始（困难）",
    "bot.difficultyAria": "难度 {difficulty}/10",
    "bot.difficulty": "难度",
    "bot.maxBet": "最高赌注",
    "bot.wool": "羊毛",
    "bot.board": "棋盘",
    "bot.target": "对局目标",
    "bot.twoRounds": "两轮胜利",
    "bot.play": "与 {name} 对弈",
    "game.leave": "离开对局",
    "game.playerCountdown": "人数不足 2 人，房间将在",
    "game.playerCountdownSuffix": "后关闭",
    "game.player1": "玩家 1 · 圣羊",
    "game.player2": "玩家 2 · 山羊",
    "game.matchPve": "羊群之围 · PVE",
    "game.matchPvp": "羊群之围 · PVP",
    "game.npcRole": "NPC · {name}",
    "game.boardAria": "{side} 棋盘",
    "game.points": "决斗分",
    "victory.aria": "胜场",
    "game.preview": "推演",
    "game.previewing": "推演中……",
    "game.repreview": "重新推演",
    "game.initialLog": "选择一枚棋子，再选择棋盘上发光的格子。",
    "game.order": "决斗顺序 · {order}",
    "game.handAria": "候选棋子",
    "game.handEyebrow": "可选棋子",
    "game.currentPhaseEyebrow": "当前阶段",
    "game.choosePiece": "选择一枚棋子",
    "game.chooseTarget": "选择发光的格子",
    "game.confirmOrPreview": "再次点击原位置确认，或点击推演",
    "game.fateDuel": "命运正在决斗",
    "game.settling": "祝福与棋子正在结算……",
    "game.ended": "棋局已经结束",
    "game.waitingFor": "等待 {name}",
    "game.thinking": "{name} 正在思考……",
    "game.bagLeft": "袋中余牌",
    "pvp.eyebrow": "双王座",
    "pvp.title": "创建联机房间",
    "pvp.copy": "创建后会得到一条邀请链接。另一位玩家打开链接即加入为 2P。",
    "pvp.yourName": "你的名字",
    "pvp.standard": "开始（普通）",
    "pvp.hard": "开始（困难）",
    "pvp.create": "创建邀请链接",
    "pvp.creating": "正在创建……",
    "pvp.requestFailed": "请求失败",
    "room.eyebrow": "等待房间",
    "room.waitHost": "等待另一位棋手",
    "room.waitGuest": "正在等待房主",
    "room.copy": "把链接发给朋友。房间在人数不足时会自动关闭。",
    "room.copyDetailed":
      "把链接发给朋友。房间在人数不足时最多保留 3 分钟；连接后由主机浏览器权威结算棋局。",
    "room.inviteAria": "邀请链接",
    "room.copyButton": "复制",
    "room.copied": "已复制",
    "room.lanHint":
      "邀请链接可跨互联网使用。在严格企业网络或对称 NAT 下，部署端可能需要配置 TURN 中继。",
    "room.fewer": "人数不足 2 人",
    "room.countdownNote": "倒计时结束将关闭房间并清空棋局。",
    "room.cancel": "关闭房间",
    "room.closed": "房间已关闭",
    "room.closedTimer": "人数不足两名，房间已按三分钟倒计时自动关闭。",
    "room.closedOther": "该房间已经结束。",
    "room.joining": "正在加入房间",
    "room.joiningCopy": "正在与棋桌建立连接……",
    "room.connecting": "两名玩家都在线，正在建立点对点连接……",
    "room.peerDisconnected": "与另一位玩家的连接已断开。房间保留倒计时已恢复。",
    "room.cannotJoin": "无法加入房间",
    "room.emptySeat": "空位",
    "result.eyebrowRound": "本轮结算",
    "result.eyebrowMatch": "对局结束",
    "result.roundDraw": "本轮平局",
    "result.roundWin": "本轮胜利",
    "result.roundLoss": "本轮失败",
    "result.finalScore": "最终胜场 {p1} : {p2}。{draw}",
    "result.finalDraw": "双方都获得了最终一轮胜利。",
    "result.bothRound": "双方各得一轮胜利。",
    "result.summaryWin":
      "{winner}以 {p1} : {p2} 的决斗分赢下本轮。",
    "result.you": "你",
    "result.opponent": "对手",
    "result.continue": "继续",
    "result.nextRound": "进入下一轮",
    "result.hide": "收起战报",
    "result.home": "返回主页",
    "result.returnMatch": "返回对局",
    "codex.eyebrow": "棋子档案",
    "codex.title": "棋子已解锁",
    "codex.search": "搜索",
    "codex.searchPlaceholder": "名称、祝福或类别",
    "codex.all": "全部",
    "codex.sword": "利剑",
    "codex.shield": "盾牌",
    "codex.scribe": "文书",
    "codex.shepherd": "牧羊人",
    "rules.eyebrow": "玩法说明",
    "rules.title": "棋局规则",
    "rules.placeTitle": "轮番放置",
    "rules.placeCopy": "每回合从随机抽出的三枚棋子中选择一枚。未选中的棋子会回到袋中。",
    "rules.kindTitle": "利剑、盾牌与文书",
    "rules.kindCopy": "盾牌克制利剑，文书克制盾牌，利剑克制文书。同类棋子决斗则平局。牧羊人输给所有其他棋子。",
    "rules.blessingTitle": "祝福先行",
    "rules.blessingCopy": "棋盘填满后，先按顺序结算移动、变形与失去祝福，再逐格进行决斗。",
    "rules.roundsTitle": "两轮取胜",
    "rules.roundsCopy": "决斗分更高者赢下本轮。平局则双方都获得一轮胜利。先赢两轮者胜出。",
    "rules.footnote":
      "困难模式使用 2×3 棋盘与六场决斗。联机房间在不足两名在线玩家时提供三分钟保留时间。",
    "preview.playing": "推演正在播放，请稍候。",
    "preview.chooseFirst": "先从下方选择一枚棋子。",
    "preview.confirmOriginal": "请再次点击原位置确认，或重新选择棋子。",
    "preview.scoutTarget": "侦察棋子必须替换一枚敌方棋子。",
    "preview.emptyTarget": "请选择发光的空格。",
    "preview.marked":
      "已标记位置。可点击“推演”查看行列变化，再次点击原位置确认。",
    "error.place": "无法放置这枚棋子。",
    "error.bot": "BOT 的落子状态异常。",
    "invite.copied": "邀请链接已复制。",
    "phase.gameOver": "棋局结束",
    "phase.round": "第 {round} 轮",
    "phase.hard": "开始（困难）2×3",
    "phase.standard": "开始（普通）2×2",
    "phase.bag": "袋中 {count} 枚",
    "turn.yours": "{name} 的回合",
    "turn.chooseTarget": "选择目标格",
    "turn.choosePiece": "选择一枚候选棋子",
    "turn.wait": "等待对方落子",
    "turn.roundSettled": "决斗结算完毕",
    "turn.openReport": "点击战报继续",
    "turn.duel": "决斗正在进行",
    "turn.blessings": "祝福正在改变战线",
    "turn.draw": "双方都守住了自己的羊群",
    "turn.silent": "棋盘已经沉默",
    "log.placed": "{player} 放出了 {piece}。",
    "log.nullify": "腐朽之力吞没了一行祝福。",
    "log.roundEnd": "第 {round} 轮结束。",
    "log.skipped": "{name} 的棋盘已满，本回合自动跳过。",
    "log.risen": "{piece}让同列棋子上升一格",
    "log.fallen": "{piece}让同列棋子下降一格",
    "log.mercenary": "{piece}与同行棋子交换了位置",
    "log.reversed": "决斗与祝福顺序已被逆转",
    "duel.caption": "第 {index} 场 · {left} 对 {right}",
    "result.duel": "决斗 {index}",
    "relation.shepherd": "牧羊人输给利剑、盾牌与文书",
    "relation.beats": "{category}胜{beaten}",
    "relation.unknown": "对手",
    "player.you": "1P · 圣羊",
    "player.pvp": "2P · 山羊",
    "player.keyboard": "1P · 键盘 / 鼠标",
    "player.bot": "{title} · 难度 {difficulty}/10",
    "player.defaultBotTitle": "旧日棋手",
    "board.label": "{who} 第 {index} 格，{piece}",
    "board.empty": "空位",
    "blessing.nullified": "祝福已失效",
    "codex.count": "已解锁 {count} 枚棋子",
  },
  en: {
    "meta.description":
      "A browser recreation of Flockade from Cult of the Lamb.",
    "meta.title": "Flockade · Cult of the Lamb",
    "brand.home": "Return to the title screen",
    "brand.subtitle": "Flockade",
    "nav.aria": "Interface options",
    "audio.on": "Sound: On",
    "audio.off": "Sound: Off",
    "audio.unlock": "Enable Sound",
    "rules": "Rules",
    "codex": "Pieces",
    "connection.connected": "Connected",
    "connection.reconnecting": "Reconnecting",
    "language.label": "Language",
    "common.close": "Close",
    "ruleCycle.aria": "Piece counter cycle",
    "landing.eyebrow": "WOOLHAVEN · SHEPHERD'S TABLE",
    "landing.gameTitle": "FLOCKADE",
    "landing.title": "A strike, block, parry strategy game with a twist",
    "landing.lede":
      "Sword, Shield and Scribe defeat one another. Blessed pieces rewrite the duels. Win two rounds to lead your flock from the table.",
    "pve.kicker": "A SEAT AT THE TABLE",
    "pve.title": "Challenge an old rival",
    "pve.copy":
      "Choose one of six original Flockade opponents and face them on the board.",
    "pve.enter": "Play Flockade",
    "pvp.kicker": "TWO THRONES",
    "pvp.title": "Invite another player",
    "pvp.copy":
      "The first player becomes the host and creates an invite link. The second player opens it and connects directly from their browser.",
    "pvp.enter": "Create Link",
    "relation.sword": "Sword",
    "relation.scribe": "Scribe",
    "relation.shield": "Shield",
    "relation.beats": "beats",
    "landing.footer": "Standard 2×2 · Four duels · Best of three",
    "opponent.back": "Back",
    "opponent.eyebrow": "CHOOSE YOUR OPPONENT",
    "opponent.title": "Who waits across the table?",
    "opponent.boardAria": "Board mode",
    "opponent.standard": "Play (normal)",
    "opponent.hard": "Play (advanced)",
    "bot.difficultyAria": "Difficulty {difficulty} of 10",
    "bot.difficulty": "Difficulty",
    "bot.maxBet": "Max bet",
    "bot.wool": "Wool",
    "bot.board": "Board",
    "bot.target": "Objective",
    "bot.twoRounds": "Win two rounds",
    "bot.play": "Play {name}",
    "game.leave": "Exit Flockade",
    "game.playerCountdown": "Fewer than 2 players. The room closes in",
    "game.playerCountdownSuffix": "",
    "game.player1": "PLAYER 1 · THE LAMB",
    "game.player2": "PLAYER 2 · THE GOAT",
    "game.matchPve": "FLOCKADE · PVE",
    "game.matchPvp": "FLOCKADE · PVP",
    "game.npcRole": "NPC · {name}",
    "game.boardAria": "{side} board",
    "game.points": "Duel Points",
    "victory.aria": "Rounds won",
    "game.preview": "Preview",
    "game.previewing": "Previewing…",
    "game.repreview": "Preview Again",
    "game.initialLog": "Choose a piece, then choose a glowing square.",
    "game.order": "Duel order · {order}",
    "game.handAria": "Available pieces",
    "game.handEyebrow": "YOUR HAND",
    "game.currentPhaseEyebrow": "CURRENT PHASE",
    "game.choosePiece": "Choose a piece",
    "game.chooseTarget": "Choose a glowing square",
    "game.confirmOrPreview":
      "Choose the same square again to confirm, or preview the move",
    "game.fateDuel": "The duels decide your fate",
    "game.settling": "Blessings and pieces are resolving…",
    "game.ended": "The game is over",
    "game.waitingFor": "Waiting for {name}",
    "game.thinking": "{name} is thinking…",
    "game.bagLeft": "Pieces in bag",
    "pvp.eyebrow": "TWO THRONES",
    "pvp.title": "Create a Room",
    "pvp.copy":
      "You will receive an invitation link. Another player can open it to join as 2P.",
    "pvp.yourName": "Your name",
    "pvp.standard": "Play (normal)",
    "pvp.hard": "Play (advanced)",
    "pvp.create": "Create Invitation Link",
    "pvp.creating": "Creating…",
    "pvp.requestFailed": "Request failed",
    "room.eyebrow": "ROOM WAITING",
    "room.waitHost": "Waiting for another player",
    "room.waitGuest": "Waiting for the host",
    "room.copy":
      "Share the link with a friend. The room closes if it stays under two players.",
    "room.copyDetailed":
      "Share the link with a friend. The room is kept for up to 3 minutes while under two players; after connecting, the host browser is authoritative.",
    "room.inviteAria": "Invitation link",
    "room.copyButton": "Copy",
    "room.copied": "Copied",
    "room.lanHint":
      "The invitation works over the internet. Strict enterprise networks or symmetric NAT may require TURN relay configuration on the deployed server.",
    "room.fewer": "Fewer than 2 players",
    "room.countdownNote": "The room closes and the game is cleared when time expires.",
    "room.cancel": "Close Room",
    "room.closed": "Room Closed",
    "room.closedTimer":
      "Fewer than two players joined, so the three-minute room timer closed the room.",
    "room.closedOther": "This room has ended.",
    "room.joining": "Joining Room",
    "room.joiningCopy": "Connecting to the Flockade table…",
    "room.connecting":
      "Both players are online. Establishing the peer-to-peer connection…",
    "room.peerDisconnected":
      "The connection to the other player was lost. The room retention countdown has resumed.",
    "room.cannotJoin": "Unable to Join Room",
    "room.emptySeat": "Empty seat",
    "result.eyebrowRound": "ROUND RESOLVED",
    "result.eyebrowMatch": "MATCH COMPLETE",
    "result.roundDraw": "Round Draw",
    "result.roundWin": "Round Won",
    "result.roundLoss": "Round Lost",
    "result.finalScore": "Final score {p1} : {p2}. {draw}",
    "result.finalDraw": "Both sides won the final round.",
    "result.bothRound": "Both sides win a round.",
    "result.summaryWin":
      "{winner} wins the round with {p1} : {p2} duel points.",
    "result.you": "You",
    "result.opponent": "The opponent",
    "result.continue": "Continue",
    "result.nextRound": "Next Round",
    "result.hide": "Hide Report",
    "result.home": "Return to Title",
    "result.returnMatch": "Return to Match",
    "codex.eyebrow": "PIECE ARCHIVE",
    "codex.title": "Pieces Unlocked",
    "codex.search": "Search",
    "codex.searchPlaceholder": "Name, blessing or kind",
    "codex.all": "All",
    "codex.sword": "Sword",
    "codex.shield": "Shield",
    "codex.scribe": "Scribe",
    "codex.shepherd": "Shepherd",
    "rules.eyebrow": "HOW TO PLAY",
    "rules.title": "Flockade Rules",
    "rules.placeTitle": "Place Your Pieces",
    "rules.placeCopy":
      "Choose one of three random pieces each turn. Pieces you do not choose return to the bag.",
    "rules.kindTitle": "Sword, Shield and Scribe",
    "rules.kindCopy":
      "Sword beats Scribe. Scribe beats Shield. Shield beats Sword. Matching kinds tie. The Shepherd loses to every piece.",
    "rules.blessingTitle": "Blessed Pieces",
    "rules.blessingCopy":
      "When the board is full, resolve movement, transformation and nullification first, then duel square by square.",
    "rules.roundsTitle": "Win Two Rounds",
    "rules.roundsCopy":
      "The higher duel score wins the round. A draw awards a round to both sides. Win two rounds to win the match.",
    "rules.footnote":
      "Advanced play uses a 2×3 board and six duels. Online rooms remain available for three minutes while under two players.",
    "preview.playing": "The preview is playing. Please wait.",
    "preview.chooseFirst": "Choose a piece below first.",
    "preview.confirmOriginal":
      "Choose the same square again to confirm, or choose another piece.",
    "preview.scoutTarget": "A Scout must replace an opponent's piece.",
    "preview.emptyTarget": "Choose a glowing empty square.",
    "preview.marked":
      "Position marked. Preview the movement, then choose the same square again to confirm.",
    "error.place": "This piece cannot be placed there.",
    "error.bot": "The opponent's placement state is invalid.",
    "invite.copied": "Invitation link copied.",
    "phase.gameOver": "Game Over",
    "phase.round": "Round {round}",
    "phase.hard": "Play (advanced) 2×3",
    "phase.standard": "Play (normal) 2×2",
    "phase.bag": "{count} in bag",
    "turn.yours": "{name}'s turn",
    "turn.chooseTarget": "Choose a target square",
    "turn.choosePiece": "Choose a piece from your hand",
    "turn.wait": "Waiting for the other side",
    "turn.roundSettled": "The duels are resolved",
    "turn.openReport": "Open the round report to continue",
    "turn.duel": "The duels are underway",
    "turn.blessings": "Blessings are changing the lines",
    "turn.draw": "Both sides protected their flock",
    "turn.silent": "The board has fallen silent",
    "log.placed": "{player} played {piece}.",
    "log.nullify": "Rotten power nullified a row of blessings.",
    "log.roundEnd": "Round {round} ended.",
    "log.skipped": "{name}'s board is full. Their turn was skipped.",
    "log.risen": "{piece} moved the pieces in its column up one square",
    "log.fallen": "{piece} moved the pieces in its column down one square",
    "log.mercenary": "{piece} swapped places with the piece in its row",
    "log.reversed": "The order of play and blessings was reversed",
    "duel.caption": "Duel {index} · {left} vs {right}",
    "result.duel": "DUEL {index}",
    "relation.shepherd": "Shepherd loses to Sword, Shield and Scribe",
    "relation.beats": "{category} beats {beaten}",
    "relation.unknown": "Opponent",
    "player.you": "1P · The Lamb",
    "player.pvp": "2P · The Goat",
    "player.keyboard": "1P · Keyboard / Mouse",
    "player.bot": "{title} · Difficulty {difficulty}/10",
    "player.defaultBotTitle": "Flockade Opponent",
    "board.label": "{who}, square {index}: {piece}",
    "board.empty": "Empty",
    "blessing.nullified": "Blessing nullified",
    "codex.count": "{count} Pieces Unlocked",
  },
});

export function normalizeLocale(locale) {
  return SUPPORTED_LOCALES.includes(locale) ? locale : DEFAULT_LOCALE;
}

export function tr(locale, key, values = {}) {
  const language = normalizeLocale(locale);
  const template = UI[language]?.[key] ?? UI[DEFAULT_LOCALE]?.[key] ?? key;
  return String(template).replace(/\{(\w+)\}/g, (_, name) =>
    Object.hasOwn(values, name) ? String(values[name]) : `{${name}}`,
  );
}

export function localizedCategory(categoryId, locale) {
  const category = CATEGORY[categoryId];
  if (!category) return null;
  if (normalizeLocale(locale) === "en") {
    return { ...category, ...CATEGORY_EN[categoryId] };
  }
  return { ...category, ...CATEGORY_ZH[categoryId] };
}

export function localizedBlessing(blessing, locale) {
  if (!blessing) return null;
  if (normalizeLocale(locale) === "en") {
    return { ...blessing, ...BLESSING_EN[blessing.id] };
  }
  return { ...blessing, ...BLESSING_ZH[blessing.id] };
}

export function localizedPiece(piece, locale) {
  if (!piece) return null;
  const category = localizedCategory(piece.category, locale);
  const blessing = piece.blessing
    ? localizedBlessing({
        id: piece.blessing,
        name: "",
        short: "",
      }, locale)
    : null;
  if (normalizeLocale(locale) === "en") {
    return {
      ...piece,
      name: piece.title,
      title:
        piece.category === "shepherd"
          ? category.fullName
          : `${blessing?.name ?? "Unblessed"} ${category.fullName}`,
      description:
        blessing?.short?.replaceAll("[KIND]", category.name) ??
        category.description,
      lore: PIECE_LORE_EN[piece.id] ?? "",
    };
  }
  return {
    ...piece,
    name: PIECE_NAME_ZH[piece.id] ?? piece.name,
    description:
      blessing?.short?.replaceAll("[KIND]", category.name) ??
      category.description,
    lore: PIECE_LORE_ZH[piece.id] ?? piece.lore,
  };
}

export function localizedBot(botId, locale) {
  const bot = BOT_BY_ID[botId];
  if (!bot) return null;
  if (normalizeLocale(locale) === "en") {
    return {
      ...bot,
      name: bot.nameEn,
      title: bot.titleEn,
      line: bot.lineEn,
    };
  }
  return bot;
}

export function displayPlayerName(snapshot, side, locale, pvp = false) {
  const player = snapshot?.players?.[side];
  if (!player) return "";
  if (player.isBot && player.botId) {
    return localizedBot(player.botId, locale)?.name ?? player.name;
  }
  if (!pvp && side === "p1") {
    return normalizeLocale(locale) === "en" ? "The Lamb" : "圣羊";
  }
  return player.name;
}

export function displayPlayerRole(snapshot, side, locale, pvp = false) {
  const player = snapshot?.players?.[side];
  if (side === "p1") {
    return tr(locale, "game.player1");
  }
  if (player?.isBot && player.botId) {
    return tr(locale, "game.npcRole", {
      name: localizedBot(player.botId, locale)?.name ?? player.name,
    });
  }
  return tr(locale, pvp ? "game.player2" : "game.npcRole", {
    name: player?.name ?? "",
  });
}

export function describeGameResult(snapshot, viewerSide, locale) {
  if (!snapshot?.matchWinner) return "";
  if (snapshot.matchWinner === "draw") {
    return normalizeLocale(locale) === "en" ? "Draw" : "平局";
  }
  const won = snapshot.matchWinner === viewerSide;
  if (normalizeLocale(locale) === "en") return won ? "Victory" : "Defeat";
  return won ? "胜利" : "失败";
}

export function localizedErrorMessage(message, locale) {
  const value = String(message ?? "");
  if (normalizeLocale(locale) !== "en") return value;
  if (ERROR_MESSAGES_EN[value]) return ERROR_MESSAGES_EN[value];
  return /[\u3400-\u9fff]/.test(value) ? tr(locale, "pvp.requestFailed") : value;
}
