  // ─── Scanner panels ──────────────────────────────────────────────────────
  // The zone scanner and big trades are drawn by assets/scanner.js (its own 500 ms timer); here they are only cards
  // on the board.
  panel("scan", { card: "c-scan", sizes: ["2x1", "3x1", "4x1", "2x2", "3x2", "4x2"] });
  panel("big", { card: "c-big", sizes: ["1x1", "1x2", "2x1", "2x2"] });
