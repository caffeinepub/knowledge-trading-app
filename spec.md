# Specification

## Summary
**Goal:** Replace the existing app with a full-screen 2D top-down desi car racing game with no other UI.

**Planned changes:**
- Replace App.tsx entirely with a full-screen HTML5 Canvas-based 2D top-down racing game
- Show a Start screen with game title, high score, and a Start button featuring rangoli-inspired decorative borders in saffron/green/white
- Player controls a desi-themed car (Ambassador, Maruti 800, Tata Nano, or auto-rickshaw) using arrow/WASD keys with left/right movement
- Vertically scrolling road with South Asian highway aesthetics (warm asphalt, yellow lane markings) simulates forward movement
- At least 3 distinct desi vehicle sprites appear as oncoming traffic obstacles
- Collision with an obstacle triggers a Game Over screen showing final score and a Play Again button
- Live score counter (distance traveled) displayed in a bold HUD; high score persisted in localStorage
- Game speed gradually increases over time for rising difficulty
- Parallax-scrolling background scenery (trees, roadside stalls/silhouettes) flanks the road
- Apply vibrant festive desi visual style throughout: colorful road, saffron/green/white accents, decorative motifs on overlay screens

**User-visible outcome:** The app loads directly into a festive desi-themed car racing game where the player dodges oncoming traffic, watches their score climb, and competes against their personal high score — with no other UI present.
