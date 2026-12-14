# ⚔ Battle Chess 1988 — Online Animated Edition

A faithful online tribute to Interplay's classic **1988 Battle Chess**, built as a zero-dependency static HTML5 Canvas + WebAudio game ready to play straight from **GitHub Pages**.

## Features
- **Two Complete Animated 16-bit Pixel Art Themes (Switch Anytime!)**:
  - **Medieval 1988 Army**: 12 animated character sprite sheets (Royal Silver/Blue vs. Obsidian/Crimson) including the iconic **Living Stone Castle Rook** that morphs from a stone turret into a stomping golem, Mounted Knights, Sorceress Queens, Warrior Clerics, Royal Monarchs, and animated castle torches.
  - **Futuristic 2188 Cyber-Mecha Army**: 12 animated sci-fi character sprite sheets (**Cyber Troopers** with holo-shields & energy sabers, **Defense Turret → Heavy Assault Mech** Rooks, **Anti-Grav Hover-Bike Lancer** Knights, **Techno-Psion** Bishops with floating holo-rings & Tesla staffs, **AI Valkyrie Empress** Queens with holo-wings & quantum beams, and **Exo-Commander** Kings with holo-capes & plasma claymores), plus a **Starship Command Bridge** arena, animated plasma beacons, and a futuristic title banner!
  - **24 animated sprite sheets total** (5 animation states each: `idle`, `walk`, `attack`, `death`, `victory` — 864 hand-crafted pixel-art frames!).
- **Choreographed Battle Chess Combat**:
  - Pieces walk, gallop, leap, and transform across the 2.5D perspective stone chessboard.
  - Captures trigger live animated duels with weapon parries, Queen arcane lightning bolts, Bishop divine/dark smites, Rook seismic stone smashes, Knight jousting charges, and dramatic death animations (crowns, mitres, and shields flying off; Rooks crumbling into stone rubble!).
- **Complete Chess Rules & AI**:
  - Full legal move generation: Castling (animated King + Rook golem choreography), En Passant, Pawn Promotion (with animated choice modal), Check, Checkmate, Stalemate, Threefold Repetition, 50-Move Rule, and Insufficient Material.
  - **1P vs Computer AI** (Squire, Knight, Grandmaster levels using Alpha-Beta pruning + Quiescence search + Piece-Square Tables).
  - **2P Local (Pass & Play)** and **AI vs AI Attract Mode**.
  - **3D Perspective / 2D Classic View toggle** (just like the 1988 original), **1x / 2x Speed toggle**, **Undo**, **Flip Board**, **PGN export**, and **Bestiary & Live Duel Arena** to inspect every animated sprite.
- **Retro 1988 WebAudio Synthesizer**:
  - Synthesized footsteps, horse hooves, stone golem stomps, sword clangs, lightning zaps, victory fanfare, and toggleable medieval chiptune music — zero external audio files needed.

## Play on GitHub Pages
This repository is a pure static site with relative asset paths (`./assets/...`, `./js/...`, `./css/...`).
1. Push to GitHub.
2. Go to **Settings → Pages**.
3. Either choose **GitHub Actions** (uses the included `.github/workflows/pages.yml`) or **Deploy from a branch** (`main` / `/ (root)`).
4. Open your GitHub Pages URL and play immediately!

## Regenerating Animated Assets & Running Tests
Requires Node.js 18+ (zero npm packages needed):
```bash
# Regenerate all 12 animated sprite sheets, torches, title banner & manifest.json
node scripts/generate-assets.mjs

# Run chess engine & AI verification tests
node scripts/test-engine.mjs

# Play locally via any static server
python3 -m http.server 8080
```
