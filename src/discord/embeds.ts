import type { Player, Game } from '../types';
import { getEloDescription } from '../engine/elo';
import {
  ActionRow,
  createPieceSelectionButtons,
  createDestinationButtons,
  createPromotionButtons,
  createQuickActionButtons,
  createConfirmResignButtons,
  createNewGameButtons,
  PIECE_NAMES_DE,
} from './components';

/**
 * Discord embed colors
 */
export const COLORS = {
  SUCCESS: 0x57f287,  // Green
  ERROR: 0xed4245,    // Red
  INFO: 0x5865f2,     // Blurple
  WARNING: 0xfee75c,  // Yellow
  GOLD: 0xf1c40f,     // Gold for wins
} as const;

/**
 * Generate chess board image URL with optional move highlighting
 * Uses lichess for better customization (lastMove highlighting)
 */
export function getBoardImageUrl(
  fen: string,
  orientation: 'white' | 'black' = 'white',
  lastMove?: string,
  selectedSquare?: string
): string {
  const encodedFen = encodeURIComponent(fen);

  // Use lichess for move highlighting support
  // Format: https://lichess1.org/export/fen.gif?fen=...&lastMove=e2e4&orientation=white
  let url = `https://lichess1.org/export/fen.gif?fen=${encodedFen}`;

  // Add orientation (lichess uses 'white' or 'black')
  url += `&orientation=${orientation}`;

  // Add last move highlighting (format: e2e4)
  if (lastMove) {
    // Convert SAN to UCI if needed (simple cases)
    const uciMove = lastMove.replace(/[+#x=KQRBN]/gi, '').toLowerCase();
    if (uciMove.length >= 4) {
      url += `&lastMove=${uciMove}`;
    }
  }

  // Add selected square highlighting via lastMove (trick: same square twice)
  if (selectedSquare) {
    url += `&lastMove=${selectedSquare}${selectedSquare}`;
  }

  // Theme options - use green theme for kid-friendly look
  url += '&theme=green&piece=cburnett';

  return url;
}

/**
 * Generate chess.com board URL (fallback, no highlighting)
 */
export function getChessComBoardUrl(fen: string, orientation: 'white' | 'black' = 'white'): string {
  const encodedFen = encodeURIComponent(fen);
  const flip = orientation === 'black' ? '&flip=true' : '';
  return `https://www.chess.com/dynboard?fen=${encodedFen}&board=green&piece=neo&size=3${flip}`;
}

/**
 * Embed with optional components response type
 */
export interface EmbedWithComponents {
  embed: DiscordEmbed;
  components?: ActionRow[];
}

/**
 * Create board embed for Discord
 * When showMoveButtons is true, includes piece selection buttons
 */
export function createBoardEmbed(
  game: Game,
  playerName: string,
  isPlayerTurn: boolean,
  isCheck: boolean = false,
  showMoveButtons: boolean = false,
  lastMove?: string
): EmbedWithComponents {
  const colorEmoji = game.player_color === 'white' ? '\u2b1c' : '\u2b1b';
  const turnText = isPlayerTurn ? 'Du bist am Zug!' : 'Der Bot denkt nach...';
  const checkText = isCheck ? '\u265a **Schach!**\n\n' : '';

  const embed: DiscordEmbed = {
    title: `${colorEmoji} Schachpartie`,
    description: `${checkText}${turnText}${isPlayerTurn && showMoveButtons ? '\n\nWaehle eine Figur:' : ''}`,
    color: isCheck ? COLORS.WARNING : COLORS.INFO,
    image: {
      url: getBoardImageUrl(game.fen, game.player_color, lastMove),
    },
    footer: {
      text: `Bot-Level: ~${game.bot_elo} ELO`,
    },
  };

  // Build components if player's turn and buttons requested
  let components: ActionRow[] | undefined;
  if (isPlayerTurn && showMoveButtons) {
    const pieceButtons = createPieceSelectionButtons(game.fen, game.player_color);
    components = [
      ...pieceButtons,
      createQuickActionButtons(),
    ];
    // Discord max 5 action rows
    if (components.length > 5) {
      components = components.slice(0, 5);
    }
  } else if (isPlayerTurn) {
    components = [createQuickActionButtons()];
  }

  return { embed, components };
}

/**
 * Create game start embed
 * Includes piece selection buttons if it's player's turn
 */
export function createGameStartEmbed(
  game: Game,
  playerName: string,
  botFirstMove?: string
): EmbedWithComponents {
  const colorEmoji = game.player_color === 'white' ? '\u2b1c' : '\u2b1b';
  const colorName = game.player_color === 'white' ? 'Weiss' : 'Schwarz';

  let description = `${colorEmoji} **Neue Partie gestartet!**\n\n`;
  description += `Du spielst ${colorName}.\n`;
  description += `Mein Level: ~${game.bot_elo} ELO\n\n`;

  if (botFirstMove) {
    description += `Mein erster Zug: **${botFirstMove}**\n\n`;
    description += `Jetzt bist du dran! Waehle eine Figur:`;
  } else {
    description += `Du bist am Zug! Waehle eine Figur:`;
  }

  const embed: DiscordEmbed = {
    title: `\u265e Willkommen, ${playerName}!`,
    description,
    color: COLORS.SUCCESS,
    image: {
      url: getBoardImageUrl(game.fen, game.player_color, botFirstMove),
    },
    footer: {
      text: 'Tipp: Klicke auf eine Figur um sie zu bewegen!',
    },
  };

  // Build components - piece buttons + quick actions
  const pieceButtons = createPieceSelectionButtons(game.fen, game.player_color);
  let components: ActionRow[] = [
    ...pieceButtons,
    createQuickActionButtons(),
  ];
  // Discord max 5 action rows
  if (components.length > 5) {
    components = components.slice(0, 5);
  }

  return { embed, components };
}

/**
 * Create bot move embed
 */
export function createBotMoveEmbed(
  game: Game,
  playerMove: string,
  botMove: string,
  isCheck: boolean = false
): DiscordEmbed {
  const checkText = isCheck ? '\n\n\u265a **Schach!**' : '';

  return {
    title: '\u265e Zug gespielt!',
    description: `Dein Zug: **${playerMove}**\nMein Zug: **${botMove}**${checkText}\n\nDu bist am Zug!`,
    color: COLORS.INFO,
    image: {
      url: getBoardImageUrl(game.fen, game.player_color),
    },
  };
}

/**
 * Create player move only embed (when game ends after player move)
 */
export function createPlayerMoveEmbed(
  game: Game,
  playerMove: string
): DiscordEmbed {
  return {
    title: '\u265e Zug gespielt!',
    description: `Dein Zug: **${playerMove}**`,
    color: COLORS.INFO,
    image: {
      url: getBoardImageUrl(game.fen, game.player_color),
    },
  };
}

/**
 * Create victory embed (player wins)
 */
export function createVictoryEmbed(
  game: Game,
  playerName: string,
  oldElo: number,
  newElo: number
): DiscordEmbed {
  const eloDiff = newElo - oldElo;
  const eloText = eloDiff > 0 ? `+${eloDiff}` : `${eloDiff}`;

  return {
    title: '\ud83c\udfc6 Schachmatt! Du hast gewonnen!',
    description:
      `**Super gespielt, ${playerName}!** \ud83c\udf89\n\n` +
      `Du hast den Bot besiegt!\n\n` +
      `\ud83d\udcc8 **ELO:** ${oldElo} \u2192 ${newElo} (${eloText})\n\n` +
      `Bereit fuer die naechste Partie? Nutze \`/newgame\`!`,
    color: COLORS.GOLD,
    image: {
      url: getBoardImageUrl(game.fen, game.player_color),
    },
    footer: {
      text: 'Weiter so! Du wirst immer besser!',
    },
  };
}

/**
 * Create defeat embed (bot wins)
 */
export function createDefeatEmbed(
  game: Game,
  playerName: string,
  oldElo: number,
  newElo: number
): DiscordEmbed {
  const eloDiff = newElo - oldElo;

  return {
    title: '\u265a Schachmatt!',
    description:
      `Diesmal habe ich gewonnen, ${playerName}.\n\n` +
      `Aber keine Sorge - du lernst mit jeder Partie! \ud83d\udcaa\n\n` +
      `\ud83d\udcc9 **ELO:** ${oldElo} \u2192 ${newElo} (${eloDiff})\n\n` +
      `Bereit fuer einen neuen Versuch? Nutze \`/newgame\`!`,
    color: COLORS.ERROR,
    image: {
      url: getBoardImageUrl(game.fen, game.player_color),
    },
    footer: {
      text: 'Uebung macht den Meister!',
    },
  };
}

/**
 * Create draw embed
 */
export function createDrawEmbed(
  game: Game,
  reason: 'stalemate' | 'insufficient' | 'repetition' | 'fifty-move' | 'agreement'
): DiscordEmbed {
  const reasonTexts: Record<string, string> = {
    stalemate: 'Patt! Keine legalen Zuege mehr.',
    insufficient: 'Nicht genug Material fuer ein Matt.',
    repetition: 'Dreifache Stellungswiederholung.',
    'fifty-move': '50-Zuege-Regel.',
    agreement: 'Remis vereinbart.',
  };

  return {
    title: '\ud83e\udd1d Remis!',
    description:
      `Das Spiel endet unentschieden.\n\n` +
      `**Grund:** ${reasonTexts[reason] || 'Unentschieden'}\n\n` +
      `Spannende Partie! Bereit fuer die naechste? Nutze \`/newgame\`!`,
    color: COLORS.INFO,
    image: {
      url: getBoardImageUrl(game.fen, game.player_color),
    },
  };
}

/**
 * Create resign embed
 */
export function createResignEmbed(
  oldElo: number,
  newElo: number
): DiscordEmbed {
  const eloDiff = newElo - oldElo;

  return {
    title: '\ud83c\udff3\ufe0f Aufgegeben',
    description:
      `Du hast die Partie aufgegeben.\n\n` +
      `Das ist okay - manchmal ist es besser, neu anzufangen!\n\n` +
      `\ud83d\udcc9 **ELO:** ${oldElo} \u2192 ${newElo} (${eloDiff})\n\n` +
      `Bereit fuer eine neue Partie? Nutze \`/newgame\`!`,
    color: COLORS.WARNING,
    footer: {
      text: 'Jede Niederlage ist eine Lektion!',
    },
  };
}

/**
 * Create stats embed
 */
export function createStatsEmbed(player: Player): DiscordEmbed {
  const total = player.games_played;
  const winRate = total > 0 ? Math.round((player.wins / total) * 100) : 0;
  const level = getEloDescription(player.estimated_elo);

  // Create a simple progress bar
  const progressBarLength = 10;
  const filledBars = Math.round((winRate / 100) * progressBarLength);
  const progressBar = '\u2588'.repeat(filledBars) + '\u2591'.repeat(progressBarLength - filledBars);

  return {
    title: '\ud83d\udcca Deine Statistik',
    description:
      `**Level:** ${player.estimated_elo} ELO\n` +
      `*${level}*\n\n` +
      `**Partien gespielt:** ${total}\n` +
      `\u2705 Siege: ${player.wins}\n` +
      `\u274c Niederlagen: ${player.losses}\n` +
      `\u2796 Remis: ${player.draws}\n\n` +
      `**Siegquote:** ${winRate}%\n` +
      `[${progressBar}]`,
    color: COLORS.INFO,
    footer: {
      text: player.display_name || player.username || 'Schachspieler',
    },
  };
}

/**
 * Create level embed
 */
export function createLevelEmbed(player: Player): DiscordEmbed {
  const level = getEloDescription(player.estimated_elo);
  const skillLevel = player.skill_level;

  // Show level progression
  const levels = [
    { name: 'Anfaenger', min: 0, max: 999 },
    { name: 'Einsteiger', min: 1000, max: 1199 },
    { name: 'Fortgeschrittener Anfaenger', min: 1200, max: 1399 },
    { name: 'Klubspieler', min: 1400, max: 1599 },
    { name: 'Starker Klubspieler', min: 1600, max: 1799 },
    { name: 'Experte', min: 1800, max: 1999 },
    { name: 'Meisterkandidat', min: 2000, max: 2199 },
    { name: 'Meister', min: 2200, max: 3000 },
  ];

  const currentLevelIndex = levels.findIndex(l =>
    player.estimated_elo >= l.min && player.estimated_elo <= l.max
  );

  let progressText = '';
  if (currentLevelIndex < levels.length - 1) {
    const currentLevel = levels[currentLevelIndex];
    const nextLevel = levels[currentLevelIndex + 1];
    const pointsNeeded = nextLevel.min - player.estimated_elo;
    progressText = `\n\nNoch ${pointsNeeded} ELO bis zum naechsten Level: *${nextLevel.name}*`;
  }

  return {
    title: '\ud83c\udfaf Dein Level',
    description:
      `**${player.estimated_elo} ELO**\n` +
      `*${level}*\n\n` +
      `Skill-Stufe: ${skillLevel}/20${progressText}`,
    color: COLORS.INFO,
    footer: {
      text: 'Spiel mehr Partien um aufzusteigen!',
    },
  };
}

/**
 * Create error embed
 */
export function createErrorEmbed(
  title: string,
  description: string
): DiscordEmbed {
  return {
    title: `\u274c ${title}`,
    description,
    color: COLORS.ERROR,
  };
}

/**
 * Create invalid move embed with suggestions
 */
export function createInvalidMoveEmbed(
  attemptedMove: string,
  suggestions: string[]
): DiscordEmbed {
  let description = `**"${attemptedMove}"** ist kein gueltiger Zug.`;

  if (suggestions.length > 0) {
    description += `\n\nMeintest du vielleicht:\n`;
    suggestions.forEach(s => {
      description += `\u2022 \`${s}\`\n`;
    });
  }

  description += `\n\ud83d\udca1 **Tipp:** Nutze \`/board\` um das aktuelle Brett zu sehen.`;

  return {
    title: '\u274c Ungueltiger Zug',
    description,
    color: COLORS.ERROR,
    footer: {
      text: 'Beispiele: e4, Nf3, O-O, exd5',
    },
  };
}

/**
 * Create no game embed
 */
export function createNoGameEmbed(): DiscordEmbed {
  return {
    title: '\u265e Keine aktive Partie',
    description:
      `Du hast gerade keine laufende Partie.\n\n` +
      `Starte eine neue mit \`/newgame\`!`,
    color: COLORS.INFO,
  };
}

/**
 * Create already has game embed
 */
export function createAlreadyHasGameEmbed(): DiscordEmbed {
  return {
    title: '\u265e Aktive Partie vorhanden',
    description:
      `Du hast bereits eine laufende Partie!\n\n` +
      `Nutze \`/board\` um das Brett zu sehen, oder\n` +
      `\`/resign\` um aufzugeben und eine neue zu starten.`,
    color: COLORS.WARNING,
  };
}

/**
 * Create welcome embed
 */
export function createWelcomeEmbed(playerName: string): DiscordEmbed {
  return {
    title: `\u265e Willkommen bei ChessBro, ${playerName}!`,
    description:
      `Ich bin dein Schachpartner und passe mich deinem Spielniveau an.\n\n` +
      `**Befehle:**\n` +
      `\`/newgame\` - Neue Partie starten\n` +
      `\`/move <zug>\` - Einen Zug machen (z.B. \`/move e4\`)\n` +
      `\`/board\` - Brett anzeigen\n` +
      `\`/stats\` - Deine Statistik\n` +
      `\`/level\` - Dein aktuelles Level\n` +
      `\`/resign\` - Aufgeben\n\n` +
      `Bereit? Starte mit \`/newgame\`!`,
    color: COLORS.SUCCESS,
    footer: {
      text: 'Viel Spass beim Spielen!',
    },
  };
}

/**
 * Create piece selected embed - shows destination options
 * Displayed after player clicks on a piece
 */
export function createPieceSelectedEmbed(
  game: Game,
  selectedSquare: string,
  pieceType: string
): EmbedWithComponents {
  const colorEmoji = game.player_color === 'white' ? '\u2b1c' : '\u2b1b';
  const pieceName = PIECE_NAMES_DE[pieceType] || pieceType;

  const embed: DiscordEmbed = {
    title: `${colorEmoji} ${pieceName} auf ${selectedSquare.toUpperCase()} ausgewaehlt`,
    description: `Wohin soll die Figur ziehen?\n\n` +
                 `Waehle ein Zielfeld:`,
    color: COLORS.INFO,
    image: {
      url: getBoardImageUrl(game.fen, game.player_color, undefined, selectedSquare),
    },
    footer: {
      text: 'Tipp: Rote Buttons bedeuten Schlagen!',
    },
  };

  const components = createDestinationButtons(game.fen, selectedSquare);

  // Ensure max 5 rows
  return { embed, components: components.slice(0, 5) };
}

/**
 * Create promotion embed - shows promotion piece options
 * Displayed when pawn reaches the last rank
 */
export function createPromotionEmbed(
  game: Game,
  fromSquare: string,
  toSquare: string
): EmbedWithComponents {
  const colorEmoji = game.player_color === 'white' ? '\u2b1c' : '\u2b1b';

  const embed: DiscordEmbed = {
    title: `${colorEmoji} Bauernumwandlung!`,
    description: `Dein Bauer erreicht ${toSquare.toUpperCase()}!\n\n` +
                 `\ud83c\udf1f **Super gemacht!** Waehle jetzt, in welche Figur dein Bauer verwandelt werden soll:`,
    color: COLORS.GOLD,
    image: {
      url: getBoardImageUrl(game.fen, game.player_color, undefined, fromSquare),
    },
    footer: {
      text: 'Tipp: Die Dame ist die staerkste Figur!',
    },
  };

  // createPromotionButtons returns a single ActionRow
  const components = [createPromotionButtons(fromSquare, toSquare)];

  return { embed, components };
}

/**
 * Create resign confirmation embed
 * Shows before actually resigning
 */
export function createResignConfirmEmbed(): EmbedWithComponents {
  const embed: DiscordEmbed = {
    title: '\ud83e\udd14 Wirklich aufgeben?',
    description: `Bist du sicher, dass du aufgeben moechtest?\n\n` +
                 `Das Spiel wird als Niederlage gewertet und du verlierst ELO-Punkte.\n\n` +
                 `Vielleicht gibt es noch eine Chance! \ud83d\udcaa`,
    color: COLORS.WARNING,
    footer: {
      text: 'Manchmal ist es besser, weiterzukaempfen!',
    },
  };

  const components = [createConfirmResignButtons()];

  return { embed, components };
}

/**
 * Create bot move embed with buttons
 */
export function createBotMoveEmbedWithButtons(
  game: Game,
  playerMove: string,
  botMove: string,
  isCheck: boolean = false
): EmbedWithComponents {
  const checkText = isCheck ? '\n\n\u265a **Schach!**' : '';

  const embed: DiscordEmbed = {
    title: '\u265e Zug gespielt!',
    description: `Dein Zug: **${playerMove}**\nMein Zug: **${botMove}**${checkText}\n\nDu bist am Zug! Waehle eine Figur:`,
    color: COLORS.INFO,
    image: {
      url: getBoardImageUrl(game.fen, game.player_color, botMove),
    },
  };

  // Build components - piece buttons + quick actions
  const pieceButtons = createPieceSelectionButtons(game.fen, game.player_color);
  let components: ActionRow[] = [
    ...pieceButtons,
    createQuickActionButtons(),
  ];
  if (components.length > 5) {
    components = components.slice(0, 5);
  }

  return { embed, components };
}

/**
 * Create victory embed with new game button
 */
export function createVictoryEmbedWithButtons(
  game: Game,
  playerName: string,
  oldElo: number,
  newElo: number
): EmbedWithComponents {
  const eloDiff = newElo - oldElo;
  const eloText = eloDiff > 0 ? `+${eloDiff}` : `${eloDiff}`;

  const embed: DiscordEmbed = {
    title: '\ud83c\udfc6 Schachmatt! Du hast gewonnen!',
    description:
      `**Super gespielt, ${playerName}!** \ud83c\udf89\n\n` +
      `Du hast den Bot besiegt!\n\n` +
      `\ud83d\udcc8 **ELO:** ${oldElo} \u2192 ${newElo} (${eloText})\n\n` +
      `Bereit fuer die naechste Partie?`,
    color: COLORS.GOLD,
    image: {
      url: getBoardImageUrl(game.fen, game.player_color),
    },
    footer: {
      text: 'Weiter so! Du wirst immer besser!',
    },
  };

  const components = [createNewGameButtons()];

  return { embed, components };
}

/**
 * Create defeat embed with new game button
 */
export function createDefeatEmbedWithButtons(
  game: Game,
  playerName: string,
  oldElo: number,
  newElo: number
): EmbedWithComponents {
  const eloDiff = newElo - oldElo;

  const embed: DiscordEmbed = {
    title: '\u265a Schachmatt!',
    description:
      `Diesmal habe ich gewonnen, ${playerName}.\n\n` +
      `Aber keine Sorge - du lernst mit jeder Partie! \ud83d\udcaa\n\n` +
      `\ud83d\udcc9 **ELO:** ${oldElo} \u2192 ${newElo} (${eloDiff})\n\n` +
      `Bereit fuer einen neuen Versuch?`,
    color: COLORS.ERROR,
    image: {
      url: getBoardImageUrl(game.fen, game.player_color),
    },
    footer: {
      text: 'Uebung macht den Meister!',
    },
  };

  const components = [createNewGameButtons()];

  return { embed, components };
}

/**
 * Create draw embed with new game button
 */
export function createDrawEmbedWithButtons(
  game: Game,
  reason: 'stalemate' | 'insufficient' | 'repetition' | 'fifty-move' | 'agreement'
): EmbedWithComponents {
  const reasonTexts: Record<string, string> = {
    stalemate: 'Patt! Keine legalen Zuege mehr.',
    insufficient: 'Nicht genug Material fuer ein Matt.',
    repetition: 'Dreifache Stellungswiederholung.',
    'fifty-move': '50-Zuege-Regel.',
    agreement: 'Remis vereinbart.',
  };

  const embed: DiscordEmbed = {
    title: '\ud83e\udd1d Remis!',
    description:
      `Das Spiel endet unentschieden.\n\n` +
      `**Grund:** ${reasonTexts[reason] || 'Unentschieden'}\n\n` +
      `Spannende Partie! Bereit fuer die naechste?`,
    color: COLORS.INFO,
    image: {
      url: getBoardImageUrl(game.fen, game.player_color),
    },
  };

  const components = [createNewGameButtons()];

  return { embed, components };
}

/**
 * Create resign embed with new game button
 */
export function createResignEmbedWithButtons(
  oldElo: number,
  newElo: number
): EmbedWithComponents {
  const eloDiff = newElo - oldElo;

  const embed: DiscordEmbed = {
    title: '\ud83c\udff3\ufe0f Aufgegeben',
    description:
      `Du hast die Partie aufgegeben.\n\n` +
      `Das ist okay - manchmal ist es besser, neu anzufangen!\n\n` +
      `\ud83d\udcc9 **ELO:** ${oldElo} \u2192 ${newElo} (${eloDiff})\n\n` +
      `Bereit fuer eine neue Partie?`,
    color: COLORS.WARNING,
    footer: {
      text: 'Jede Niederlage ist eine Lektion!',
    },
  };

  const components = [createNewGameButtons()];

  return { embed, components };
}

/**
 * Discord embed type
 */
export interface DiscordEmbed {
  title?: string;
  description?: string;
  color?: number;
  image?: {
    url: string;
  };
  thumbnail?: {
    url: string;
  };
  footer?: {
    text: string;
    icon_url?: string;
  };
  fields?: Array<{
    name: string;
    value: string;
    inline?: boolean;
  }>;
  timestamp?: string;
}
