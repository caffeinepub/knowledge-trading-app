import { useEffect, useRef, useState, useCallback } from 'react';
import type { GameState, Player, TrafficVehicle, SceneryItem, TrafficType } from './types/game';
import { detectCollision } from './utils/collision';
import { getHighScore, setHighScore } from './utils/localStorage';

// ── Constants ──────────────────────────────────────────────────────────────
const CANVAS_WIDTH = 400;
const CANVAS_HEIGHT = 700;

const ROAD_LEFT = 60;
const ROAD_RIGHT = 340;
const ROAD_WIDTH = ROAD_RIGHT - ROAD_LEFT;

const PLAYER_WIDTH = 48;
const PLAYER_HEIGHT = 88;
const PLAYER_Y_OFFSET = 80;

const TRAFFIC_CONFIGS: { type: TrafficType; src: string; w: number; h: number }[] = [
  { type: 'ambassador', src: '/assets/generated/ambassador-car.dim_64x128.png', w: 48, h: 88 },
  { type: 'maruti800', src: '/assets/generated/maruti800-car.dim_64x128.png', w: 44, h: 80 },
  { type: 'autorickshaw', src: '/assets/generated/autorickshaw.dim_64x96.png', w: 44, h: 66 },
];

const LANE_POSITIONS = [
  ROAD_LEFT + ROAD_WIDTH * 0.15,
  ROAD_LEFT + ROAD_WIDTH * 0.38,
  ROAD_LEFT + ROAD_WIDTH * 0.62,
  ROAD_LEFT + ROAD_WIDTH * 0.85,
];

const INITIAL_TRAFFIC_SPEED = 3.5;
const SPEED_INCREMENT = 0.0008;
const SPAWN_INTERVAL_MS = 1400;
const PLAYER_MOVE_SPEED = 5;

// Saffron / India flag palette for canvas drawing
const COLOR_SAFFRON = '#FF9933';
const COLOR_GREEN = '#138808';
const COLOR_WHITE = '#FFFFFF';
const COLOR_ROAD = '#4a4a4a';
const COLOR_ROAD_EDGE = '#888';
const COLOR_LANE_MARK = '#FFD700';
const COLOR_GRASS = '#2d6a2d';
const COLOR_TREE_TRUNK = '#7a4f2a';
const COLOR_TREE_LEAF = '#1a7a1a';
const COLOR_STALL_BODY = '#e8a020';
const COLOR_STALL_ROOF = '#c0392b';

// ── Image preloader ────────────────────────────────────────────────────────
function useImages(srcs: string[]): Map<string, HTMLImageElement> {
  const [images] = useState<Map<string, HTMLImageElement>>(() => {
    const map = new Map<string, HTMLImageElement>();
    srcs.forEach((src) => {
      const img = new Image();
      img.src = src;
      map.set(src, img);
    });
    return map;
  });
  return images;
}

// ── Main App ───────────────────────────────────────────────────────────────
export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const gameStateRef = useRef<GameState>('START');
  const playerRef = useRef<Player>({
    x: CANVAS_WIDTH / 2 - PLAYER_WIDTH / 2,
    y: CANVAS_HEIGHT - PLAYER_Y_OFFSET - PLAYER_HEIGHT,
    width: PLAYER_WIDTH,
    height: PLAYER_HEIGHT,
    speed: PLAYER_MOVE_SPEED,
    targetX: CANVAS_WIDTH / 2 - PLAYER_WIDTH / 2,
  });
  const trafficRef = useRef<TrafficVehicle[]>([]);
  const sceneryRef = useRef<SceneryItem[]>([]);
  const scoreRef = useRef(0);
  const speedMultiplierRef = useRef(1);
  const roadOffsetRef = useRef(0);
  const keysRef = useRef<Set<string>>(new Set());
  const lastSpawnRef = useRef(0);
  const animFrameRef = useRef<number>(0);
  const lastTimeRef = useRef<number>(0);

  const [gameState, setGameState] = useState<GameState>('START');
  const [score, setScore] = useState(0);
  const [highScore, setHighScoreState] = useState(getHighScore);

  const imageSrcs = [
    '/assets/generated/tata-nano-car.dim_64x128.png',
    '/assets/generated/ambassador-car.dim_64x128.png',
    '/assets/generated/maruti800-car.dim_64x128.png',
    '/assets/generated/autorickshaw.dim_64x96.png',
    '/assets/generated/road-tile.dim_256x512.png',
    '/assets/generated/rangoli-border.dim_800x600.png',
  ];
  const images = useImages(imageSrcs);

  // ── Draw helpers ──────────────────────────────────────────────────────────
  const drawRoad = useCallback((ctx: CanvasRenderingContext2D) => {
    // Grass sides
    ctx.fillStyle = COLOR_GRASS;
    ctx.fillRect(0, 0, ROAD_LEFT, CANVAS_HEIGHT);
    ctx.fillRect(ROAD_RIGHT, 0, CANVAS_WIDTH - ROAD_RIGHT, CANVAS_HEIGHT);

    // Road surface
    ctx.fillStyle = COLOR_ROAD;
    ctx.fillRect(ROAD_LEFT, 0, ROAD_WIDTH, CANVAS_HEIGHT);

    // Road edges
    ctx.strokeStyle = COLOR_ROAD_EDGE;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(ROAD_LEFT, 0);
    ctx.lineTo(ROAD_LEFT, CANVAS_HEIGHT);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(ROAD_RIGHT, 0);
    ctx.lineTo(ROAD_RIGHT, CANVAS_HEIGHT);
    ctx.stroke();

    // Dashed lane markings
    const dashLen = 40;
    const gapLen = 30;
    const totalLen = dashLen + gapLen;
    const offset = roadOffsetRef.current % totalLen;

    ctx.strokeStyle = COLOR_LANE_MARK;
    ctx.lineWidth = 3;
    ctx.setLineDash([dashLen, gapLen]);
    ctx.lineDashOffset = -offset;

    // 3 lane dividers
    const laneW = ROAD_WIDTH / 4;
    for (let i = 1; i <= 3; i++) {
      const lx = ROAD_LEFT + laneW * i;
      ctx.beginPath();
      ctx.moveTo(lx, 0);
      ctx.lineTo(lx, CANVAS_HEIGHT);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.lineDashOffset = 0;
  }, []);

  const drawScenery = useCallback((ctx: CanvasRenderingContext2D) => {
    sceneryRef.current.forEach((item) => {
      if (item.type === 'tree') {
        // Trunk
        ctx.fillStyle = COLOR_TREE_TRUNK;
        ctx.fillRect(item.x - 4, item.y + 14, 8, 18);
        // Canopy
        ctx.fillStyle = COLOR_TREE_LEAF;
        ctx.beginPath();
        ctx.arc(item.x, item.y + 10, 16, 0, Math.PI * 2);
        ctx.fill();
        // Highlight
        ctx.fillStyle = '#2aaa2a';
        ctx.beginPath();
        ctx.arc(item.x - 4, item.y + 4, 8, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Stall body
        ctx.fillStyle = COLOR_STALL_BODY;
        ctx.fillRect(item.x - 14, item.y + 8, 28, 20);
        // Roof
        ctx.fillStyle = COLOR_STALL_ROOF;
        ctx.beginPath();
        ctx.moveTo(item.x - 18, item.y + 8);
        ctx.lineTo(item.x, item.y - 4);
        ctx.lineTo(item.x + 18, item.y + 8);
        ctx.closePath();
        ctx.fill();
        // Awning stripes
        ctx.fillStyle = '#fff';
        for (let s = 0; s < 3; s++) {
          ctx.fillRect(item.x - 14 + s * 10, item.y + 8, 4, 20);
        }
      }
    });
  }, []);

  const drawVehicle = useCallback(
    (ctx: CanvasRenderingContext2D, src: string, x: number, y: number, w: number, h: number) => {
      const img = images.get(src);
      if (img && img.complete && img.naturalWidth > 0) {
        ctx.drawImage(img, x, y, w, h);
      } else {
        // Fallback colored rectangle
        ctx.fillStyle = '#e74c3c';
        ctx.fillRect(x, y, w, h);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 10px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('🚗', x + w / 2, y + h / 2 + 4);
      }
    },
    [images]
  );

  const drawHUD = useCallback((ctx: CanvasRenderingContext2D) => {
    const s = Math.floor(scoreRef.current);
    // Score background pill
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.beginPath();
    ctx.roundRect(8, 8, 130, 36, 18);
    ctx.fill();

    ctx.fillStyle = COLOR_WHITE;
    ctx.font = 'bold 18px sans-serif';
    ctx.textAlign = 'left';
    ctx.shadowColor = 'rgba(0,0,0,0.6)';
    ctx.shadowBlur = 4;
    ctx.fillText(`🏁 ${s}m`, 18, 32);
    ctx.shadowBlur = 0;

    // Speed indicator
    const speedPct = Math.min((speedMultiplierRef.current - 1) / 2, 1);
    const barW = 80;
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath();
    ctx.roundRect(CANVAS_WIDTH - barW - 16, 8, barW + 8, 36, 18);
    ctx.fill();

    ctx.fillStyle = '#555';
    ctx.fillRect(CANVAS_WIDTH - barW - 8, 20, barW, 12);
    const grad = ctx.createLinearGradient(CANVAS_WIDTH - barW - 8, 0, CANVAS_WIDTH - 8, 0);
    grad.addColorStop(0, COLOR_GREEN);
    grad.addColorStop(0.5, COLOR_SAFFRON);
    grad.addColorStop(1, '#e74c3c');
    ctx.fillStyle = grad;
    ctx.fillRect(CANVAS_WIDTH - barW - 8, 20, barW * speedPct, 12);
    ctx.fillStyle = COLOR_WHITE;
    ctx.font = 'bold 10px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('SPEED', CANVAS_WIDTH - barW / 2 - 8, 38);
  }, []);

  const drawStartScreen = useCallback(
    (ctx: CanvasRenderingContext2D) => {
      // Background gradient
      const bg = ctx.createLinearGradient(0, 0, 0, CANVAS_HEIGHT);
      bg.addColorStop(0, '#1a0a00');
      bg.addColorStop(0.4, '#3d1a00');
      bg.addColorStop(0.7, '#0a2a0a');
      bg.addColorStop(1, '#001a00');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

      // Rangoli border overlay
      const rangoli = images.get('/assets/generated/rangoli-border.dim_800x600.png');
      if (rangoli && rangoli.complete && rangoli.naturalWidth > 0) {
        ctx.globalAlpha = 0.18;
        ctx.drawImage(rangoli, 0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
        ctx.globalAlpha = 1;
      }

      // Decorative top stripe (India flag colors)
      ctx.fillStyle = COLOR_SAFFRON;
      ctx.fillRect(0, 0, CANVAS_WIDTH, 8);
      ctx.fillStyle = COLOR_WHITE;
      ctx.fillRect(0, 8, CANVAS_WIDTH, 8);
      ctx.fillStyle = COLOR_GREEN;
      ctx.fillRect(0, 16, CANVAS_WIDTH, 8);

      // Bottom stripe
      ctx.fillStyle = COLOR_GREEN;
      ctx.fillRect(0, CANVAS_HEIGHT - 24, CANVAS_WIDTH, 8);
      ctx.fillStyle = COLOR_WHITE;
      ctx.fillRect(0, CANVAS_HEIGHT - 16, CANVAS_WIDTH, 8);
      ctx.fillStyle = COLOR_SAFFRON;
      ctx.fillRect(0, CANVAS_HEIGHT - 8, CANVAS_WIDTH, 8);

      // Title
      ctx.textAlign = 'center';
      ctx.shadowColor = COLOR_SAFFRON;
      ctx.shadowBlur = 24;
      ctx.fillStyle = COLOR_SAFFRON;
      ctx.font = 'bold 52px sans-serif';
      ctx.fillText('DESI', CANVAS_WIDTH / 2, 160);
      ctx.shadowColor = COLOR_GREEN;
      ctx.fillStyle = COLOR_WHITE;
      ctx.font = 'bold 52px sans-serif';
      ctx.fillText('RACER', CANVAS_WIDTH / 2, 218);
      ctx.shadowBlur = 0;

      // Subtitle
      ctx.fillStyle = COLOR_SAFFRON;
      ctx.font = '16px sans-serif';
      ctx.fillText('🚗 Apni gaadi, apni marzi! 🚗', CANVAS_WIDTH / 2, 252);

      // Car preview
      const playerImg = images.get('/assets/generated/tata-nano-car.dim_64x128.png');
      if (playerImg && playerImg.complete && playerImg.naturalWidth > 0) {
        ctx.drawImage(playerImg, CANVAS_WIDTH / 2 - 32, 270, 64, 110);
      }

      // High score
      const hs = getHighScore();
      if (hs > 0) {
        ctx.fillStyle = 'rgba(0,0,0,0.5)';
        ctx.beginPath();
        ctx.roundRect(CANVAS_WIDTH / 2 - 90, 392, 180, 36, 18);
        ctx.fill();
        ctx.fillStyle = COLOR_LANE_MARK;
        ctx.font = 'bold 16px sans-serif';
        ctx.fillText(`🏆 Best: ${hs}m`, CANVAS_WIDTH / 2, 416);
      }

      // Start button
      const btnY = 450;
      const btnW = 200;
      const btnH = 54;
      const btnX = CANVAS_WIDTH / 2 - btnW / 2;
      const btnGrad = ctx.createLinearGradient(btnX, btnY, btnX + btnW, btnY + btnH);
      btnGrad.addColorStop(0, COLOR_SAFFRON);
      btnGrad.addColorStop(1, '#e67e00');
      ctx.fillStyle = btnGrad;
      ctx.beginPath();
      ctx.roundRect(btnX, btnY, btnW, btnH, 27);
      ctx.fill();
      ctx.strokeStyle = COLOR_WHITE;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(btnX + 3, btnY + 3, btnW - 6, btnH - 6, 24);
      ctx.stroke();
      ctx.fillStyle = '#1a0a00';
      ctx.font = 'bold 22px sans-serif';
      ctx.fillText('▶  START', CANVAS_WIDTH / 2, btnY + 34);

      // Controls hint
      ctx.fillStyle = 'rgba(255,255,255,0.6)';
      ctx.font = '13px sans-serif';
      ctx.fillText('← → Arrow Keys or A / D', CANVAS_WIDTH / 2, 530);
      ctx.fillText('Avoid oncoming traffic!', CANVAS_WIDTH / 2, 550);

      // Footer
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.font = '11px sans-serif';
      ctx.fillText(`Built with ♥ using caffeine.ai`, CANVAS_WIDTH / 2, CANVAS_HEIGHT - 36);
    },
    [images]
  );

  const drawGameOverScreen = useCallback(
    (ctx: CanvasRenderingContext2D, finalScore: number, hs: number) => {
      // Dim overlay
      ctx.fillStyle = 'rgba(0,0,0,0.72)';
      ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

      // Panel
      const panelW = 320;
      const panelH = 360;
      const panelX = CANVAS_WIDTH / 2 - panelW / 2;
      const panelY = CANVAS_HEIGHT / 2 - panelH / 2;
      const panelGrad = ctx.createLinearGradient(panelX, panelY, panelX, panelY + panelH);
      panelGrad.addColorStop(0, '#2a0a00');
      panelGrad.addColorStop(1, '#0a1a0a');
      ctx.fillStyle = panelGrad;
      ctx.beginPath();
      ctx.roundRect(panelX, panelY, panelW, panelH, 20);
      ctx.fill();

      // Panel border (saffron)
      ctx.strokeStyle = COLOR_SAFFRON;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(panelX, panelY, panelW, panelH, 20);
      ctx.stroke();

      // Rangoli overlay on panel
      const rangoli = images.get('/assets/generated/rangoli-border.dim_800x600.png');
      if (rangoli && rangoli.complete && rangoli.naturalWidth > 0) {
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(panelX, panelY, panelW, panelH, 20);
        ctx.clip();
        ctx.globalAlpha = 0.1;
        ctx.drawImage(rangoli, panelX, panelY, panelW, panelH);
        ctx.globalAlpha = 1;
        ctx.restore();
      }

      ctx.textAlign = 'center';

      // Game Over title
      ctx.shadowColor = '#e74c3c';
      ctx.shadowBlur = 16;
      ctx.fillStyle = '#e74c3c';
      ctx.font = 'bold 36px sans-serif';
      ctx.fillText('GAME OVER', CANVAS_WIDTH / 2, panelY + 58);
      ctx.shadowBlur = 0;

      ctx.fillStyle = COLOR_SAFFRON;
      ctx.font = '15px sans-serif';
      ctx.fillText('Arre yaar! Thodi aur practice karo 😅', CANVAS_WIDTH / 2, panelY + 84);

      // Score
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.beginPath();
      ctx.roundRect(panelX + 20, panelY + 100, panelW - 40, 60, 12);
      ctx.fill();
      ctx.fillStyle = COLOR_WHITE;
      ctx.font = 'bold 14px sans-serif';
      ctx.fillText('YOUR SCORE', CANVAS_WIDTH / 2, panelY + 122);
      ctx.fillStyle = COLOR_LANE_MARK;
      ctx.font = 'bold 28px sans-serif';
      ctx.fillText(`${finalScore}m`, CANVAS_WIDTH / 2, panelY + 152);

      // High score
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.beginPath();
      ctx.roundRect(panelX + 20, panelY + 172, panelW - 40, 60, 12);
      ctx.fill();
      ctx.fillStyle = COLOR_WHITE;
      ctx.font = 'bold 14px sans-serif';
      ctx.fillText('🏆 BEST SCORE', CANVAS_WIDTH / 2, panelY + 194);
      ctx.fillStyle = finalScore >= hs ? COLOR_SAFFRON : COLOR_WHITE;
      ctx.font = 'bold 28px sans-serif';
      ctx.fillText(`${hs}m`, CANVAS_WIDTH / 2, panelY + 224);
      if (finalScore >= hs && finalScore > 0) {
        ctx.fillStyle = COLOR_GREEN;
        ctx.font = 'bold 13px sans-serif';
        ctx.fillText('🎉 New Record!', CANVAS_WIDTH / 2, panelY + 244);
      }

      // Play Again button
      const btnY = panelY + 262;
      const btnW = 200;
      const btnH = 50;
      const btnX = CANVAS_WIDTH / 2 - btnW / 2;
      const btnGrad = ctx.createLinearGradient(btnX, btnY, btnX + btnW, btnY + btnH);
      btnGrad.addColorStop(0, COLOR_GREEN);
      btnGrad.addColorStop(1, '#0d6b0d');
      ctx.fillStyle = btnGrad;
      ctx.beginPath();
      ctx.roundRect(btnX, btnY, btnW, btnH, 25);
      ctx.fill();
      ctx.strokeStyle = COLOR_WHITE;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(btnX + 3, btnY + 3, btnW - 6, btnH - 6, 22);
      ctx.stroke();
      ctx.fillStyle = COLOR_WHITE;
      ctx.font = 'bold 20px sans-serif';
      ctx.fillText('▶  PLAY AGAIN', CANVAS_WIDTH / 2, btnY + 32);
    },
    [images]
  );

  // ── Game logic ─────────────────────────────────────────────────────────────
  const resetGame = useCallback(() => {
    playerRef.current = {
      x: CANVAS_WIDTH / 2 - PLAYER_WIDTH / 2,
      y: CANVAS_HEIGHT - PLAYER_Y_OFFSET - PLAYER_HEIGHT,
      width: PLAYER_WIDTH,
      height: PLAYER_HEIGHT,
      speed: PLAYER_MOVE_SPEED,
      targetX: CANVAS_WIDTH / 2 - PLAYER_WIDTH / 2,
    };
    trafficRef.current = [];
    sceneryRef.current = [];
    scoreRef.current = 0;
    speedMultiplierRef.current = 1;
    roadOffsetRef.current = 0;
    lastSpawnRef.current = 0;
    keysRef.current.clear();
  }, []);

  const spawnTraffic = useCallback((now: number) => {
    if (now - lastSpawnRef.current < SPAWN_INTERVAL_MS / speedMultiplierRef.current) return;
    lastSpawnRef.current = now;

    const cfg = TRAFFIC_CONFIGS[Math.floor(Math.random() * TRAFFIC_CONFIGS.length)];
    const laneIdx = Math.floor(Math.random() * LANE_POSITIONS.length);
    const laneX = LANE_POSITIONS[laneIdx] - cfg.w / 2;

    // Avoid spawning too close to existing traffic
    const tooClose = trafficRef.current.some(
      (t) => Math.abs(t.x - laneX) < cfg.w + 10 && t.y < 80
    );
    if (tooClose) return;

    trafficRef.current.push({
      x: laneX,
      y: -cfg.h - 10,
      width: cfg.w,
      height: cfg.h,
      speed: INITIAL_TRAFFIC_SPEED * speedMultiplierRef.current,
      type: cfg.type,
      imageSrc: cfg.src,
    });
  }, []);

  const spawnScenery = useCallback(() => {
    // Occasionally add scenery on the sides
    if (Math.random() < 0.015) {
      const side = Math.random() < 0.5 ? 'left' : 'right';
      const x = side === 'left'
        ? Math.random() * (ROAD_LEFT - 20) + 10
        : ROAD_RIGHT + Math.random() * (CANVAS_WIDTH - ROAD_RIGHT - 20) + 10;
      const type = Math.random() < 0.6 ? 'tree' : 'stall';
      sceneryRef.current.push({
        x,
        y: -40,
        type,
        speed: INITIAL_TRAFFIC_SPEED * speedMultiplierRef.current * 0.6,
      });
    }
  }, []);

  const gameLoop = useCallback(
    (timestamp: number) => {
      if (gameStateRef.current !== 'PLAYING') return;

      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const dt = lastTimeRef.current ? Math.min(timestamp - lastTimeRef.current, 50) : 16;
      lastTimeRef.current = timestamp;
      const dtFactor = dt / 16;

      // Update speed
      speedMultiplierRef.current += SPEED_INCREMENT * dtFactor;

      // Update score
      scoreRef.current += 0.08 * speedMultiplierRef.current * dtFactor;
      setScore(Math.floor(scoreRef.current));

      // Road scroll
      roadOffsetRef.current += INITIAL_TRAFFIC_SPEED * speedMultiplierRef.current * dtFactor;

      // Player movement
      const player = playerRef.current;
      const keys = keysRef.current;
      if (keys.has('ArrowLeft') || keys.has('a') || keys.has('A')) {
        player.x = Math.max(ROAD_LEFT + 4, player.x - PLAYER_MOVE_SPEED * dtFactor);
      }
      if (keys.has('ArrowRight') || keys.has('d') || keys.has('D')) {
        player.x = Math.min(ROAD_RIGHT - PLAYER_WIDTH - 4, player.x + PLAYER_MOVE_SPEED * dtFactor);
      }

      // Spawn traffic & scenery
      spawnTraffic(timestamp);
      spawnScenery();

      // Update traffic
      trafficRef.current = trafficRef.current
        .map((t) => ({ ...t, y: t.y + t.speed * speedMultiplierRef.current * dtFactor }))
        .filter((t) => t.y < CANVAS_HEIGHT + 20);

      // Update scenery
      sceneryRef.current = sceneryRef.current
        .map((s) => ({ ...s, y: s.y + s.speed * dtFactor }))
        .filter((s) => s.y < CANVAS_HEIGHT + 60);

      // Collision detection
      for (const t of trafficRef.current) {
        if (detectCollision(player, t)) {
          // Game over
          const finalScore = Math.floor(scoreRef.current);
          const hs = getHighScore();
          if (finalScore > hs) {
            setHighScore(finalScore);
            setHighScoreState(finalScore);
          }
          gameStateRef.current = 'GAME_OVER';
          setGameState('GAME_OVER');
          // Draw final frame with game over overlay
          ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
          drawRoad(ctx);
          drawScenery(ctx);
          trafficRef.current.forEach((tv) => {
            drawVehicle(ctx, tv.imageSrc, tv.x, tv.y, tv.width, tv.height);
          });
          drawVehicle(
            ctx,
            '/assets/generated/tata-nano-car.dim_64x128.png',
            player.x,
            player.y,
            PLAYER_WIDTH,
            PLAYER_HEIGHT
          );
          drawHUD(ctx);
          drawGameOverScreen(ctx, finalScore, Math.max(finalScore, hs));
          return;
        }
      }

      // ── Render ──
      ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
      drawRoad(ctx);
      drawScenery(ctx);

      // Draw traffic
      trafficRef.current.forEach((tv) => {
        drawVehicle(ctx, tv.imageSrc, tv.x, tv.y, tv.width, tv.height);
      });

      // Draw player
      drawVehicle(
        ctx,
        '/assets/generated/tata-nano-car.dim_64x128.png',
        player.x,
        player.y,
        PLAYER_WIDTH,
        PLAYER_HEIGHT
      );

      drawHUD(ctx);

      animFrameRef.current = requestAnimationFrame(gameLoop);
    },
    [drawRoad, drawScenery, drawVehicle, drawHUD, drawGameOverScreen, spawnTraffic, spawnScenery]
  );

  // ── Canvas click handler ───────────────────────────────────────────────────
  const handleCanvasClick = useCallback(
    (e: React.MouseEvent<HTMLCanvasElement>) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const scaleX = CANVAS_WIDTH / rect.width;
      const scaleY = CANVAS_HEIGHT / rect.height;
      const cx = (e.clientX - rect.left) * scaleX;
      const cy = (e.clientY - rect.top) * scaleY;

      if (gameStateRef.current === 'START') {
        // Check start button area
        const btnY = 450;
        const btnW = 200;
        const btnH = 54;
        const btnX = CANVAS_WIDTH / 2 - btnW / 2;
        if (cx >= btnX && cx <= btnX + btnW && cy >= btnY && cy <= btnY + btnH) {
          startGame();
        }
      } else if (gameStateRef.current === 'GAME_OVER') {
        // Check play again button
        const panelH = 360;
        const panelY = CANVAS_HEIGHT / 2 - panelH / 2;
        const btnY = panelY + 262;
        const btnW = 200;
        const btnH = 50;
        const btnX = CANVAS_WIDTH / 2 - btnW / 2;
        if (cx >= btnX && cx <= btnX + btnW && cy >= btnY && cy <= btnY + btnH) {
          startGame();
        }
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  const startGame = useCallback(() => {
    cancelAnimationFrame(animFrameRef.current);
    resetGame();
    gameStateRef.current = 'PLAYING';
    setGameState('PLAYING');
    lastTimeRef.current = 0;
    animFrameRef.current = requestAnimationFrame(gameLoop);
  }, [resetGame, gameLoop]);

  // ── Keyboard events ────────────────────────────────────────────────────────
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      keysRef.current.add(e.key);
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' '].includes(e.key)) {
        e.preventDefault();
      }
      // Start/restart with Enter or Space
      if (e.key === 'Enter' || e.key === ' ') {
        if (gameStateRef.current === 'START' || gameStateRef.current === 'GAME_OVER') {
          startGame();
        }
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.key);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [startGame]);

  // ── Draw start screen on mount ─────────────────────────────────────────────
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Wait a tick for images to start loading, then draw
    const draw = () => {
      if (gameStateRef.current === 'START') {
        drawStartScreen(ctx);
      }
    };
    draw();
    // Redraw after images load
    const timer = setTimeout(draw, 300);
    const timer2 = setTimeout(draw, 800);
    return () => {
      clearTimeout(timer);
      clearTimeout(timer2);
    };
  }, [drawStartScreen]);

  // ── Touch controls ─────────────────────────────────────────────────────────
  const touchStartX = useRef<number | null>(null);

  const handleTouchStart = useCallback((e: React.TouchEvent<HTMLCanvasElement>) => {
    touchStartX.current = e.touches[0].clientX;

    if (gameStateRef.current === 'START' || gameStateRef.current === 'GAME_OVER') {
      // Simulate click for button detection
      const canvas = canvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const scaleX = CANVAS_WIDTH / rect.width;
      const scaleY = CANVAS_HEIGHT / rect.height;
      const cx = (e.touches[0].clientX - rect.left) * scaleX;
      const cy = (e.touches[0].clientY - rect.top) * scaleY;

      if (gameStateRef.current === 'START') {
        const btnY = 450;
        const btnW = 200;
        const btnH = 54;
        const btnX = CANVAS_WIDTH / 2 - btnW / 2;
        if (cx >= btnX && cx <= btnX + btnW && cy >= btnY && cy <= btnY + btnH) {
          startGame();
        }
      } else if (gameStateRef.current === 'GAME_OVER') {
        const panelH = 360;
        const panelY = CANVAS_HEIGHT / 2 - panelH / 2;
        const btnY = panelY + 262;
        const btnW = 200;
        const btnH = 50;
        const btnX = CANVAS_WIDTH / 2 - btnW / 2;
        if (cx >= btnX && cx <= btnX + btnW && cy >= btnY && cy <= btnY + btnH) {
          startGame();
        }
      }
    }
  }, [startGame]);

  const handleTouchMove = useCallback((e: React.TouchEvent<HTMLCanvasElement>) => {
    if (gameStateRef.current !== 'PLAYING') return;
    e.preventDefault();
    if (touchStartX.current === null) return;
    const dx = e.touches[0].clientX - touchStartX.current;
    const player = playerRef.current;
    if (dx < -5) {
      player.x = Math.max(ROAD_LEFT + 4, player.x - PLAYER_MOVE_SPEED * 1.5);
    } else if (dx > 5) {
      player.x = Math.min(ROAD_RIGHT - PLAYER_WIDTH - 4, player.x + PLAYER_MOVE_SPEED * 1.5);
    }
    touchStartX.current = e.touches[0].clientX;
  }, []);

  // ── Cleanup ────────────────────────────────────────────────────────────────
  useEffect(() => {
    return () => {
      cancelAnimationFrame(animFrameRef.current);
    };
  }, []);

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <div className="game-wrapper">
      <canvas
        ref={canvasRef}
        width={CANVAS_WIDTH}
        height={CANVAS_HEIGHT}
        className="game-canvas"
        tabIndex={0}
        onClick={handleCanvasClick}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        aria-label="Desi Racer game canvas"
      />

      {/* Mobile controls overlay */}
      {gameState === 'PLAYING' && (
        <div className="mobile-controls">
          <button
            className="ctrl-btn"
            onTouchStart={() => keysRef.current.add('ArrowLeft')}
            onTouchEnd={() => keysRef.current.delete('ArrowLeft')}
            onMouseDown={() => keysRef.current.add('ArrowLeft')}
            onMouseUp={() => keysRef.current.delete('ArrowLeft')}
            aria-label="Move left"
          >
            ◀
          </button>
          <button
            className="ctrl-btn"
            onTouchStart={() => keysRef.current.add('ArrowRight')}
            onTouchEnd={() => keysRef.current.delete('ArrowRight')}
            onMouseDown={() => keysRef.current.add('ArrowRight')}
            onMouseUp={() => keysRef.current.delete('ArrowRight')}
            aria-label="Move right"
          >
            ▶
          </button>
        </div>
      )}

      {/* Footer */}
      <footer className="game-footer">
        <span>
          Built with{' '}
          <span style={{ color: '#FF9933' }}>♥</span>{' '}
          using{' '}
          <a
            href={`https://caffeine.ai/?utm_source=Caffeine-footer&utm_medium=referral&utm_content=${encodeURIComponent(
              typeof window !== 'undefined' ? window.location.hostname : 'desi-racer'
            )}`}
            target="_blank"
            rel="noopener noreferrer"
            style={{ color: '#FF9933', textDecoration: 'underline' }}
          >
            caffeine.ai
          </a>
        </span>
      </footer>
    </div>
  );
}
