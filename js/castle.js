(() => {
  window.YamiGame = window.YamiGame || {};
  const { ROOMS } = window.YamiGame;

  class CastleHub {
    constructor(canvas, callbacks) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.callbacks = callbacks; // { onEnterRoom(room), onEnterGrandHall(), isUnlocked(id), getUnlockedCount() }

      this.width = 780;
      this.height = 460;
      this.canvas.width = this.width;
      this.canvas.height = this.height;

      this.player = {
        x: 390,
        y: 255,
        vx: 0,
        vy: 0,
        speed: 2.8,
        dir: "down",
        frame: 0,
        tick: 0,
        isMoving: false,
        targetX: null,
        targetY: null,
        pendingRoom: null
      };

      this.keys = {};
      this.stars = Array.from({ length: 55 }, () => ({
        x: Math.floor(Math.random() * this.width),
        y: Math.floor(Math.random() * 145),
        phase: Math.random() * Math.PI * 2,
        size: Math.random() > 0.75 ? 3 : 2
      }));

      this.candles = Array.from({ length: 12 }, (_, i) => ({
        x: 50 + i * 62,
        y: 135 + (i % 3) * 18,
        phase: i * 0.9
      }));

      // Luciérnagas mágicas en el patio
      this.fireflies = Array.from({ length: 18 }, () => ({
        x: 30 + Math.random() * (this.width - 60),
        y: 160 + Math.random() * (this.height - 190),
        phase: Math.random() * Math.PI * 2,
        speedX: (Math.random() - 0.5) * 0.35,
        speedY: (Math.random() - 0.5) * 0.25,
        color: Math.random() > 0.4 ? "#fde047" : "#4ade80"
      }));

      // Estrellas fugaces ocasionales
      this.shootingStars = [];
      this.nextMeteorIn = 140;

      // Partículas generales (pasos, varita, altar) y notas musicales
      this.particles = [];
      this.musicNotes = [];
      this.hoveredRoom = null;
      this.active = false;
      this.rafId = null;
      this.time = 0;

      this._bindEvents();
    }

    _bindEvents() {
      this._onKeyDown = (e) => {
        if (!this.active) return;
        const k = e.key.toLowerCase();
        if (["arrowup", "arrowdown", "arrowleft", "arrowright", "w", "a", "s", "d", " "].includes(k)) {
          this.keys[k] = true;
          this.player.targetX = null;
          this.player.targetY = null;
          this.player.pendingRoom = null;
          if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(k)) {
            e.preventDefault();
          }
        }
        if (k === "enter" || k === " ") {
          this._interactNearby();
        }
      };

      this._onKeyUp = (e) => {
        this.keys[e.key.toLowerCase()] = false;
      };

      this._onPointerDown = (e) => {
        if (!this.active) return;
        const rect = this.canvas.getBoundingClientRect();
        const px = ((e.clientX - rect.left) / rect.width) * this.width;
        const py = ((e.clientY - rect.top) / rect.height) * this.height;

        for (const room of ROOMS) {
          if (Math.hypot(px - room.x, py - room.y) < 58) {
            this.player.targetX = room.x;
            this.player.targetY = room.y + 34;
            this.player.pendingRoom = room;
            return;
          }
        }

        if (Math.hypot(px - 390, py - 215) < 42) {
          this.callbacks.onEnterGrandHall();
          return;
        }

        this.player.targetX = Math.max(40, Math.min(this.width - 40, px));
        this.player.targetY = Math.max(155, Math.min(this.height - 35, py));
        this.player.pendingRoom = null;
      };

      this._onPointerMove = (e) => {
        if (!this.active) return;
        const rect = this.canvas.getBoundingClientRect();
        const px = ((e.clientX - rect.left) / rect.width) * this.width;
        const py = ((e.clientY - rect.top) / rect.height) * this.height;
        let found = null;
        for (const room of ROOMS) {
          if (Math.hypot(px - room.x, py - room.y) < 58) {
            found = room.id;
            break;
          }
        }
        if (!found && Math.hypot(px - 390, py - 215) < 42) {
          found = "grand-hall";
        }
        this.hoveredRoom = found;
        this.canvas.style.cursor = found ? "pointer" : "default";
      };

      window.addEventListener("keydown", this._onKeyDown);
      window.addEventListener("keyup", this._onKeyUp);
      this.canvas.addEventListener("pointerdown", this._onPointerDown);
      this.canvas.addEventListener("pointermove", this._onPointerMove);
    }

    setVirtualKey(key, pressed) {
      this.keys[key] = pressed;
      if (pressed) {
        this.player.targetX = null;
        this.player.targetY = null;
        this.player.pendingRoom = null;
      }
    }

    _interactNearby() {
      for (const room of ROOMS) {
        if (Math.hypot(this.player.x - room.x, this.player.y - (room.y + 24)) < 58) {
          this.callbacks.onEnterRoom(room);
          return;
        }
      }
      if (Math.hypot(this.player.x - 390, this.player.y - 230) < 50) {
        this.callbacks.onEnterGrandHall();
      }
    }

    start() {
      this.active = true;
      this.keys = {};
      if (!this.rafId) {
        const loop = () => {
          if (this.active) {
            this.update();
            this.draw();
          }
          this.rafId = requestAnimationFrame(loop);
        };
        this.rafId = requestAnimationFrame(loop);
      }
    }

    pause() {
      this.active = false;
      this.keys = {};
    }

    update() {
      this.time += 0.04;
      let dx = 0;
      let dy = 0;

      if (this.keys["arrowleft"] || this.keys["a"]) dx -= 1;
      if (this.keys["arrowright"] || this.keys["d"]) dx += 1;
      if (this.keys["arrowup"] || this.keys["w"]) dy -= 1;
      if (this.keys["arrowdown"] || this.keys["s"]) dy += 1;

      if (dx !== 0 || dy !== 0) {
        const len = Math.hypot(dx, dy);
        dx = (dx / len) * this.player.speed;
        dy = (dy / len) * this.player.speed;
      } else if (this.player.targetX !== null && this.player.targetY !== null) {
        const tx = this.player.targetX - this.player.x;
        const ty = this.player.targetY - this.player.y;
        const dist = Math.hypot(tx, ty);
        if (dist > 4) {
          dx = (tx / dist) * (this.player.speed + 0.8);
          dy = (ty / dist) * (this.player.speed + 0.8);
        } else {
          this.player.targetX = null;
          this.player.targetY = null;
          if (this.player.pendingRoom) {
            const targetRoom = this.player.pendingRoom;
            this.player.pendingRoom = null;
            this.callbacks.onEnterRoom(targetRoom);
          }
        }
      }

      if (Math.abs(dx) > 0.1 || Math.abs(dy) > 0.1) {
        this.player.isMoving = true;
        this.player.x = Math.max(36, Math.min(this.width - 36, this.player.x + dx));
        this.player.y = Math.max(150, Math.min(this.height - 30, this.player.y + dy));

        if (Math.abs(dx) > Math.abs(dy)) {
          this.player.dir = dx > 0 ? "right" : "left";
        } else {
          this.player.dir = dy > 0 ? "down" : "up";
        }

        this.player.tick++;
        if (this.player.tick % 8 === 0) {
          this.player.frame = (this.player.frame + 1) % 4;
          this.particles.push({
            x: this.player.x + (Math.random() - 0.5) * 10,
            y: this.player.y + 14,
            vy: -0.4,
            size: 4,
            life: 1,
            decay: 0.04,
            color: Math.random() > 0.5 ? "#fbbf24" : "#38bdf8"
          });
        }
      } else {
        this.player.isMoving = false;
        this.player.frame = 0;
        this.player.tick++;
      }

      // Chispas continuas ocasionales en la punta de la varita
      if (Math.random() < 0.14 && this.particles.length < 90) {
        this.particles.push({
          x: this.player.x + 15 + (Math.random() - 0.5) * 4,
          y: this.player.y - 6 + (Math.random() - 0.5) * 4,
          vy: -0.35 - Math.random() * 0.3,
          size: 2,
          life: 0.9,
          decay: 0.045,
          color: Math.random() > 0.4 ? "#38bdf8" : "#fef08a"
        });
      }

      // Notas musicales pixeladas ocasionales desde la guitarra
      if (Math.random() < 0.025 && this.musicNotes.length < 6) {
        this.musicNotes.push({
          x: this.player.x - 12 + (Math.random() - 0.5) * 6,
          y: this.player.y - 16,
          vx: -0.25 + Math.random() * 0.5,
          vy: -0.45,
          life: 1,
          color: Math.random() > 0.5 ? "#fbbf24" : "#c084fc",
          double: Math.random() > 0.5
        });
      }

      // Partículas doradas ascendentes en el Gran Altar al completar los 11 recuerdos
      if (this.callbacks.getUnlockedCount() >= 11 && Math.random() < 0.3 && this.particles.length < 100) {
        this.particles.push({
          x: 390 + (Math.random() - 0.5) * 52,
          y: 205 + (Math.random() - 0.5) * 10,
          vy: -0.7 - Math.random() * 0.5,
          size: 3,
          life: 1,
          decay: 0.022,
          color: Math.random() > 0.3 ? "#fde047" : "#ffffff"
        });
      }

      // Luciérnagas
      this.fireflies.forEach((f) => {
        f.x += f.speedX + Math.sin(this.time * 0.8 + f.phase) * 0.18;
        f.y += f.speedY + Math.cos(this.time * 0.7 + f.phase) * 0.14;
        if (f.x < 16) f.x = this.width - 20;
        if (f.x > this.width - 16) f.x = 20;
        if (f.y < 155) f.y = this.height - 25;
        if (f.y > this.height - 20) f.y = 160;
      });

      // Estrellas fugaces
      this.nextMeteorIn--;
      if (this.nextMeteorIn <= 0) {
        this.shootingStars.push({
          x: 80 + Math.random() * 520,
          y: 8 + Math.random() * 45,
          vx: 4.5 + Math.random() * 2,
          vy: 1.8 + Math.random() * 0.8,
          life: 1
        });
        this.nextMeteorIn = 180 + Math.floor(Math.random() * 220);
      }

      this.shootingStars = this.shootingStars.filter((m) => {
        m.x += m.vx;
        m.y += m.vy;
        m.life -= 0.03;
        return m.life > 0 && m.x < this.width + 40 && m.y < 150;
      });

      this.particles = this.particles.filter((p) => {
        p.y += p.vy;
        p.life -= p.decay;
        return p.life > 0;
      });

      this.musicNotes = this.musicNotes.filter((n) => {
        n.x += n.vx;
        n.y += n.vy;
        n.life -= 0.018;
        return n.life > 0;
      });
    }

    draw() {
      const ctx = this.ctx;
      ctx.imageSmoothingEnabled = false;

      // 1. Enchanted Twilight Sky
      const skyColors = ["#090b1a", "#111633", "#1d244d", "#2c2b59"];
      const bandH = 38;
      skyColors.forEach((c, i) => {
        ctx.fillStyle = c;
        ctx.fillRect(0, i * bandH, this.width, bandH + 2);
      });

      // Stars
      this.stars.forEach((s) => {
        const alpha = 0.45 + 0.55 * Math.sin(this.time * 1.6 + s.phase);
        ctx.fillStyle = `rgba(254, 243, 199, ${alpha.toFixed(2)})`;
        ctx.fillRect(s.x, s.y, s.size, s.size);
      });

      // Estrellas fugaces
      this.shootingStars.forEach((m) => {
        for (let t = 0; t < 5; t++) {
          ctx.globalAlpha = Math.max(0, m.life * (1 - t * 0.2));
          ctx.fillStyle = t === 0 ? "#ffffff" : "#fef08a";
          const sz = t === 0 ? 3 : 2;
          ctx.fillRect(Math.round(m.x - m.vx * t * 1.4), Math.round(m.y - m.vy * t * 1.4), sz, sz);
        }
      });
      ctx.globalAlpha = 1;

      // Pixel Moon
      ctx.fillStyle = "#fef08a";
      ctx.fillRect(685, 24, 30, 30);
      ctx.fillStyle = "#111633";
      ctx.fillRect(697, 22, 22, 22);

      // 2. Distant Hogwarts Pixel Silhouette
      this._drawCastleBackdrop(ctx);

      // 3. Courtyard Stone Floor
      ctx.fillStyle = "#1a1f36";
      ctx.fillRect(0, 148, this.width, this.height - 148);

      // Stone tile grid
      ctx.fillStyle = "#222845";
      for (let y = 154; y < this.height; y += 24) {
        for (let x = ((y / 24) % 2) * 18; x < this.width; x += 36) {
          ctx.fillRect(x, y, 32, 20);
        }
      }

      // Glowing magical cobblestone paths connecting the 5 rooms & Grand Altar
      ctx.fillStyle = "#313a63";
      ctx.fillRect(160, 145, 460, 22);
      ctx.fillRect(160, 345, 460, 22);
      ctx.fillRect(374, 145, 32, 250);
      ctx.fillRect(156, 145, 28, 220);
      ctx.fillRect(596, 145, 28, 220);

      // Floating Candles con halo de luz parpadeante
      this.candles.forEach((c) => {
        const bob = Math.round(Math.sin(this.time * 1.4 + c.phase) * 3);
        const flicker = 0.14 + 0.1 * Math.sin(this.time * 5 + c.phase * 2);
        ctx.fillStyle = `rgba(251, 191, 36, ${flicker.toFixed(2)})`;
        ctx.fillRect(c.x - 6, c.y + bob - 10, 16, 16);
        ctx.fillStyle = `rgba(254, 240, 138, ${(flicker * 1.4).toFixed(2)})`;
        ctx.fillRect(c.x - 2, c.y + bob - 6, 8, 8);
        ctx.fillStyle = "#fef3c7";
        ctx.fillRect(c.x, c.y + bob, 4, 10);
        ctx.fillStyle = "#fbbf24";
        ctx.fillRect(c.x + 1, c.y + bob - 4, 2, 4);
      });

      // 4. Central Altar (Gran Salón / Álbum Finale)
      this._drawGrandAltar(ctx);

      // 5. Four Magical Room Portals
      let nearbyRoom = null;
      ROOMS.forEach((room) => {
        const completed = room.rewardIds.filter((id) => this.callbacks.isUnlocked(id)).length;
        const total = room.rewardIds.length;
        const isHover = this.hoveredRoom === room.id;
        const dist = Math.hypot(this.player.x - room.x, this.player.y - (room.y + 24));
        if (dist < 58) nearbyRoom = room;
        this._drawRoomPortal(ctx, room, completed, total, isHover || dist < 58);
      });

      // 6. Sparkle Particles
      this.particles.forEach((p) => {
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.fillStyle = p.color;
        ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
      });
      ctx.globalAlpha = 1;

      // 7. Player Wizard-Rocker Sprite
      this._drawWizardRocker(ctx, Math.round(this.player.x), Math.round(this.player.y));

      // Notas musicales pixeladas del protagonista
      this.musicNotes.forEach((n) => {
        this._drawPixelNote(ctx, Math.round(n.x), Math.round(n.y), n.color, n.life, n.double);
      });

      // Luciérnagas flotantes
      this.fireflies.forEach((f) => {
        const glow = 0.35 + 0.65 * Math.abs(Math.sin(this.time * 2.1 + f.phase));
        const fx = Math.round(f.x);
        const fy = Math.round(f.y);
        ctx.globalAlpha = glow * 0.28;
        ctx.fillStyle = f.color;
        ctx.fillRect(fx - 2, fy - 2, 6, 6);
        ctx.globalAlpha = glow;
        ctx.fillRect(fx, fy, 2, 2);
      });
      ctx.globalAlpha = 1;

      // 8. Prompt Banner when standing near a door
      if (nearbyRoom) {
        this._drawPromptBubble(ctx, nearbyRoom.x, nearbyRoom.y - 54, `Presiona ENTER o Click: ${nearbyRoom.shortName}`);
      } else if (Math.hypot(this.player.x - 390, this.player.y - 230) < 50) {
        this._drawPromptBubble(ctx, 390, 165, "ENTER / Click: Gran Salón");
      }
    }

    _drawCastleBackdrop(ctx) {
      ctx.fillStyle = "#161b33";
      ctx.beginPath();
      ctx.moveTo(0, 150);
      ctx.lineTo(120, 90);
      ctx.lineTo(260, 130);
      ctx.lineTo(420, 75);
      ctx.lineTo(590, 125);
      ctx.lineTo(780, 88);
      ctx.lineTo(780, 150);
      ctx.closePath();
      ctx.fill();

      const towers = [
        { x: 245, w: 34, h: 72 },
        { x: 285, w: 46, h: 95 },
        { x: 340, w: 68, h: 82 },
        { x: 416, w: 44, h: 105 },
        { x: 468, w: 38, h: 74 }
      ];
      towers.forEach((t) => {
        const top = 148 - t.h;
        ctx.fillStyle = "#1f2544";
        ctx.fillRect(t.x, top, t.w, t.h);
        ctx.fillStyle = "#313b6e";
        for (let r = 0; r < t.w / 2; r += 3) {
          ctx.fillRect(t.x + r, top - r, t.w - r * 2, 3);
        }
        ctx.fillStyle = "#fbbf24";
        for (let wy = top + 14; wy < 138; wy += 16) {
          ctx.fillRect(t.x + 8, wy, 5, 8);
          if (t.w > 40) ctx.fillRect(t.x + t.w - 13, wy, 5, 8);
        }
      });
    }

    _drawGrandAltar(ctx) {
      const x = 390;
      const y = 215;
      const unlockedCount = this.callbacks.getUnlockedCount();
      const allDone = unlockedCount >= 11;
      const pulse = 0.65 + 0.35 * Math.sin(this.time * 2.4);

      if (allDone) {
        const auraR = Math.round(Math.sin(this.time * 2) * 4);
        ctx.fillStyle = `rgba(251, 191, 36, ${(0.12 + 0.08 * pulse).toFixed(2)})`;
        ctx.fillRect(x - 52 - auraR, y - 56 - auraR, 104 + auraR * 2, 92 + auraR * 2);
        ctx.fillStyle = `rgba(254, 240, 138, ${(0.18 + 0.1 * pulse).toFixed(2)})`;
        ctx.fillRect(x - 40, y - 48, 80, 74);

        const starOff = Math.round(Math.sin(this.time * 3) * 3);
        ctx.fillStyle = "#fef08a";
        ctx.fillRect(x - 1, y - 54 - starOff, 2, 10);
        ctx.fillRect(x - 5, y - 50 - starOff, 10, 2);
      }

      // Stone Pedestal
      ctx.fillStyle = "#2b3254";
      ctx.fillRect(x - 36, y - 10, 72, 34);
      ctx.fillStyle = allDone ? "#fbbf24" : "#64748b";
      ctx.fillRect(x - 32, y - 14, 64, 6);

      // Glowing Cup / Guitar Crest
      ctx.fillStyle = allDone ? `rgba(251, 191, 36, ${pulse})` : "rgba(56, 189, 248, 0.35)";
      ctx.fillRect(x - 16, y - 40, 32, 26);
      ctx.fillStyle = allDone ? "#fef08a" : "#94a3b8";
      ctx.fillRect(x - 10, y - 34, 20, 14);
      ctx.fillRect(x - 4, y - 20, 8, 8);

      // Label
      ctx.font = "bold 10px monospace";
      ctx.textAlign = "center";
      ctx.fillStyle = allDone ? "#fde047" : "#cbd5e1";
      ctx.fillText(allDone ? "★ GRAN SALÓN ★" : `GRAN SALÓN (${unlockedCount}/11)`, x, y + 38);
    }

    _drawTorch(ctx, tx, ty, phase) {
      const flicker = Math.sin(this.time * 6 + phase) > 0 ? 1 : 0;
      ctx.fillStyle = flicker ? "rgba(251, 146, 60, 0.22)" : "rgba(251, 191, 36, 0.14)";
      ctx.fillRect(tx - 6, ty - 14, 16, 16);
      ctx.fillStyle = "#475569";
      ctx.fillRect(tx, ty, 4, 12);
      ctx.fillStyle = "#ea580c";
      ctx.fillRect(tx - 1, ty - 6 - flicker, 6, 6);
      ctx.fillStyle = "#fde047";
      ctx.fillRect(tx + 1, ty - 5 - flicker, 2, 4);
    }

    _drawRoomPortal(ctx, room, completed, total, highlighted) {
      const x = room.x;
      const y = room.y;
      const allWon = completed >= total;

      if (highlighted) {
        const wave = (this.time * 18) % 16;
        ctx.globalAlpha = Math.max(0, 0.55 - wave / 16);
        ctx.strokeStyle = allWon ? "#4ade80" : room.accent;
        ctx.lineWidth = 2;
        ctx.strokeRect(x - 54 - wave, y - 42 - wave, 108 + wave * 2, 80 + wave * 2);
        ctx.globalAlpha = 1;
      }

      // House banner backdrop
      ctx.fillStyle = highlighted ? "#3b467a" : "#242b4d";
      ctx.fillRect(x - 54, y - 42, 108, 80);

      // Pixel border
      ctx.strokeStyle = allWon ? "#4ade80" : highlighted ? room.accent : "#475569";
      ctx.lineWidth = highlighted ? 4 : 2;
      ctx.strokeRect(x - 54, y - 42, 108, 80);

      // Antorchas encendidas junto al portal
      this._drawTorch(ctx, x - 44, y - 6, x * 0.1);
      this._drawTorch(ctx, x + 40, y - 6, x * 0.1 + 1.5);

      // Archway Door
      ctx.fillStyle = room.color;
      ctx.fillRect(x - 24, y - 28, 48, 50);
      ctx.fillStyle = "#090b1a";
      ctx.fillRect(x - 18, y - 22, 36, 44);

      // Glowing Portal Swirl
      const glow = 0.5 + 0.5 * Math.sin(this.time * 2.2 + x);
      ctx.fillStyle = allWon ? "rgba(74, 222, 128, 0.35)" : room.accent;
      ctx.globalAlpha = highlighted ? 0.55 : 0.28 + glow * 0.15;
      ctx.fillRect(x - 15, y - 19, 30, 38);
      ctx.globalAlpha = 1;

      // Runas flotantes orbitando/ascendiendo en el portal
      const runeColor = allWon ? "#bbf7d0" : room.accent;
      for (let r = 0; r < 3; r++) {
        const progress = (this.time * 0.7 + r * 0.33 + x * 0.01) % 1;
        const rx = Math.round(x + Math.sin(this.time * 2 + r * 2.1 + x) * 14);
        const ry = Math.round(y + 18 - progress * 38);
        ctx.globalAlpha = Math.sin(progress * Math.PI) * (highlighted ? 0.95 : 0.65);
        ctx.fillStyle = runeColor;
        ctx.fillRect(rx, ry, 3, 3);
      }
      ctx.globalAlpha = 1;

      // Room Icon
      ctx.font = "22px serif";
      ctx.textAlign = "center";
      ctx.fillText(room.icon, x, y + 6);

      // Room Title Pill
      ctx.fillStyle = "#0f172a";
      ctx.fillRect(x - 62, y + 42, 124, 22);
      ctx.strokeStyle = allWon ? "#4ade80" : room.accent;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x - 62, y + 42, 124, 22);

      ctx.font = "bold 10px monospace";
      ctx.fillStyle = "#f8fafc";
      ctx.fillText(`${room.shortName} (${completed}/${total})`, x, y + 57);
    }

    _drawPixelNote(ctx, x, y, color, life, isDouble) {
      ctx.globalAlpha = Math.max(0, life);
      ctx.fillStyle = color;
      ctx.fillRect(x, y, 4, 3);
      ctx.fillRect(x + 3, y - 6, 2, 7);
      ctx.fillRect(x + 5, y - 6, 3, 2);
      if (isDouble) {
        ctx.fillRect(x + 7, y - 1, 4, 3);
        ctx.fillRect(x + 10, y - 6, 2, 6);
        ctx.fillRect(x + 5, y - 6, 6, 2);
      }
      ctx.globalAlpha = 1;
    }

    _drawWizardRocker(ctx, x, y) {
      const p = 3;
      const walkBob = this.player.isMoving && this.player.frame % 2 === 1 ? -2 : 0;
      const idleBreath = !this.player.isMoving && Math.sin(this.time * 2.2) > 0.35 ? -1 : 0;
      const capeSway = !this.player.isMoving ? Math.round(Math.sin(this.time * 2.8)) : 0;
      const ox = x - 12;
      const oy = y - 24 + walkBob + idleBreath;

      // Shadow
      ctx.fillStyle = "rgba(0,0,0,0.45)";
      ctx.fillRect(x - 10, y + 14, 20, 5);

      // Electric Guitar on back
      ctx.fillStyle = "#dc2626";
      ctx.fillRect(ox - 4, oy + 7 * p, 2 * p, 3 * p);
      ctx.fillStyle = "#e2e8f0";
      ctx.fillRect(ox + 7 * p, oy + 1 * p, 2 * p, 1 * p);
      ctx.fillStyle = "#94a3b8";
      ctx.fillRect(ox + 6 * p, oy + 2 * p, 1 * p, 2 * p);

      // Long Dark Hair
      ctx.fillStyle = "#1c1917";
      ctx.fillRect(ox + 1 * p, oy + 0 * p, 6 * p, 2 * p);
      ctx.fillRect(ox + 0 * p, oy + 1 * p, 8 * p, 4 * p);

      // Face
      ctx.fillStyle = "#f5cfa0";
      ctx.fillRect(ox + 2 * p, oy + 2 * p, 4 * p, 3 * p);

      // Eyes
      ctx.fillStyle = "#111827";
      if (this.player.dir !== "up") {
        ctx.fillRect(ox + 2 * p + 1, oy + 3 * p, 2, 2);
        ctx.fillRect(ox + 5 * p - 1, oy + 3 * p, 2, 2);
      }

      // Mustache & Beard
      ctx.fillStyle = "#292524";
      if (this.player.dir !== "up") {
        ctx.fillRect(ox + 2 * p, oy + 4 * p, 4 * p, 1 * p);
        ctx.fillRect(ox + 3 * p, oy + 5 * p - 1, 2 * p, 2);
      }

      // Gryffindor / Rock Scarf
      ctx.fillStyle = "#b91c1c";
      ctx.fillRect(ox + 1 * p, oy + 5 * p, 6 * p, 1 * p);
      ctx.fillStyle = "#fbbf24";
      ctx.fillRect(ox + 3 * p, oy + 5 * p, 2 * p, 2 * p);

      // Wizard Cloak
      ctx.fillStyle = "#1e293b";
      ctx.fillRect(ox + 1 * p + capeSway, oy + 6 * p, 6 * p, 4 * p);
      ctx.fillStyle = "#334155";
      ctx.fillRect(ox + 2 * p, oy + 6 * p, 4 * p, 4 * p);

      // Glowing Wand + destello continuo
      ctx.fillStyle = "#92400e";
      ctx.fillRect(ox + 7 * p, oy + 7 * p, 2 * p, 1 * p);
      const wandPulse = Math.sin(this.time * 5) > 0;
      ctx.fillStyle = wandPulse ? "#7dd3fc" : "#38bdf8";
      ctx.fillRect(ox + 9 * p, oy + 6 * p + 1, 3, 3);
      if (wandPulse) {
        ctx.fillStyle = "rgba(254, 240, 138, 0.75)";
        ctx.fillRect(ox + 9 * p - 1, oy + 6 * p, 5, 1);
        ctx.fillRect(ox + 9 * p + 1, oy + 6 * p - 1, 1, 5);
      }

      // Boots (animated)
      const stepOff = this.player.frame === 1 ? 2 : this.player.frame === 3 ? -2 : 0;
      ctx.fillStyle = "#09090b";
      ctx.fillRect(ox + 2 * p, oy + 10 * p + (stepOff > 0 ? -2 : 0), 2 * p, 2 * p);
      ctx.fillRect(ox + 4 * p, oy + 10 * p + (stepOff < 0 ? -2 : 0), 2 * p, 2 * p);
    }

    _drawPromptBubble(ctx, x, y, text) {
      ctx.font = "bold 11px monospace";
      const w = ctx.measureText(text).width + 20;
      const bx = Math.max(8, Math.min(this.width - w - 8, x - w / 2));
      ctx.fillStyle = "rgba(15, 23, 42, 0.92)";
      ctx.fillRect(bx, y, w, 24);
      ctx.strokeStyle = "#fbbf24";
      ctx.lineWidth = 2;
      ctx.strokeRect(bx, y, w, 24);
      ctx.fillStyle = "#fef08a";
      ctx.textAlign = "center";
      ctx.fillText(text, bx + w / 2, y + 16);
    }
  }

  window.YamiGame.CastleHub = CastleHub;
})();
