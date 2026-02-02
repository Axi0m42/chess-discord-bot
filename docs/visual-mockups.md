# ChessBro Visual Mockups

## Discord Message Mockups

This document shows exactly how the new button-based interface will appear in Discord.

---

## 1. Start Game Flow

### Step 1a: User types `/play`

```
+===========================================================+
|                                                           |
|  CHESSBRO                                     [Bot icon]  |
|  ---------------------------------------------------------+
|                                                           |
|  Bereit fuer eine Partie Schach, @PlayerName?            |
|                                                           |
|  Waehle deine Farbe:                                     |
|                                                           |
|  +---------------------------------------------------+   |
|  |                                                   |   |
|  | [  Weisse Figuren  ]    [  Schwarze Figuren  ]   |   |
|  |   (Du beginnst)           (Ich beginne)          |   |
|  |                                                   |   |
|  +---------------------------------------------------+   |
|  |                                                   |   |
|  | [        Ueberrasch mich!        ]               |   |
|  |                                                   |   |
|  +---------------------------------------------------+   |
|                                                           |
+===========================================================+
```

### Step 1b: Game Started (Player is White)

```
+===========================================================+
|                                                           |
|  WILLKOMMEN, @PLAYERNAME!                                |
|  ---------------------------------------------------------+
|                                                           |
|  Neue Partie gestartet!                                  |
|                                                           |
|  Du spielst Weiss.                                       |
|  Bot-Level: ~1200 ELO                                    |
|                                                           |
|  Du bist am Zug!                                         |
|                                                           |
|  +---------------------------------------------------+   |
|  |                                                   |   |
|  |        [CHESS BOARD IMAGE]                       |   |
|  |                                                   |   |
|  |     8  r n b q k b n r                           |   |
|  |     7  p p p p p p p p                           |   |
|  |     6  . . . . . . . .                           |   |
|  |     5  . . . . . . . .                           |   |
|  |     4  . . . . . . . .                           |   |
|  |     3  . . . . . . . .                           |   |
|  |     2  P P P P P P P P                           |   |
|  |     1  R N B Q K B N R                           |   |
|  |        a b c d e f g h                           |   |
|  |                                                   |   |
|  +---------------------------------------------------+   |
|                                                           |
|  Waehle eine Figur zum Bewegen:                          |
|                                                           |
|  +---------------------------------------------------+   |
|  | [Bauer A2] [Bauer B2] [Bauer C2] [Bauer D2] [Bauer E2]|
|  +---------------------------------------------------+   |
|  | [Bauer F2] [Bauer G2] [Bauer H2] [Springer B1] [Springer G1]|
|  +---------------------------------------------------+   |
|  |                                                   |   |
|  | [Hinweis (3)]  [Rueckgaengig]  [Aufgeben]        |   |
|  |                                                   |   |
|  +---------------------------------------------------+   |
|                                                           |
|  Tipp: Nutze /board um das Brett anzuzeigen              |
|                                                           |
+===========================================================+
```

---

## 2. Making a Move

### Step 2a: Player Clicked "Bauer E2"

```
+===========================================================+
|                                                           |
|  BAUER AUF E2 GEWAEHLT                                   |
|  ---------------------------------------------------------+
|                                                           |
|  Wohin soll der Bauer ziehen?                            |
|                                                           |
|  +---------------------------------------------------+   |
|  |                                                   |   |
|  |        [CHESS BOARD IMAGE]                       |   |
|  |        (with E2 highlighted)                     |   |
|  |                                                   |   |
|  +---------------------------------------------------+   |
|                                                           |
|  +---------------------------------------------------+   |
|  |                                                   |   |
|  | [   E3   ]    [   E4 (2 Felder!)   ]             |   |
|  |                                                   |   |
|  +---------------------------------------------------+   |
|  |                                                   |   |
|  | [  <-- Andere Figur waehlen  ]                   |   |
|  |                                                   |   |
|  +---------------------------------------------------+   |
|                                                           |
+===========================================================+
```

### Step 2b: Player Clicked "E4" - Move Made

```
+===========================================================+
|                                                           |
|  ZUG GESPIELT!                                           |
|  ---------------------------------------------------------+
|                                                           |
|  Dein Zug: e4                                            |
|  Mein Zug: e5                                            |
|                                                           |
|  Du bist am Zug!                                         |
|                                                           |
|  +---------------------------------------------------+   |
|  |                                                   |   |
|  |        [CHESS BOARD IMAGE]                       |   |
|  |        (1.e4 e5 position)                        |   |
|  |                                                   |   |
|  |     8  r n b q k b n r                           |   |
|  |     7  p p p p . p p p                           |   |
|  |     6  . . . . . . . .                           |   |
|  |     5  . . . . p . . .   <-- Black's pawn        |   |
|  |     4  . . . . P . . .   <-- Your pawn           |   |
|  |     3  . . . . . . . .                           |   |
|  |     2  P P P P . P P P                           |   |
|  |     1  R N B Q K B N R                           |   |
|  |        a b c d e f g h                           |   |
|  |                                                   |   |
|  +---------------------------------------------------+   |
|                                                           |
|  Waehle eine Figur:                                      |
|                                                           |
|  +---------------------------------------------------+   |
|  | [Bauer A2] [Bauer B2] [Bauer C2] [Bauer D2] [Bauer F2]|
|  +---------------------------------------------------+   |
|  | [Bauer G2] [Bauer H2] [Springer B1] [Springer G1] [Laeufer C1]|
|  +---------------------------------------------------+   |
|  | [Laeufer F1] [Dame D1] [Koenig E1]                |   |
|  +---------------------------------------------------+   |
|  |                                                   |   |
|  | [Hinweis (3)]  [Rueckgaengig]  [Aufgeben]        |   |
|  |                                                   |   |
|  +---------------------------------------------------+   |
|                                                           |
+===========================================================+
```

---

## 3. Capture Move

### Knight Can Capture

```
+===========================================================+
|                                                           |
|  SPRINGER AUF F3 GEWAEHLT                                |
|  ---------------------------------------------------------+
|                                                           |
|  Wohin soll der Springer ziehen?                         |
|                                                           |
|  +---------------------------------------------------+   |
|  |                                                   |   |
|  |        [CHESS BOARD IMAGE]                       |   |
|  |        (with F3 highlighted, capture on E5)      |   |
|  |                                                   |   |
|  +---------------------------------------------------+   |
|                                                           |
|  +---------------------------------------------------+   |
|  |                                                   |   |
|  | [  G5  ]  [  H4  ]  [  E1  ]  [  G1  ]  [  D4  ] |   |
|  |                                                   |   |
|  +---------------------------------------------------+   |
|  |                                                   |   |
|  | [   SCHLAGEN E5!   ]   <-- Red button, stands out|   |
|  |                                                   |   |
|  +---------------------------------------------------+   |
|  |                                                   |   |
|  | [  <-- Andere Figur waehlen  ]                   |   |
|  |                                                   |   |
|  +---------------------------------------------------+   |
|                                                           |
+===========================================================+
```

---

## 4. Check Warning

```
+===========================================================+
|                                                           |
|  ACHTUNG! DEIN KOENIG STEHT IM SCHACH!                   |
|  ---------------------------------------------------------+
|  [YELLOW WARNING COLOR]                                   |
|                                                           |
|  Du MUSST deinen Koenig schuetzen!                       |
|                                                           |
|  +---------------------------------------------------+   |
|  |                                                   |   |
|  |        [CHESS BOARD IMAGE]                       |   |
|  |        (King highlighted in red)                 |   |
|  |                                                   |   |
|  +---------------------------------------------------+   |
|                                                           |
|  Sichere Zuege:                                          |
|                                                           |
|  +---------------------------------------------------+   |
|  |                                                   |   |
|  | [Blockieren mit Laeufer D5]                      |   |
|  |                                                   |   |
|  +---------------------------------------------------+   |
|  |                                                   |   |
|  | [Koenig nach F1 ziehen]                          |   |
|  |                                                   |   |
|  +---------------------------------------------------+   |
|  |                                                   |   |
|  | [Angreifer schlagen mit Dame]                    |   |
|  |                                                   |   |
|  +---------------------------------------------------+   |
|                                                           |
|  Tipp: Bei Schach musst du den Koenig schuetzen!        |
|                                                           |
+===========================================================+
```

---

## 5. Pawn Promotion

```
+===========================================================+
|                                                           |
|  BAUER-UMWANDLUNG!                                       |
|  ---------------------------------------------------------+
|  [GREEN SUCCESS COLOR]                                    |
|                                                           |
|  Dein Bauer hat das Ende erreicht!                       |
|  Waehle eine neue Figur:                                 |
|                                                           |
|  +---------------------------------------------------+   |
|  |                                                   |   |
|  |        [CHESS BOARD IMAGE]                       |   |
|  |        (Pawn on 8th rank)                        |   |
|  |                                                   |   |
|  +---------------------------------------------------+   |
|                                                           |
|  +---------------------------------------------------+   |
|  |                                                   |   |
|  | [Dame (Beste!)] [Turm] [Laeufer] [Springer]      |   |
|  |    (green)      (blue)  (blue)    (blue)         |   |
|  |                                                   |   |
|  +---------------------------------------------------+   |
|                                                           |
|  Tipp: Die Dame ist meistens die beste Wahl!            |
|                                                           |
+===========================================================+
```

---

## 6. Castling

```
+===========================================================+
|                                                           |
|  KOENIG AUF E1 GEWAEHLT                                  |
|  ---------------------------------------------------------+
|                                                           |
|  Spezialzug verfuegbar!                                  |
|                                                           |
|  +---------------------------------------------------+   |
|  |                                                   |   |
|  |        [CHESS BOARD IMAGE]                       |   |
|  |        (Shows castling path)                     |   |
|  |                                                   |   |
|  +---------------------------------------------------+   |
|                                                           |
|  +---------------------------------------------------+   |
|  |                                                   |   |
|  | [  KLEINE ROCHADE  ]   Koenig geht nach rechts,  |   |
|  |      (green)           Turm springt drueber!     |   |
|  |                                                   |   |
|  +---------------------------------------------------+   |
|  |                                                   |   |
|  | [  GROSSE ROCHADE  ]   Koenig geht nach links,   |   |
|  |      (green)           Turm springt drueber!     |   |
|  |                                                   |   |
|  +---------------------------------------------------+   |
|                                                           |
|  Oder normal ziehen:                                     |
|                                                           |
|  +---------------------------------------------------+   |
|  |                                                   |   |
|  | [  D1  ]  [  D2  ]  [  E2  ]  [  F1  ]  [  F2  ] |   |
|  |                                                   |   |
|  +---------------------------------------------------+   |
|  |                                                   |   |
|  | [  <-- Andere Figur waehlen  ]                   |   |
|  |                                                   |   |
|  +---------------------------------------------------+   |
|                                                           |
+===========================================================+
```

---

## 7. Game Over - Victory

```
+===========================================================+
|                                                           |
|  SCHACHMATT! DU HAST GEWONNEN!                           |
|  ---------------------------------------------------------+
|  [GOLD COLOR]                                             |
|                                                           |
|  SUPER GESPIELT, @PLAYERNAME!                            |
|                                                           |
|  Du hast den Bot besiegt!                                |
|                                                           |
|  +---------------------------------------------------+   |
|  |                                                   |   |
|  |        [CHESS BOARD IMAGE]                       |   |
|  |        (Final checkmate position)                |   |
|  |                                                   |   |
|  +---------------------------------------------------+   |
|                                                           |
|  ELO: 850 --> 875 (+25)                                  |
|                                                           |
|  +---------------------------------------------------+   |
|  |                                                   |   |
|  | [  NOCHMAL SPIELEN!  ]    [  MEINE STATISTIK  ]  |   |
|  |       (green)                   (grey)            |   |
|  |                                                   |   |
|  +---------------------------------------------------+   |
|                                                           |
|  Weiter so! Du wirst immer besser!                       |
|                                                           |
+===========================================================+
```

---

## 8. Game Over - Defeat

```
+===========================================================+
|                                                           |
|  SCHACHMATT                                              |
|  ---------------------------------------------------------+
|  [RED COLOR]                                              |
|                                                           |
|  Diesmal habe ich gewonnen, @PlayerName.                 |
|                                                           |
|  Aber keine Sorge - du lernst mit jeder Partie!          |
|                                                           |
|  +---------------------------------------------------+   |
|  |                                                   |   |
|  |        [CHESS BOARD IMAGE]                       |   |
|  |        (Final position)                          |   |
|  |                                                   |   |
|  +---------------------------------------------------+   |
|                                                           |
|  ELO: 850 --> 835 (-15)                                  |
|                                                           |
|  +---------------------------------------------------+   |
|  |                                                   |   |
|  | [  NOCHMAL VERSUCHEN!  ]  [  EINFACHER MACHEN  ] |   |
|  |        (green)                  (grey)            |   |
|  |                                                   |   |
|  +---------------------------------------------------+   |
|                                                           |
|  Tipp: Beschuetze deinen Koenig besser!                  |
|                                                           |
+===========================================================+
```

---

## 9. Resign Confirmation

```
+===========================================================+
|                                                           |
|  AUFGEBEN?                                               |
|  ---------------------------------------------------------+
|  [YELLOW WARNING COLOR]                                   |
|                                                           |
|  Bist du sicher, dass du aufgeben moechtest?             |
|                                                           |
|  Das ist okay - manchmal ist es besser, neu anzufangen!  |
|                                                           |
|  +---------------------------------------------------+   |
|  |                                                   |   |
|  | [  JA, AUFGEBEN  ]    [  NEIN, WEITERSPIELEN!  ] |   |
|  |       (red)                    (grey)             |   |
|  |                                                   |   |
|  +---------------------------------------------------+   |
|                                                           |
+===========================================================+
```

---

## 10. Hint Display

```
+===========================================================+
|                                                           |
|  HINWEIS                                                 |
|  ---------------------------------------------------------+
|  [BLUE INFO COLOR]                                        |
|                                                           |
|  Versuch es mit: Springer nach F3!                       |
|                                                           |
|  Das entwickelt deine Figur und                          |
|  kontrolliert wichtige Felder.                           |
|                                                           |
|  +---------------------------------------------------+   |
|  |                                                   |   |
|  | [  AUF DEM BRETT ZEIGEN  ]    [  DANKE!  ]       |   |
|  |         (blue)                   (grey)           |   |
|  |                                                   |   |
|  +---------------------------------------------------+   |
|                                                           |
|  Hinweise uebrig: 2                                      |
|                                                           |
+===========================================================+
```

---

## 11. Stats Screen (`/me`)

```
+===========================================================+
|                                                           |
|  DEINE SCHACH-REISE                                      |
|  ---------------------------------------------------------+
|  [BLUE INFO COLOR]                                        |
|                                                           |
|  @PlayerName                                             |
|                                                           |
|  ---------------------------------------------------------+
|                                                           |
|  LEVEL: Tapferer Springer                                |
|  Rating: 875 ELO                                         |
|  [==========------] 75% bis zum naechsten Level          |
|                                                           |
|  ---------------------------------------------------------+
|                                                           |
|  SPIELE                                                  |
|  Gespielt: 42                                            |
|  Gewonnen: 28 (67%)                                      |
|  Verloren: 12                                            |
|  Unentschieden: 2                                        |
|                                                           |
|  ---------------------------------------------------------+
|                                                           |
|  ERFOLGE                                                 |
|  [Erster Sieg] [10 Spiele] [Schachmatt-Meister]         |
|                                                           |
|  +---------------------------------------------------+   |
|  |                                                   |   |
|  | [  SPIEL STARTEN  ]    [  RANGLISTE  ]           |   |
|  |       (green)              (grey)                 |   |
|  |                                                   |   |
|  +---------------------------------------------------+   |
|                                                           |
+===========================================================+
```

---

## Button Color Legend

| Color | Style | Use Case |
|-------|-------|----------|
| Blurple | PRIMARY (1) | Main piece selection, normal moves |
| Grey | SECONDARY (2) | Navigation, cancel, secondary actions |
| Green | SUCCESS (3) | Positive actions, castling, promotion to Queen |
| Red | DANGER (4) | Captures, resign confirm, check warning |

---

## Emoji Usage

| Emoji | Unicode | Usage |
|-------|---------|-------|
| White Square | white_large_square | White pieces |
| Black Square | black_large_square | Black pieces |
| Horse | horse | Knight |
| Crown | crown | Queen/King |
| Castle | european_castle | Rook, Castling |
| Diamond | diamond_shape_with_a_dot_inside | Bishop |
| Circle | white_circle / black_circle | Pawn |
| Game Die | game_die | Random option |
| Lightbulb | bulb | Hints |
| Flag | flag_white | Resign |
| Chart | bar_chart | Stats |
| Trophy | trophy | Win |
| Arrow | arrow_left | Back/Cancel |
| Check | white_check_mark | Success |
| Cross | x | Error |

---

## Mobile View Considerations

On mobile Discord, buttons stack differently:

```
Desktop: [Button 1] [Button 2] [Button 3] [Button 4] [Button 5]

Mobile:  [Button 1] [Button 2] [Button 3]
         [Button 4] [Button 5]
```

This is handled automatically by Discord, but we should:
1. Keep important buttons in first 3 positions
2. Use short labels (max ~15 characters ideal)
3. Test on actual mobile devices

---

## Interaction Flow Diagram

```
/play
  |
  +--> Color Selection
         |
         +--> [White] --> Start Game (Player's Turn)
         |                    |
         +--> [Black] --> Start Game (Bot Moves First)
         |                    |
         +--> [Random]--> Either of above
                              |
                              v
                    +------------------+
                    |  GAME LOOP       |
                    +------------------+
                              |
        +---------------------+---------------------+
        |                     |                     |
        v                     v                     v
   Piece Selection      Quick Actions         Game Over
        |                     |                     |
        v                     |                     v
   Dest Selection       [Hint/Undo/Resign]    Post-Game
        |                     |                     |
        v                     |                     v
   (Promotion?)               |              [Play Again]
        |                     |                     |
        v                     |                     v
   Execute Move <-------------+               New Game
        |
        v
   Bot Responds
        |
        v
   Back to GAME LOOP
```
