import type { Player } from '../types';
import { getEloDescription } from '../engine/elo';

/**
 * Kindgerechte Nachrichten fuer den Discord Schach-Bot (Deutsch)
 */

export const MESSAGES = {
  welcome: (name: string) =>
    `Hallo ${name}! Willkommen bei ChessBro!\n\n` +
    `Ich bin dein Schachpartner und passe mich deinem Spielniveau an.\n\n` +
    `Befehle:\n` +
    `/newgame - Neues Spiel starten\n` +
    `/move - Einen Zug machen\n` +
    `/board - Das Brett anzeigen\n` +
    `/stats - Deine Statistiken\n` +
    `/resign - Aufgeben\n` +
    `/skill - Bot-Schwierigkeit einstellen (1-20)\n\n` +
    `Benutze /move mit Schachnotation (z.B. e4, Nf3, O-O) zum Spielen!`,

  noActiveGame:
    `Du hast gerade kein aktives Spiel.\n` +
    `Starte eines mit /newgame!`,

  gameStarted: (playerColor: 'white' | 'black', botElo: number) => {
    const colorName = playerColor === 'white' ? 'Weiss' : 'Schwarz';
    return `Neues Spiel gestartet!\n\n` +
           `Du spielst als ${colorName}.\n` +
           `Bot-Level: ~${botElo} ELO\n\n` +
           (playerColor === 'white'
             ? `Du bist dran! Benutze /move zum Spielen.`
             : `Ich mache den ersten Zug...`);
  },

  alreadyHaveGame:
    `Du hast bereits ein aktives Spiel!\n` +
    `Beende es mit /resign oder spiele weiter.`,

  yourMove: `Du bist dran!`,

  botMoved: (move: string) =>
    `Mein Zug: **${move}**`,

  invalidMove: (attempted: string, suggestions: string[]) => {
    let msg = `"${attempted}" ist kein gueltiger Zug.`;
    if (suggestions.length > 0) {
      msg += `\n\nMeintest du: ${suggestions.join(', ')}?`;
    }
    msg += `\n\nTipp: Benutze /board um die aktuelle Stellung zu sehen.`;
    return msg;
  },

  notYourTurn:
    `Warte! Ich denke noch nach...`,

  check:
    `Schach!`,

  checkmate: (winner: 'player' | 'bot') =>
    winner === 'player'
      ? `Schachmatt! Du hast gewonnen!\n\nTolles Spiel!`
      : `Schachmatt! Diesmal habe ich gewonnen.\n\nAber du wirst immer besser! Versuch es nochmal mit /newgame`,

  stalemate:
    `Patt! Das Spiel endet unentschieden.\n\n` +
    `Was fuer ein spannendes Spiel!`,

  draw:
    `Remis! Das Spiel endet unentschieden.`,

  resigned:
    `Du hast aufgegeben.\n` +
    `Keine Sorge, das gehoert zum Lernen dazu!\n` +
    `Bereit fuer eine neue Runde? /newgame`,

  stats: (player: Player) => {
    const total = player.games_played;
    const winRate = total > 0 ? Math.round((player.wins / total) * 100) : 0;
    const level = getEloDescription(player.estimated_elo);

    return `**Deine Statistiken**\n\n` +
           `Level: ${player.estimated_elo} ELO (${level})\n` +
           `Schwierigkeitseinstellung: ${player.skill_level}/20\n\n` +
           `Spiele: ${total}\n` +
           `Siege: ${player.wins}\n` +
           `Niederlagen: ${player.losses}\n` +
           `Unentschieden: ${player.draws}\n\n` +
           `Siegquote: ${winRate}%`;
  },

  levelUp: (oldElo: number, newElo: number) =>
    `Level Up! ${oldElo} -> ${newElo} ELO`,

  levelDown: (oldElo: number, newElo: number) =>
    `${oldElo} -> ${newElo} ELO\n` +
    `Weiter so, du lernst mit jedem Spiel dazu!`,

  error:
    `Hoppla, da ist etwas schiefgelaufen. Bitte versuch es nochmal!`,
};

/**
 * Generate board view URL from Lichess
 */
export function getBoardImageUrl(fen: string, lastMove?: string, orientation: 'white' | 'black' = 'white'): string {
  // URL-encode the FEN
  const encodedFen = encodeURIComponent(fen);

  let url = `https://lichess1.org/export/fen.gif?fen=${encodedFen}`;

  // Add orientation (flip board for black)
  if (orientation === 'black') {
    url += '&color=black';
  }

  // Add last move highlight if available
  if (lastMove) {
    url += `&lastMove=${lastMove}`;
  }

  return url;
}
