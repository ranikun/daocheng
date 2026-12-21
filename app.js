(() => {
  "use strict";

  const SVG_NS = "http://www.w3.org/2000/svg";

  // 严格提取自 E:\杂项\十日终焉\回响一览.txt（共 51 个回响，原样保留无增删）
  const ECHOES = [
    "生生不息", "灵闻", "破万法", "探囊", "招灾", "替罪", "魂迁", "巧物", "离析", "癫人",
    "强运", "天行健", "跃迁", "显灵", "无垢", "硬化", "化形", "夺心魄", "因果", "激发",
    "嫁祸", "灵视", "赝品", "业力", "灵嗅", "原物", "浓烟", "傀儡", "储能", "双生花",
    "传音", "爆燃", "巨化", "液化", "不灭", "忘忧", "挪移", "滞空", "穿梭", "贮能",
    "赤炎", "爆闪", "疯长", "缄默", "劲风", "茂木", "入梦", "读心", "蛮力", "致哀",
    "激怒"
  ];

  // 音频映射：字数越多钟声越大（二字 < 三字 < 四字）
  const BELL_AUDIO = {
    2: { src: "./audio/bell-2.mp3", volume: 0.42, label: "二字回响", tier: 1 },
    3: { src: "./audio/bell-3.mp3", volume: 0.72, label: "三字回响", tier: 2 },
    4: { src: "./audio/bell-4.mp3", volume: 1.0,  label: "四字激荡", tier: 3 }
  };

  const STORAGE_KEY = "daocheng_seen_echoes_v1";

  // DOM 引用
  const stage = document.getElementById("stage");
  const bellInteractive = document.getElementById("bell-interactive");
  const bellPivot = document.getElementById("bell-pivot");
  const clapperPivot = document.getElementById("clapper-pivot");
  const screenShakeTarget = document.getElementById("screen-shake-target");
  const screenDisplay = document.getElementById("screen-display");
  const screenHistory = document.getElementById("screen-history");
  const echoLine = document.getElementById("echo-line");
  const fourText = document.getElementById("four-text");
  const shockwaveLayer = document.getElementById("layer-shockwaves");
  const treeLeft = document.getElementById("tree-left");
  const treeRight = document.getElementById("tree-right");

  const btnStrike = document.getElementById("btn-strike");
  const btnSound = document.getElementById("btn-sound");
  const soundLabel = document.getElementById("sound-label");
  const statusMeta = document.getElementById("status-meta");
  const tierLabel = document.getElementById("tier-label");
  const tierBars = document.getElementById("tier-bars");

  const btnCodex = document.getElementById("btn-codex");
  const codexProgress = document.getElementById("codex-progress");
  const codexDrawer = document.getElementById("codex-drawer");
  const codexBackdrop = document.getElementById("codex-backdrop");
  const codexBody = document.getElementById("codex-body");
  const codexStats = document.getElementById("codex-stats");
  const btnCodexClose = document.getElementById("btn-codex-close");
  const btnReset = document.getElementById("btn-reset");

  // 状态
  let soundEnabled = true;
  let strikeCount = 0;
  let historyLines = [];
  let seenEchoes = loadSeenEchoes();
  let audioPool = [];
  let audioUnlocked = false;
  let fourOverlayTimer = null;

  // 巨钟阻尼摆物理参数（requestAnimationFrame 驱动，连续敲击可自然叠加能量）
  const physics = {
    angle: 0,
    vel: 0,
    clapperAngle: 0,
    clapperVel: 0,
    rafId: null,
    lastTs: 0,
    lastStrikeDir: 1
  };

  function el(tag, attrs = {}, parent = null) {
    const node = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) {
      node.setAttribute(k, String(v));
    }
    if (parent) parent.appendChild(node);
    return node;
  }

  function loadSeenEchoes() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return new Set();
      const parsed = JSON.parse(raw);
      return new Set(Array.isArray(parsed) ? parsed.filter((x) => ECHOES.includes(x)) : []);
    } catch {
      return new Set();
    }
  }

  function saveSeenEchoes() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify([...seenEchoes]));
    } catch {
      // 隐私模式下忽略写入失败
    }
  }

  /* =========================================================
   * 1. 程序化绘制精细建筑线稿细节（纯 SVG 矢量，无任何贴图）
   * ========================================================= */
  function buildArchitecturalDetails() {
    // 太阳内部向内蔓延的丝丝黑线（原著第21、403、528章）
    const sunVeins = document.getElementById("sun-veins");
    const cx = 1165, cy = 166, r = 66;
    const veinAngles = [12, 34, 62, 88, 118, 146, 178, 208, 232, 260, 294, 326, 348];
    veinAngles.forEach((deg, idx) => {
      const rad = (deg * Math.PI) / 180;
      const sx = cx + Math.cos(rad) * r;
      const sy = cy + Math.sin(rad) * r;
      const len = 18 + ((idx * 17) % 24);
      const midAngle = rad + ((idx % 2 === 0 ? 1 : -1) * 0.16);
      const mx = cx + Math.cos(midAngle) * (r - len * 0.55);
      const my = cy + Math.sin(midAngle) * (r - len * 0.55);
      const ex = cx + Math.cos(rad + ((idx % 3 - 1) * 0.1)) * (r - len);
      const ey = cy + Math.sin(rad + ((idx % 3 - 1) * 0.1)) * (r - len);
      el("path", {
        d: `M ${sx.toFixed(1)} ${sy.toFixed(1)} Q ${mx.toFixed(1)} ${my.toFixed(1)} ${ex.toFixed(1)} ${ey.toFixed(1)}`,
        stroke: idx % 3 === 0 ? "#1f1f1f" : "#4a4a4a",
        "stroke-width": idx % 3 === 0 ? "1.1" : "0.75",
        fill: "none"
      }, sunVeins);

      // 分叉黑丝
      if (idx % 2 === 0) {
        const bx = mx + Math.cos(rad + 0.55) * 9;
        const by = my + Math.sin(rad + 0.55) * 9;
        el("path", {
          d: `M ${mx.toFixed(1)} ${my.toFixed(1)} L ${bx.toFixed(1)} ${by.toFixed(1)}`,
          stroke: "#666666",
          "stroke-width": "0.65",
          fill: "none"
        }, sunVeins);
      }
    });

    // 远景写字楼窗格细线
    const distWin = document.getElementById("distant-windows");
    const towers = [
      { x: 286, y: 378, w: 54, h: 256, cols: 4, rows: 14 },
      { x: 366, y: 426, w: 48, h: 208, cols: 4, rows: 11 },
      { x: 440, y: 468, w: 48, h: 170, cols: 3, rows: 9 },
      { x: 198, y: 446, w: 52, h: 186, cols: 3, rows: 10 },
      { x: 1120, y: 448, w: 44, h: 180, cols: 3, rows: 9 },
      { x: 1194, y: 386, w: 48, h: 230, cols: 4, rows: 12 },
      { x: 1568, y: 480, w: 46, h: 152, cols: 3, rows: 8 }
    ];
    towers.forEach((t) => {
      const cw = t.w / t.cols;
      const rh = t.h / t.rows;
      for (let rIdx = 0; rIdx < t.rows; rIdx++) {
        for (let cIdx = 0; cIdx < t.cols; cIdx++) {
          if ((rIdx * 7 + cIdx * 3) % 5 === 0) continue; // 斑驳感留白
          el("line", {
            x1: (t.x + cIdx * cw + 2).toFixed(1),
            y1: (t.y + rIdx * rh).toFixed(1),
            x2: (t.x + (cIdx + 1) * cw - 3).toFixed(1),
            y2: (t.y + rIdx * rh).toFixed(1)
          }, distWin);
        }
      }
    });

    // 中景右侧居民楼 / 「天堂口」阳台格栅
    const apt = document.getElementById("apartment-balconies");
    for (let floor = 0; floor < 5; floor++) {
      const y = 438 + floor * 34;
      for (let col = 0; col < 3; col++) {
        const x = 1210 + col * 52;
        el("rect", {
          x, y, width: 38, height: 22,
          fill: "#ffffff", stroke: "#484848", "stroke-width": "1"
        }, apt);
        el("line", { x1: x, y1: y + 11, x2: x + 38, y2: y + 11, stroke: "#6c6c6c", "stroke-width": "0.8" }, apt);
        el("line", { x1: x + 13, y1: y + 11, x2: x + 13, y2: y + 22, stroke: "#6c6c6c", "stroke-width": "0.65" }, apt);
        el("line", { x1: x + 26, y1: y + 11, x2: x + 26, y2: y + 22, stroke: "#6c6c6c", "stroke-width": "0.65" }, apt);
      }
      // 左侧透视面窄窗
      el("line", { x1: 1179, y1: y + 10, x2: 1191, y2: y + 4, stroke: "#7a7a7a", "stroke-width": "0.85" }, apt);
    }

    // 中景右侧学校教学楼规整多窗立面
    const school = document.getElementById("school-windows");
    for (let row = 0; row < 2; row++) {
      const y = 548 + row * 30;
      for (let col = 0; col < 7; col++) {
        const x = 1380 + col * 26;
        el("rect", {
          x, y, width: 17, height: 18,
          fill: "#ffffff", stroke: "#4a4a4a", "stroke-width": "0.9"
        }, school);
        el("line", { x1: x + 8.5, y1: y, x2: x + 8.5, y2: y + 18, stroke: "#888", "stroke-width": "0.6" }, school);
        el("line", { x1: x, y1: y + 9, x2: x + 17, y2: y + 9, stroke: "#888", "stroke-width": "0.6" }, school);
      }
    }

    // 监狱铁丝网螺旋圈
    const wire = document.getElementById("prison-wire");
    for (let x = 1056; x < 1196; x += 12) {
      el("ellipse", { cx: x + 5, cy: 576, rx: 7, ry: 5.5, fill: "none" }, wire);
    }

    // 广场地砖透视网格（无地面裂缝！）
    const plazaGrid = document.getElementById("plaza-grid");
    const depths = [700, 722, 750, 786, 830, 882];
    depths.forEach((y, i) => {
      el("line", {
        x1: -200, y1: y, x2: 1800, y2: y,
        stroke: i % 2 === 0 ? "#e6e6e6" : "#d8d8d8",
        "stroke-width": i === depths.length - 1 ? "0.9" : "0.7"
      }, plazaGrid);
    });
    for (let i = -8; i <= 8; i++) {
      const topX = 800 + i * 54;
      const botX = 800 + i * 145;
      el("line", {
        x1: topX, y1: 690, x2: botX, y2: 910,
        stroke: "#e2e2e2", "stroke-width": "0.7"
      }, plazaGrid);
    }

    // 两根巨型金属柱的横肋与铆钉细节
    ["pillar-left-details", "pillar-right-details"].forEach((id, idx) => {
      const grp = document.getElementById(id);
      const xStart = idx === 0 ? 576 : 982;
      for (let y = 176; y < 648; y += 34) {
        el("line", {
          x1: xStart, y1: y, x2: xStart + 42, y2: y,
          stroke: "#1c1c1c", "stroke-width": "1.1"
        }, grp);
        el("circle", { cx: xStart + 5, cy: y + 6, r: 1.15, fill: "#333333" }, grp);
        el("circle", { cx: xStart + 37, cy: y + 6, r: 1.15, fill: "#333333" }, grp);
        // 轻微交叉加强筋
        if (y < 410 && (y / 34) % 2 === 0) {
          el("line", {
            x1: xStart + 9, y1: y, x2: xStart + 33, y2: y + 34,
            stroke: "#7a7a7a", "stroke-width": "0.8"
          }, grp);
        }
      }
    });

    // 顶部桁架腹杆
    const truss = document.getElementById("gantry-truss");
    for (let x = 564; x < 1036; x += 28) {
      el("line", { x1: x, y1: 138, x2: x + 14, y2: 158 }, truss);
      el("line", { x1: x + 14, y1: 158, x2: x + 28, y2: 138 }, truss);
    }

    // 巨钟上的传统乳钉排阵（4 组 × 3×3）
    const bellDetails = document.getElementById("bell-details");
    const clusters = [
      { xs: [730, 740, 750], ys: [266, 276, 286] },
      { xs: [766, 779, 792], ys: [266, 276, 286] },
      { xs: [808, 821, 834], ys: [266, 276, 286] },
      { xs: [850, 860, 870], ys: [266, 276, 286] }
    ];
    clusters.forEach((c) => {
      c.ys.forEach((y) => {
        c.xs.forEach((x) => {
          el("circle", {
            cx: x, cy: y, r: 2.2,
            fill: "#ffffff", stroke: "#262626", "stroke-width": "0.95"
          }, bellDetails);
        });
      });
    });

    // 钟裙莲瓣饰纹弧线
    for (let i = 0; i < 6; i++) {
      const lx = 716 + i * 28;
      el("path", {
        d: `M ${lx} 376 Q ${lx + 14} 364 ${lx + 28} 376`,
        fill: "none", stroke: "#5a5a5a", "stroke-width": "0.85"
      }, bellDetails);
    }

    // 广场四周两棵枯树（第191章：钟声激荡时颤动）
    drawDeadTree(treeLeft, 474, 672, -1);
    drawDeadTree(treeRight, 1130, 668, 1);
  }

  function drawDeadTree(group, x, y, dir) {
    group.style.transformOrigin = `${x}px ${y}px`;
    const trunk = `M ${x - 4} ${y} Q ${x - 2 + dir * 2} ${y - 42} ${x + dir * 6} ${y - 78}
                   M ${x + 4} ${y} Q ${x + 3 + dir * 3} ${y - 40} ${x + dir * 9} ${y - 76}`;
    el("path", { d: trunk, "stroke-width": "2" }, group);

    const branches = [
      `M ${x + dir * 6} ${y - 76} Q ${x + dir * 18} ${y - 102} ${x + dir * 38} ${y - 118}`,
      `M ${x + dir * 18} ${y - 96} Q ${x + dir * 22} ${y - 122} ${x + dir * 14} ${y - 138}`,
      `M ${x + dir * 28} ${y - 109} L ${x + dir * 48} ${y - 106}`,
      `M ${x + dir * 4} ${y - 68} Q ${x - dir * 16} ${y - 88} ${x - dir * 34} ${y - 102}`,
      `M ${x - dir * 12} ${y - 84} Q ${x - dir * 18} ${y - 106} ${x - dir * 26} ${y - 122}`,
      `M ${x + dir * 8} ${y - 78} Q ${x + dir * 4} ${y - 108} ${x + dir * 2} ${y - 142}`,
      `M ${x + dir * 4} ${y - 114} L ${x - dir * 10} ${y - 132}`,
      `M ${x + dir * 5} ${y - 52} Q ${x + dir * 22} ${y - 66} ${x + dir * 36} ${y - 72}`,
      `M ${x - dir * 1} ${y - 46} Q ${x - dir * 16} ${y - 58} ${x - dir * 28} ${y - 60}`
    ];
    branches.forEach((d, idx) => {
      el("path", {
        d,
        "stroke-width": idx < 2 || idx === 3 || idx === 5 ? "1.35" : "0.9"
      }, group);
    });
  }

  /* =========================================================
   * 2. 巨钟物理阻尼摆动 + 内部钟摆滞后碰撞动画
   * ========================================================= */
  function triggerBellPhysics(tier) {
    // 交替敲击方向，连敲更有真实摆动感，并限制最大倾角以始终保持钟与屏之间绝不接触
    physics.lastStrikeDir = -physics.lastStrikeDir;
    const impulseBell = tier === 3 ? 1.65 : tier === 2 ? 1.15 : 0.72;
    const impulseClapper = tier === 3 ? 3.4 : tier === 2 ? 2.4 : 1.5;

    physics.vel = Math.max(-2.2, Math.min(2.2, physics.vel + physics.lastStrikeDir * impulseBell));
    physics.clapperVel = Math.max(-4.2, Math.min(4.2, physics.clapperVel - physics.lastStrikeDir * impulseClapper));

    if (physics.rafId === null) {
      physics.lastTs = performance.now();
      physics.rafId = requestAnimationFrame(stepPhysics);
    }
  }

  function stepPhysics(ts) {
    const dt = Math.min((ts - physics.lastTs) / 1000, 0.04);
    physics.lastTs = ts;

    // 简谐阻尼弹簧模型
    const kBell = 28;
    const dBell = 1.45;
    const accBell = -kBell * physics.angle - dBell * physics.vel;
    physics.vel += accBell * dt;
    physics.angle += physics.vel * dt;

    // 软限幅钟体最大摆角（±9.2°），确保剧烈震荡时钟口仍与下方显示屏保持留白
    const maxBellAngle = 0.16;
    if (physics.angle > maxBellAngle) {
      physics.angle = maxBellAngle;
      if (physics.vel > 0) physics.vel *= -0.35;
    } else if (physics.angle < -maxBellAngle) {
      physics.angle = -maxBellAngle;
      if (physics.vel < 0) physics.vel *= -0.35;
    }

    // 内部钟摆相对钟体摆动并带墙体限位碰撞感（直接对相对角求解，稳定不发散）
    const kClapper = 36;
    const dClapper = 2.4;
    const rel = physics.clapperAngle - physics.angle;
    const relVel = physics.clapperVel - physics.vel;
    const accRel = -kClapper * rel - dClapper * relVel - accBell * 0.45;
    let nextRelVel = Math.max(-4.5, Math.min(4.5, relVel + accRel * dt));
    let nextRel = rel + nextRelVel * dt;

    // 钟壁碰撞反弹（限制在 ±10.3° 内，模拟撞击钟壁发声，绝不穿出钟体）
    const maxRel = 0.18;
    if (nextRel > maxRel) {
      nextRel = maxRel;
      if (nextRelVel > 0) nextRelVel = -nextRelVel * 0.4;
    } else if (nextRel < -maxRel) {
      nextRel = -maxRel;
      if (nextRelVel < 0) nextRelVel = -nextRelVel * 0.4;
    }

    physics.clapperAngle = physics.angle + nextRel;
    physics.clapperVel = physics.vel + nextRelVel;

    const degBell = (physics.angle * 180) / Math.PI;
    const degClapper = (nextRel * 180) / Math.PI;

    bellPivot.setAttribute("transform", `rotate(${degBell.toFixed(3)} 800 178)`);
    clapperPivot.setAttribute("transform", `rotate(${degClapper.toFixed(3)} 800 236)`);

    const energy =
      Math.abs(physics.angle) +
      Math.abs(physics.vel) +
      Math.abs(nextRel) +
      Math.abs(nextRelVel);

    if (energy > 0.0025) {
      physics.rafId = requestAnimationFrame(stepPhysics);
    } else {
      physics.angle = 0;
      physics.vel = 0;
      physics.clapperAngle = 0;
      physics.clapperVel = 0;
      bellPivot.setAttribute("transform", "rotate(0 800 178)");
      clapperPivot.setAttribute("transform", "rotate(0 800 236)");
      physics.rafId = null;
    }
  }

  /* =========================================================
   * 3. 声波环扩散 + 枯树颤抖 + 屏体/镜头微震（无地面裂缝）
   * ========================================================= */
  function spawnShockwaves(tier, layer = shockwaveLayer, cy = 332) {
    const configs = {
      1: [
        { delay: 0, dur: "1.35s", sw: 1.8, alpha: 0.55, scale: 3.1, dash: "" },
        { delay: 160, dur: "1.55s", sw: 1.0, alpha: 0.34, scale: 3.8, dash: "10 8" }
      ],
      2: [
        { delay: 0, dur: "1.45s", sw: 2.3, alpha: 0.72, scale: 4.3, dash: "" },
        { delay: 140, dur: "1.7s", sw: 1.4, alpha: 0.5, scale: 5.0, dash: "" },
        { delay: 300, dur: "1.9s", sw: 0.9, alpha: 0.32, scale: 5.8, dash: "14 9" }
      ],
      3: [
        { delay: 0, dur: "1.5s", sw: 3.2, alpha: 0.92, scale: 5.8, dash: "" },
        { delay: 120, dur: "1.8s", sw: 2.1, alpha: 0.72, scale: 6.8, dash: "" },
        { delay: 260, dur: "2.05s", sw: 1.5, alpha: 0.52, scale: 7.6, dash: "18 8" },
        { delay: 420, dur: "2.35s", sw: 1.0, alpha: 0.34, scale: 8.6, dash: "6 8" }
      ]
    };

    configs[tier].forEach((cfg) => {
      setTimeout(() => {
        const ring = el("circle", {
          cx: 800,
          cy,
          r: 108,
          class: "shockwave",
          "stroke-dasharray": cfg.dash
        }, layer);
        ring.style.setProperty("--dur", cfg.dur);
        ring.style.setProperty("--sw", String(cfg.sw));
        ring.style.setProperty("--alpha", String(cfg.alpha));
        ring.style.setProperty("--scale-end", String(cfg.scale));
        ring.addEventListener("animationend", () => ring.remove(), { once: true });
      }, cfg.delay);
    });
  }

  function triggerTremor(tier) {
    // 枯树颤抖
    [treeLeft, treeRight].forEach((tree) => {
      tree.classList.remove("tremble-soft", "tremble-heavy");
      void tree.offsetWidth;
      tree.classList.add(tier === 3 ? "tremble-heavy" : "tremble-soft");
    });

    // 显示屏轻微震动
    screenShakeTarget.classList.remove("screen-jolt", "screen-jolt-heavy");
    void screenShakeTarget.offsetWidth;
    screenShakeTarget.classList.add(tier === 3 ? "screen-jolt-heavy" : "screen-jolt");

    // 整体镜头微震（二字轻不抖屏幕，三字微震，四字强烈震荡）
    stage.classList.remove("shake-soft", "shake-heavy");
    if (tier >= 2) {
      void stage.offsetWidth;
      stage.classList.add(tier === 3 ? "shake-heavy" : "shake-soft");
    }
  }

  /* =========================================================
   * 4. 音频播放（按 2/3/4 字自动选择对应钟声文件及音量）
   * ========================================================= */
  function playBellAudio(len) {
    if (!soundEnabled) return;
    const cfg = BELL_AUDIO[len] || BELL_AUDIO[2];

    const audio = new Audio(cfg.src);
    audio.volume = cfg.volume;
    audio.preload = "auto";
    audioPool.push(audio);

    // 限制并发，避免疯狂连击导致爆音或内存堆积
    if (audioPool.length > 6) {
      const oldest = audioPool.shift();
      try { oldest.pause(); } catch {}
    }

    const cleanup = () => {
      const idx = audioPool.indexOf(audio);
      if (idx >= 0) audioPool.splice(idx, 1);
    };
    audio.addEventListener("ended", cleanup, { once: true });
    audio.addEventListener("error", cleanup, { once: true });

    const p = audio.play();
    if (p && typeof p.catch === "function") {
      p.catch(() => cleanup());
    }
  }

  /* =========================================================
   * 5. 抽取回响与显示屏文字更新（严格忠于原著句式）
   * ========================================================= */
  function formatEchoSentence(name) {
    if (name.length >= 4) {
      return `我看到了「${name}」的激荡`;
    }
    return `我听到了「${name}」的回响`;
  }

  function renderHistory() {
    screenHistory.innerHTML = "";
    historyLines.slice(-3).forEach((line) => {
      const div = document.createElement("div");
      div.className = "history-item";
      div.textContent = line;
      screenHistory.appendChild(div);
    });
  }

  function strikeBell(forcedEcho = null) {
    // 随机抽取 51 个回响之一（或名录试敲指定词条）
    const echo = forcedEcho && ECHOES.includes(forcedEcho)
      ? forcedEcho
      : ECHOES[Math.floor(Math.random() * ECHOES.length)];

    const len = echo.length >= 4 ? 4 : echo.length === 3 ? 3 : 2;
    const cfg = BELL_AUDIO[len];
    const sentence = formatEchoSentence(echo);

    // 首次点击顺带解锁音频
    if (!audioUnlocked) audioUnlocked = true;

    strikeCount += 1;
    screenDisplay.classList.remove("is-idle");

    // 屏幕文字呈现
    if (fourOverlayTimer) {
      clearTimeout(fourOverlayTimer);
      fourOverlayTimer = null;
    }

    if (len === 4) {
      // 四字激荡：遮挡其他字迹，独立霸屏
      fourText.textContent = sentence;
      screenDisplay.classList.remove("is-four");
      void screenDisplay.offsetWidth;
      screenDisplay.classList.add("is-four");
      // 下次普通敲击会退回，同时若久不操作则保留「生生不息」直到下次敲击
      historyLines.push(sentence);
      if (historyLines.length > 4) historyLines = historyLines.slice(-4);
    } else {
      screenDisplay.classList.remove("is-four");
      const prev = echoLine.textContent;
      if (prev && strikeCount > 1 && historyLines[historyLines.length - 1] !== prev) {
        historyLines.push(prev);
        if (historyLines.length > 4) historyLines = historyLines.slice(-4);
      } else if (strikeCount === 1 && prev) {
        historyLines.push(prev);
      }
      renderHistory();

      echoLine.textContent = sentence;
      echoLine.classList.remove("tier-2", "tier-3", "flash-in", "flash-in-strong");
      void echoLine.offsetWidth;
      echoLine.classList.add(len === 3 ? "tier-3" : "tier-2");
      echoLine.classList.add(len === 3 ? "flash-in-strong" : "flash-in");
    }

    // 记录已听闻回响
    seenEchoes.add(echo);
    saveSeenEchoes();
    updateCodexProgress();

    // 更新状态与声浪条
    tierLabel.textContent = cfg.label;
    tierBars.className = `tier-bars level-${cfg.tier}`;
    statusMeta.textContent = `第 ${strikeCount} 响 · ${cfg.label} · 「${echo}」`;

    // 物理摆动、声波扩散、枯树震颤、音频播放
    triggerBellPhysics(cfg.tier);
    spawnShockwaves(cfg.tier);
    triggerTremor(cfg.tier);
    playBellAudio(len);
  }

  /* =========================================================
   * 6. 51 回响名录抽屉
   * ========================================================= */
  function buildCodex() {
    codexBody.innerHTML = "";
    const groups = [
      { title: "四字激荡", items: ECHOES.filter((e) => e.length >= 4), cls: "single-col" },
      { title: "三字回响", items: ECHOES.filter((e) => e.length === 3), cls: "two-col" },
      { title: "二字回响", items: ECHOES.filter((e) => e.length === 2), cls: "" }
    ];

    groups.forEach((g) => {
      const section = document.createElement("section");
      section.className = "codex-group";

      const head = document.createElement("h3");
      head.className = "codex-group-title";
      head.innerHTML = `<span>${g.title}</span><span class="mono">${g.items.length}</span>`;
      section.appendChild(head);

      const grid = document.createElement("div");
      grid.className = `codex-grid ${g.cls}`.trim();

      g.items.forEach((name) => {
        const chip = document.createElement("button");
        chip.type = "button";
        chip.className = "echo-chip";
        if (name.length >= 4) chip.classList.add("is-four-chip");
        chip.dataset.echo = name;
        chip.textContent = name;
        chip.title = `${formatEchoSentence(name)}（点击试敲）`;
        chip.addEventListener("click", () => strikeBell(name));
        grid.appendChild(chip);
      });

      section.appendChild(grid);
      codexBody.appendChild(section);
    });

    updateCodexProgress();
  }

  function updateCodexProgress() {
    const count = seenEchoes.size;
    codexProgress.textContent = `${count}/${ECHOES.length}`;
    codexStats.textContent = `已听闻 ${count} / ${ECHOES.length}`;
    codexBody.querySelectorAll(".echo-chip").forEach((chip) => {
      chip.classList.toggle("seen", seenEchoes.has(chip.dataset.echo));
    });
  }

  function setCodexOpen(open) {
    codexDrawer.hidden = !open;
    codexBackdrop.hidden = !open;
    btnCodex.setAttribute("aria-expanded", String(open));
  }

  /* =========================================================
   * 7. 事件绑定与初始化
   * ========================================================= */
  buildArchitecturalDetails();
  buildCodex();

  bellInteractive.addEventListener("click", () => strikeBell());
  bellInteractive.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      strikeBell();
    }
  });

  btnStrike.addEventListener("click", () => strikeBell());

  // 键盘空格快速敲击（仅首屏生效；名录关闭且焦点不在按钮/人物卡片上时）
  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !codexDrawer.hidden) {
      setCodexOpen(false);
      return;
    }
    if (e.code === "Space" && codexDrawer.hidden) {
      const ae = document.activeElement;
      const tag = ae?.tagName;
      if (tag === "BUTTON" || tag === "INPUT" || tag === "TEXTAREA") return;
      if (ae && typeof ae.closest === "function" && ae.closest("#leaders")) return;
      if (!heroActive) return;
      e.preventDefault();
      strikeBell();
    }
  });

  btnSound.addEventListener("click", () => {
    soundEnabled = !soundEnabled;
    btnSound.setAttribute("aria-pressed", String(soundEnabled));
    soundLabel.textContent = soundEnabled ? "钟声 开" : "钟声 关";
    if (!soundEnabled) {
      audioPool.forEach((a) => {
        try { a.pause(); } catch {}
      });
      audioPool = [];
    }
  });

  btnCodex.addEventListener("click", () => setCodexOpen(codexDrawer.hidden));
  btnCodexClose.addEventListener("click", () => setCodexOpen(false));
  codexBackdrop.addEventListener("click", () => setCodexOpen(false));

  btnReset.addEventListener("click", () => {
    seenEchoes.clear();
    saveSeenEchoes();
    updateCodexProgress();
  });

  /* =========================================================
   * 8. 滚动转场（两段滚动行为，各占 200vh / 可拖动 1 屏）
   *    第一页 #passage（钟震页）：一响入城 → 钟声未歇
   *    第二页 #passage-title（标题页）：五人落笔 → 终焉之地 · 五大领袖
   * ========================================================= */
  const passage = document.getElementById("passage");
  const passageTitle = document.getElementById("passage-title");
  const pgLiveRings = document.getElementById("pg-live-rings");
  const pgSpine = document.getElementById("pg-spine");
  const pgBellGroup = document.getElementById("pg-bell-group");
  const pgBellSwing = document.getElementById("pg-bell-swing");
  const pgCols = Array.from(document.querySelectorAll("#pg-columns .pg-col"));
  const pgTitleRow = document.getElementById("pg-title-row");
  const pgTitle = document.getElementById("pg-title");
  const pgRuleL = document.getElementById("pg-rule-l");
  const pgRuleR = document.getElementById("pg-rule-r");
  const pgCaps = {
    a: document.getElementById("pg-cap-a"),
    b: document.getElementById("pg-cap-b"),
    c: document.getElementById("pg-cap-c"),
    d: document.getElementById("pg-cap-d")
  };

  const stageSection = document.getElementById("stage");
  const leadersSection = document.getElementById("leaders");
  const leaderScenes = Array.from(document.querySelectorAll("#leaders .scene"));
  const reduceMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

  const clamp01 = (v) => Math.max(0, Math.min(1, v));
  const smooth = (t) => t * t * (3 - 2 * t);
  // 淡入淡出包络：a→b 淡入，b→c 保持，c→d 淡出
  const envelope = (p, a, b, c, d) => {
    if (p <= a || p >= d) return 0;
    if (p < b) return smooth((p - a) / (b - a));
    if (p > c) return smooth((d - p) / (d - c));
    return 1;
  };

  let lastBellP = -1;
  let lastTitleP = -1;

  /* —— 转场钟震：与首屏点击巨钟（二字回响 / tier 1）完全同参数 ——
   * 声波环：直接复用 spawnShockwaves(1, ...)，时长 1.35s / 1.55s，缓动曲线一致
   * 钟体摆动：与首屏相同的阻尼弹簧（冲量 0.72、k=28、阻尼 1.45、限幅 ±0.16 rad）
   * 钟声：每次震响播放 bell-2.mp3（playBellAudio(2)，受「钟声 开/关」开关约束） */
  const BELL_TOLL_INTERVAL = 1700; // ms，一轮一级钟声（1.35s + 160ms 延迟 + 1.55s ≈ 1.7s）播完再起下一响
  let bellTollTimer = null;
  let lastBellPhaseActive = false;

  const pgBellPhys = { angle: 0, vel: 0, rafId: null, lastTs: 0, dir: 1 };

  function impulsePgBell() {
    pgBellPhys.dir = -pgBellPhys.dir;
    pgBellPhys.vel = Math.max(-2.2, Math.min(2.2, pgBellPhys.vel + pgBellPhys.dir * 0.72));
    if (pgBellPhys.rafId === null) {
      pgBellPhys.lastTs = performance.now();
      pgBellPhys.rafId = requestAnimationFrame(stepPgBell);
    }
  }

  function stepPgBell(ts) {
    const dt = Math.min((ts - pgBellPhys.lastTs) / 1000, 0.04);
    pgBellPhys.lastTs = ts;

    const kBell = 28;
    const dBell = 1.45;
    pgBellPhys.vel += (-kBell * pgBellPhys.angle - dBell * pgBellPhys.vel) * dt;
    pgBellPhys.angle += pgBellPhys.vel * dt;

    const maxAngle = 0.16;
    if (pgBellPhys.angle > maxAngle) {
      pgBellPhys.angle = maxAngle;
      if (pgBellPhys.vel > 0) pgBellPhys.vel *= -0.35;
    } else if (pgBellPhys.angle < -maxAngle) {
      pgBellPhys.angle = -maxAngle;
      if (pgBellPhys.vel < 0) pgBellPhys.vel *= -0.35;
    }

    const deg = (pgBellPhys.angle * 180) / Math.PI;
    pgBellSwing.setAttribute("transform", `rotate(${deg.toFixed(2)} 800 308)`);

    const energy = Math.abs(pgBellPhys.angle) + Math.abs(pgBellPhys.vel);
    if (energy > 0.002) {
      pgBellPhys.rafId = requestAnimationFrame(stepPgBell);
    } else {
      pgBellPhys.angle = 0;
      pgBellPhys.vel = 0;
      pgBellPhys.rafId = null;
      pgBellSwing.setAttribute("transform", "rotate(0 800 308)");
    }
  }

  function triggerBellToll() {
    spawnShockwaves(1, pgLiveRings, 440);
    impulsePgBell();
    playBellAudio(2);
  }

  function startBellTolling() {
    stopBellTolling();
    triggerBellToll();
    bellTollTimer = window.setInterval(triggerBellToll, BELL_TOLL_INTERVAL);
  }

  function stopBellTolling() {
    if (bellTollTimer !== null) {
      clearInterval(bellTollTimer);
      bellTollTimer = null;
    }
  }

  /* —— 第一段滚动行为：钟震页（本地进度 pb：0 → 1） —— */
  function applyBellPassage(rawP) {
    const p = clamp01(rawP);

    // 中央垂线：自上而下延伸，末段淡出，以素白留予标题页
    const spineGrow = smooth(clamp01(p / 0.14));
    pgSpine.setAttribute("y2", (900 * spineGrow).toFixed(1));
    const spineFade = 1 - envelope(p, 0.82, 0.94, 2, 3);
    pgSpine.style.opacity = spineFade.toFixed(3);

    // 巨钟：自上垂落，随后淡出（摆动由钟震物理驱动）
    const bellVis = envelope(p, 0.02, 0.14, 0.84, 1.0);
    const bellDrop = (1 - smooth(clamp01(p / 0.14))) * -22;
    pgBellGroup.setAttribute("transform", `translate(0 ${bellDrop.toFixed(2)})`);
    pgBellGroup.style.opacity = bellVis.toFixed(3);

    // 钟震阶段（0.10–0.88）：进入即鸣钟，停留期间按首屏钟声节律定时震响；离开即停
    const bellPhaseActive = p >= 0.10 && p <= 0.88;
    if (bellPhaseActive !== lastBellPhaseActive) {
      lastBellPhaseActive = bellPhaseActive;
      if (bellPhaseActive && !reduceMotionQuery.matches) {
        startBellTolling();
      } else {
        stopBellTolling();
      }
    }

    // 钟震页两段字幕
    pgCaps.a.style.opacity = envelope(p, 0.0, 0.06, 0.14, 0.22).toFixed(3);
    pgCaps.b.style.opacity = envelope(p, 0.20, 0.30, 0.76, 0.86).toFixed(3);
  }

  /* —— 第二段滚动行为：终焉之地 · 五大领袖（本地进度 pt：0 → 1，与钟震页等长） —— */
  function applyTitlePassage(rawP) {
    const p = clamp01(rawP);

    // 五道竖线依次落笔（0.05–0.44），号码与姓名随后浮现
    pgCols.forEach((col, i) => {
      const start = 0.05 + i * 0.028;
      const end = start + 0.24;
      const g = smooth(clamp01((p - start) / (end - start)));
      col.style.setProperty("--g", g.toFixed(3));
      const num = col.querySelector(".pg-col-num");
      const name = col.querySelector(".pg-col-name");
      num.style.opacity = envelope(p, start, start + 0.06, 2, 3).toFixed(3);
      name.style.opacity = envelope(p, end - 0.03, end + 0.04, 2, 3).toFixed(3);
    });

    // 终章标题落定（0.46–0.86）：字距收拢、两侧墨线展开、整体上浮
    const titleVis = envelope(p, 0.46, 0.68, 2, 3);
    pgTitleRow.style.opacity = titleVis.toFixed(3);
    const ls = 0.62 - 0.32 * smooth(clamp01((p - 0.46) / 0.34));
    pgTitle.style.setProperty("--ls", `${ls.toFixed(3)}em`);
    const ruleW = 78 * smooth(clamp01((p - 0.52) / 0.30));
    pgRuleL.style.width = `${ruleW.toFixed(1)}px`;
    pgRuleR.style.width = `${ruleW.toFixed(1)}px`;
    const titleRise = (1 - smooth(clamp01((p - 0.46) / 0.30))) * 10;
    pgTitleRow.style.transform = `translateY(${titleRise.toFixed(2)}px)`;

    // 标题页两段字幕
    pgCaps.c.style.opacity = envelope(p, 0.04, 0.12, 0.42, 0.52).toFixed(3);
    pgCaps.d.style.opacity = envelope(p, 0.86, 0.94, 2, 3).toFixed(3);
  }

  function computeStageProgress(section) {
    const total = section.offsetHeight - window.innerHeight;
    if (total <= 0) return 0;
    return clamp01(-section.getBoundingClientRect().top / total);
  }

  let heroActive = true;
  let scrollTicking = false;

  function updateScrollState() {
    const vh = window.innerHeight;

    // 两段转场进度（各自与滚动位置一一对应，可正可逆）
    if (!reduceMotionQuery.matches) {
      const pb = computeStageProgress(passage);
      if (Math.abs(pb - lastBellP) > 0.0004) {
        lastBellP = pb;
        applyBellPassage(pb);
      }
      const pt = computeStageProgress(passageTitle);
      if (Math.abs(pt - lastTitleP) > 0.0004) {
        lastTitleP = pt;
        applyTitlePassage(pt);
      }
    }

    // 空格键敲钟仅在首屏有效，避免在人物区误触
    heroActive = stageSection.getBoundingClientRect().bottom > vh * 0.45;
  }

  function requestScrollUpdate() {
    if (scrollTicking) return;
    scrollTicking = true;
    requestAnimationFrame(() => {
      scrollTicking = false;
      updateScrollState();
    });
  }

  function syncStagesStaticOrLive() {
    const reduced = reduceMotionQuery.matches;
    applyBellPassage(reduced ? 1 : computeStageProgress(passage));
    applyTitlePassage(reduced ? 1 : computeStageProgress(passageTitle));
  }

  syncStagesStaticOrLive();
  updateScrollState();
  window.addEventListener("scroll", requestScrollUpdate, { passive: true });
  window.addEventListener("resize", requestScrollUpdate);
  window.addEventListener("load", requestScrollUpdate);
  reduceMotionQuery.addEventListener("change", () => {
    syncStagesStaticOrLive();
    requestScrollUpdate();
  });

  // 首屏「终焉领袖录」完整滚落 / 回到广场：
  // 逐帧缓动滚动（非瞬时跳转），滚动期间转场动画按滚动进度完整播放一遍
  const btnLeaders = document.getElementById("btn-leaders");
  const btnBackTop = document.getElementById("btn-back-top");

  let programmaticScrollId = null;

  function cancelProgrammaticScroll() {
    if (programmaticScrollId !== null) {
      cancelAnimationFrame(programmaticScrollId);
      programmaticScrollId = null;
    }
  }

  function animateScrollTo(targetY, duration) {
    cancelProgrammaticScroll();
    const vh = window.innerHeight;
    const maxY = Math.max(0, document.documentElement.scrollHeight - vh);
    const startY = window.scrollY;
    const endY = Math.max(0, Math.min(maxY, targetY));
    const delta = endY - startY;

    if (reduceMotionQuery.matches || Math.abs(delta) < 2) {
      window.scrollTo(0, endY);
      updateScrollState();
      return;
    }

    const total = typeof duration === "number"
      ? duration
      : Math.min(3200, Math.max(1200, (Math.abs(delta) / vh) * 900));
    const t0 = performance.now();
    const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

    const step = (now) => {
      const t = clamp01((now - t0) / total);
      window.scrollTo(0, startY + delta * easeInOutCubic(t));
      if (t < 1) {
        programmaticScrollId = requestAnimationFrame(step);
      } else {
        programmaticScrollId = null;
        updateScrollState();
      }
    };
    programmaticScrollId = requestAnimationFrame(step);
  }

  // 人物卡片区落点：卡片完整容纳于一屏时垂直居中，否则停在人物区顶部
  function getLeadersFocusY() {
    const vh = window.innerHeight;
    const deck = document.querySelector("#leaders .deck");
    const deckAbsTop = deck.getBoundingClientRect().top + window.scrollY;
    const deckHeight = deck.offsetHeight;
    const sectionTop = leadersSection.offsetTop;
    if (deckHeight > vh - 120) return sectionTop;
    return Math.max(sectionTop, deckAbsTop - (vh - deckHeight) / 2);
  }

  // 「终焉领袖录」：一滚到底——钟震页与标题页并作一段连续滚动。
  // 路径点仍沿用原分段节奏（首屏离场 900 → 钟震页 1700 → 换页 900 → 标题页 1700 → 落位），
  // 但整体时长 ×2/3；节点之间用单调三次 Hermite（PCHIP）插值：
  // 内节点速度连续且不为零（全程无停顿，是一段滚动而非两段），
  // 在两页 sticky 拖动区间自动放慢、换页区间略快，保留原有节奏；首尾斜率为 0，缓起缓停。
  // 仅影响按钮点击后的程序化滚动，用户手动滚动（滚动进度驱动动画）逻辑不变。
  const LEADERS_SCROLL_SCALE = 2 / 3;

  function animateLeadersScroll() {
    cancelProgrammaticScroll();
    const vh = window.innerHeight;
    const maxY = Math.max(0, document.documentElement.scrollHeight - vh);
    const startY = window.scrollY;
    const bellTop = passage.offsetTop;
    const bellEnd = bellTop + (passage.offsetHeight - vh);
    const titleTop = passageTitle.offsetTop;
    const titleEnd = titleTop + (passageTitle.offsetHeight - vh);
    const landY = Math.min(maxY, getLeadersFocusY());

    if (reduceMotionQuery.matches) {
      window.scrollTo(0, landY);
      updateScrollState();
      return;
    }

    const stageMs = BELL_TOLL_INTERVAL;
    const plans = [
      { from: 0, to: bellTop, ms: 900 },
      { from: bellTop, to: bellEnd, ms: stageMs },
      { from: bellEnd, to: titleTop, ms: 900 },
      { from: titleTop, to: titleEnd, ms: stageMs },
      { from: titleEnd, to: landY, ms: Math.min(1100, Math.max(550, ((landY - titleEnd) / vh) * 850)) }
    ];

    // 路径点 (t, y)：总时长 = 原分段时长之和 × 2/3；从半途触发时只计剩余部分
    const pts = [{ t: 0, y: startY }];
    let tAcc = 0;
    plans.forEach((plan) => {
      const to = Math.min(maxY, Math.max(0, plan.to));
      if (to <= startY + 1) return;
      const from = Math.max(startY, plan.from);
      const span = plan.to - plan.from;
      const remain = span > 0 ? clamp01((to - from) / span) : 1;
      tAcc += Math.max(180, plan.ms * remain) * LEADERS_SCROLL_SCALE;
      pts.push({ t: tAcc, y: to });
    });
    if (pts.length < 2) return;

    const segCount = pts.length - 1;
    const h = [];
    const d = [];
    const m = new Array(pts.length).fill(0);
    for (let i = 0; i < segCount; i++) {
      h[i] = pts[i + 1].t - pts[i].t;
      d[i] = (pts[i + 1].y - pts[i].y) / h[i];
    }
    for (let i = 1; i < segCount; i++) {
      if (d[i - 1] * d[i] <= 0) {
        m[i] = 0;
        continue;
      }
      const w1 = 2 * h[i] + h[i - 1];
      const w2 = h[i] + 2 * h[i - 1];
      m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]);
    }

    const total = pts[segCount].t;
    const t0 = performance.now();

    const step = (now) => {
      const t = Math.min(now - t0, total);
      let i = 0;
      while (i < segCount - 1 && t > pts[i + 1].t) i += 1;
      const u = (t - pts[i].t) / h[i];
      const u2 = u * u;
      const u3 = u2 * u;
      const y =
        (2 * u3 - 3 * u2 + 1) * pts[i].y +
        (u3 - 2 * u2 + u) * h[i] * m[i] +
        (-2 * u3 + 3 * u2) * pts[i + 1].y +
        (u3 - u2) * h[i] * m[i + 1];
      window.scrollTo(0, Math.max(0, Math.min(maxY, y)));
      if (t < total) {
        programmaticScrollId = requestAnimationFrame(step);
      } else {
        programmaticScrollId = null;
        updateScrollState();
      }
    };
    programmaticScrollId = requestAnimationFrame(step);
  }

  // 用户主动滚轮 / 触摸时立即交还滚动控制权
  window.addEventListener("wheel", cancelProgrammaticScroll, { passive: true });
  window.addEventListener("touchstart", cancelProgrammaticScroll, { passive: true });

  btnLeaders.addEventListener("click", () => {
    animateLeadersScroll();
  });

  btnBackTop.addEventListener("click", () => {
    animateScrollTo(0, 2000);
  });

  /* =========================================================
   * 9. 五大领袖人物卡片（悬停翻转 / 点击锁定 / 歌词省略提示）
   * ========================================================= */
  function updateLyricTooltips() {
    document.querySelectorAll("#leaders .lyric-wrap").forEach((wrap) => {
      const lyric = wrap.querySelector(".lyric");
      if (!lyric) return;
      const truncated = lyric.scrollWidth > lyric.clientWidth + 1;
      wrap.classList.toggle("is-truncated", truncated);
      if (truncated) {
        lyric.setAttribute("title", wrap.dataset.lyric || lyric.textContent.trim());
      } else {
        lyric.removeAttribute("title");
      }
    });
  }

  window.addEventListener("load", updateLyricTooltips);
  window.addEventListener("resize", updateLyricTooltips);

  leaderScenes.forEach((scene) => {
    const togglePin = () => {
      const willPin = !scene.classList.contains("is-pinned");
      scene.classList.toggle("is-pinned", willPin);
      scene.setAttribute("aria-pressed", String(willPin));

      if (!willPin) {
        scene.classList.add("unlock-cooldown");
        if (scene.contains(document.activeElement)) {
          document.activeElement.blur();
        }
      } else {
        scene.classList.remove("unlock-cooldown");
      }
    };

    scene.querySelectorAll(".footer-link").forEach((link) => {
      link.addEventListener("click", (e) => {
        e.stopPropagation();
      });
    });

    scene.addEventListener("mouseenter", updateLyricTooltips);

    scene.addEventListener("mouseleave", () => {
      scene.classList.remove("unlock-cooldown");
    });

    scene.addEventListener("click", togglePin);
    scene.addEventListener("keydown", (e) => {
      if (e.target.closest(".footer-link")) return;
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        togglePin();
      }
    });
  });
})();
