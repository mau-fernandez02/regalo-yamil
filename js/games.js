(() => {
  window.YamiGame = window.YamiGame || {};
  const { audio } = window.YamiGame;

  // Helper to cleanly manage active animation frames & listeners per mini-game
  class GameSession {
    constructor() {
      this.cleanups = [];
      this.rafId = null;
      this.ended = false;
    }
    addCleanup(fn) {
      this.cleanups.push(fn);
    }
    destroy() {
      this.ended = true;
      if (this.rafId) cancelAnimationFrame(this.rafId);
      this.cleanups.forEach((fn) => fn());
      this.cleanups = [];
    }
  }

  // Shared procedural Canvas Juice system (Screen Shake, Hit-Stop, Particles, Floating Text)
  function createJuiceFX() {
    const particles = [];
    const texts = [];
    let shake = 0;
    let hitStop = 0;
    let flashAlpha = 0;
    let flashColor = "#ffffff";

    return {
      triggerShake(amount) {
        shake = Math.max(shake, amount);
      },
      triggerHitStop(frames) {
        hitStop = Math.max(hitStop, frames);
      },
      triggerFlash(color, alpha = 0.32) {
        flashColor = color;
        flashAlpha = alpha;
      },
      spawnBurst(x, y, colors, count = 12, speed = 3.2) {
        for (let i = 0; i < count; i++) {
          if (particles.length >= 120) particles.shift();
          const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
          const spd = 1 + Math.random() * speed;
          particles.push({
            x,
            y,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd - 0.6,
            size: Math.random() > 0.5 ? 4 : 3,
            color: colors[Math.floor(Math.random() * colors.length)],
            life: 1,
            decay: 0.03 + Math.random() * 0.02
          });
        }
      },
      spawnText(x, y, text, color = "#fef08a") {
        if (texts.length >= 16) texts.shift();
        texts.push({ x, y, vy: -1.1, text, color, life: 1 });
      },
      consumeHitStop() {
        if (hitStop > 0) {
          hitStop--;
          return true;
        }
        return false;
      },
      beginCamera(ctx) {
        ctx.save();
        if (shake > 0.2) {
          const sx = Math.round((Math.random() - 0.5) * shake * 2);
          const sy = Math.round((Math.random() - 0.5) * shake * 2);
          ctx.translate(sx, sy);
          shake *= 0.82;
        } else {
          shake = 0;
        }
      },
      endCameraAndDrawFX(ctx, width, height) {
        // Particles
        for (let i = particles.length - 1; i >= 0; i--) {
          const p = particles[i];
          p.x += p.vx;
          p.y += p.vy;
          p.vy += 0.08;
          p.life -= p.decay;
          if (p.life <= 0) {
            particles.splice(i, 1);
            continue;
          }
          ctx.globalAlpha = p.life;
          ctx.fillStyle = p.color;
          ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
        }
        ctx.globalAlpha = 1;

        // Floating Pixel Texts
        ctx.font = 'bold 11px "Press Start 2P", monospace';
        ctx.textAlign = "center";
        for (let i = texts.length - 1; i >= 0; i--) {
          const t = texts[i];
          t.y += t.vy;
          t.life -= 0.024;
          if (t.life <= 0) {
            texts.splice(i, 1);
            continue;
          }
          ctx.globalAlpha = Math.min(1, t.life * 1.4);
          ctx.fillStyle = "#000000";
          ctx.fillText(t.text, Math.round(t.x) + 2, Math.round(t.y) + 2);
          ctx.fillStyle = t.color;
          ctx.fillText(t.text, Math.round(t.x), Math.round(t.y));
        }
        ctx.globalAlpha = 1;
        ctx.restore();

        // Impact Screen Flash
        if (flashAlpha > 0.01) {
          ctx.fillStyle = flashColor;
          ctx.globalAlpha = flashAlpha;
          ctx.fillRect(0, 0, width, height);
          ctx.globalAlpha = 1;
          flashAlpha *= 0.8;
        }
      }
    };
  }

  function launchMiniGame(roomId, container, hooks) {
    switch (roomId) {
      case "quidditch":
        return startQuidditchGame(container, hooks);
      case "duels":
        return startRockDuelGame(container, hooks);
      case "library":
        return startPensieveMemoryGame(container, hooks);
      case "stage":
        return startStageCatchGame(container, hooks);
      case "express":
        return startExpressGame(container, hooks);
    }
  }

  // =========================================================================
  // 1. TORRE DE QUIDDITCH (Broomstick Flight — unlocks photos 1, 2, 3)
  // =========================================================================
  function startQuidditchGame(container, hooks) {
    const session = new GameSession();
    container.innerHTML = `
      <div class="mg-header">
        <div>
          <h3>🧹 Torre de Quidditch</h3>
          <p class="mg-sub"><strong>ESPACIO / TAP</strong>: Volar · Esquiva Bludgers · Meta: <strong>9 pts</strong></p>
        </div>
        <div class="mg-stats">
          <span id="q-score" class="badge-gold">Puntos: 0 / 9</span>
          <span id="q-hearts" class="badge-red">❤️❤️❤️</span>
        </div>
      </div>
      <canvas id="mg-canvas" class="mg-canvas" width="700" height="360"></canvas>
      <div class="mg-controls-hint">
        <button id="q-fly-btn" class="pixel-btn btn-gold">⬆️ VOLAR / IMPULSAR</button>
      </div>
    `;

    const canvas = container.querySelector("#mg-canvas");
    const ctx = canvas.getContext("2d");
    const scoreEl = container.querySelector("#q-score");
    const heartsEl = container.querySelector("#q-hearts");
    const flyBtn = container.querySelector("#q-fly-btn");
    const fx = createJuiceFX();

    let score = 0;
    let hearts = 3;
    let thrust = false;
    let invuln = 0;
    let tick = 0;

    const rider = { x: 95, y: 170, vy: 0 };
    const items = [];
    const clouds = Array.from({ length: 7 }, (_, i) => ({
      x: i * 120,
      y: 35 + (i % 3) * 45,
      w: 56 + (i % 2) * 24
    }));

    const unlockThresholds = [
      { pts: 3, id: 1 },
      { pts: 6, id: 2 },
      { pts: 9, id: 3 }
    ];

    const checkRewards = () => {
      for (const t of unlockThresholds) {
        if (score >= t.pts && !hooks.isUnlocked(t.id)) {
          hooks.onUnlockPhoto(t.id);
        }
      }
      if (score >= 9 && !session.ended) {
        session.ended = true;
        setTimeout(() => hooks.onCompleteRoom("quidditch"), 650);
      }
    };

    const spawnItem = () => {
      const r = Math.random();
      if (r < 0.48) {
        items.push({ type: "snitch", x: 720, y: 45 + Math.random() * 260, r: 14, vx: 3.4 });
      } else if (r < 0.72) {
        items.push({ type: "guitar", x: 720, y: 50 + Math.random() * 250, r: 16, vx: 3.8 });
      } else {
        items.push({ type: "bludger", x: 720, y: 45 + Math.random() * 265, r: 15, vx: 4.1 });
      }
    };

    const setThrust = (v) => {
      thrust = v;
    };

    const onKeyDown = (e) => {
      if (e.code === "Space" || e.code === "ArrowUp" || e.key.toLowerCase() === "w") {
        e.preventDefault();
        setThrust(true);
      }
    };
    const onKeyUp = (e) => {
      if (e.code === "Space" || e.code === "ArrowUp" || e.key.toLowerCase() === "w") {
        setThrust(false);
      }
    };
    const onPointerUp = () => setThrust(false);

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    canvas.addEventListener("pointerdown", () => setThrust(true));
    window.addEventListener("pointerup", onPointerUp);
    flyBtn.addEventListener("pointerdown", () => setThrust(true));
    flyBtn.addEventListener("pointerup", onPointerUp);

    session.addCleanup(() => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("pointerup", onPointerUp);
    });

    const loop = () => {
      if (session.ended) return;
      ctx.imageSmoothingEnabled = false;

      if (!fx.consumeHitStop()) {
        tick++;
        if (tick % 46 === 0) spawnItem();
        if (invuln > 0) invuln--;

        rider.vy += thrust ? -0.58 : 0.34;
        rider.vy = Math.max(-5.5, Math.min(5.5, rider.vy));
        rider.y = Math.max(24, Math.min(325, rider.y + rider.vy));

        clouds.forEach((c) => {
          c.x -= 1.1;
          if (c.x < -100) c.x = 720;
        });

        for (let i = items.length - 1; i >= 0; i--) {
          const it = items[i];
          it.x -= it.vx;
          const hit = Math.hypot(it.x - rider.x, it.y - rider.y) < it.r + 18;

          if (hit) {
            if (it.type === "snitch") {
              score += 1;
              audio.playSfx("collect");
              fx.spawnBurst(it.x, it.y, ["#fef08a", "#fbbf24", "#ffffff"], 12);
              fx.spawnText(it.x, it.y - 10, "+1", "#fef08a");
            } else if (it.type === "guitar") {
              score += 2;
              audio.playSfx("chord");
              fx.spawnBurst(it.x, it.y, ["#ef4444", "#38bdf8", "#fbbf24"], 16, 3.8);
              fx.spawnText(it.x, it.y - 10, "+2 ROCK!", "#38bdf8");
              fx.triggerShake(3);
            } else if (it.type === "bludger" && invuln === 0) {
              hearts--;
              invuln = 55;
              audio.playSfx("hit");
              fx.triggerHitStop(4);
              fx.triggerShake(9);
              fx.triggerFlash("#ef4444", 0.35);
              fx.spawnBurst(rider.x, rider.y, ["#ef4444", "#7f1d1d", "#fb923c"], 14, 4);
              fx.spawnText(rider.x, rider.y - 24, "-1 ❤️", "#fca5a5");
              heartsEl.textContent = "❤️".repeat(Math.max(0, hearts)) || "💀";
              if (hearts <= 0) {
                hearts = 3;
                score = Math.max(0, score - 2);
                heartsEl.textContent = "❤️❤️❤️";
                fx.spawnText(rider.x, rider.y - 40, "-2 PTS", "#ef4444");
              }
            }
            scoreEl.textContent = `Puntos: ${Math.min(9, score)} / 9`;
            items.splice(i, 1);
            checkRewards();
            continue;
          }

          if (it.x < -30) {
            items.splice(i, 1);
          }
        }
      }

      fx.beginCamera(ctx);

      // Background
      ctx.fillStyle = "#101833";
      ctx.fillRect(0, 0, 700, 360);
      ctx.fillStyle = "#1c274f";
      ctx.fillRect(0, 140, 700, 140);

      // Castle & Snow Lake
      ctx.fillStyle = "#0b1024";
      ctx.fillRect(420, 150, 34, 100);
      ctx.fillRect(465, 120, 48, 130);
      ctx.fillRect(524, 142, 40, 108);
      ctx.fillStyle = "#fbbf24";
      ctx.fillRect(482, 142, 6, 10);
      ctx.fillRect(482, 166, 6, 10);
      ctx.fillStyle = "#cbd5e1";
      ctx.fillRect(0, 290, 700, 70);
      ctx.fillStyle = "#94a3b8";
      ctx.fillRect(0, 315, 700, 45);

      ctx.fillStyle = "rgba(226, 232, 240, 0.16)";
      clouds.forEach((c) => ctx.fillRect(c.x, c.y, c.w, 16));

      items.forEach((it) => {
        if (it.type === "snitch") {
          ctx.fillStyle = "#fef08a";
          ctx.fillRect(it.x - 7, it.y - 7, 14, 14);
          ctx.fillStyle = "#f8fafc";
          ctx.fillRect(it.x - 16, it.y - 10 + (tick % 8 < 4 ? -3 : 2), 10, 5);
          ctx.fillRect(it.x + 6, it.y - 10 + (tick % 8 < 4 ? -3 : 2), 10, 5);
        } else if (it.type === "guitar") {
          ctx.font = "22px serif";
          ctx.textAlign = "center";
          ctx.fillText("🎸", it.x, it.y + 7);
        } else {
          ctx.fillStyle = "#450a0a";
          ctx.fillRect(it.x - 12, it.y - 12, 24, 24);
          ctx.fillStyle = "#ef4444";
          ctx.fillRect(it.x - 6, it.y - 6, 12, 12);
        }
      });

      if (invuln % 6 < 4) {
        ctx.fillStyle = "#92400e";
        ctx.fillRect(rider.x - 26, rider.y + 6, 46, 5);
        ctx.fillStyle = "#d97706";
        ctx.fillRect(rider.x - 36, rider.y + 2, 12, 12);
        ctx.fillStyle = "#b91c1c";
        ctx.fillRect(rider.x - 14, rider.y - 8, 20, 14);
        ctx.fillStyle = "#fbbf24";
        ctx.fillRect(rider.x + 2, rider.y - 8, 8, 5);
        ctx.fillStyle = "#f5cfa0";
        ctx.fillRect(rider.x - 4, rider.y - 20, 12, 12);
        ctx.fillStyle = "#1c1917";
        ctx.fillRect(rider.x - 8, rider.y - 24, 18, 7);
      }

      fx.endCameraAndDrawFX(ctx, 700, 360);
      session.rafId = requestAnimationFrame(loop);
    };

    session.rafId = requestAnimationFrame(loop);
    return session;
  }

  // =========================================================================
  // 2. SALA DE DUELOS ROCK (Rhythm / Spell Tap — unlocks photos 4, 5, 6)
  // =========================================================================
  function startRockDuelGame(container, hooks) {
    const session = new GameSession();
    const lanes = [
      { key: "a", label: "A", icon: "⚡", color: "#fbbf24" },
      { key: "s", label: "S", icon: "🎸", color: "#ef4444" },
      { key: "d", label: "D", icon: "🔥", color: "#38bdf8" },
      { key: "f", label: "F", icon: "✨", color: "#c084fc" }
    ];

    container.innerHTML = `
      <div class="mg-header">
        <div>
          <h3>🎸 Sala de Duelos Rock</h3>
          <p class="mg-sub"><strong>A, S, D, F</strong> o <strong>Toca</strong> en la barra dorada · Meta: <strong>12 aciertos</strong></p>
        </div>
        <div class="mg-stats">
          <span id="d-score" class="badge-gold">Acordes: 0 / 12</span>
          <span id="d-feedback" class="badge-cyan">¡Listo!</span>
        </div>
      </div>
      <canvas id="mg-canvas" class="mg-canvas" width="520" height="330"></canvas>
      <div class="duel-pads">
        ${lanes
          .map(
            (l, idx) =>
              `<button class="duel-pad" data-lane="${idx}" style="--pad-color:${l.color}">
                <span class="pad-icon">${l.icon}</span>
                <span class="pad-key">${l.label}</span>
              </button>`
          )
          .join("")}
      </div>
    `;

    const canvas = container.querySelector("#mg-canvas");
    const ctx = canvas.getContext("2d");
    const scoreEl = container.querySelector("#d-score");
    const fbEl = container.querySelector("#d-feedback");
    const pads = container.querySelectorAll(".duel-pad");
    const fx = createJuiceFX();

    let hits = 0;
    let tick = 0;
    const hitY = 278;
    const laneW = 130;
    const notes = [];
    const flashes = [0, 0, 0, 0];

    const unlockThresholds = [
      { pts: 6, id: 4 },
      { pts: 12, id: 5 }
    ];

    const triggerLane = (laneIdx) => {
      if (session.ended) return;
      flashes[laneIdx] = 10;
      let matched = false;
      for (let i = 0; i < notes.length; i++) {
        const n = notes[i];
        const diff = Math.abs(n.y - hitY);
        if (n.lane === laneIdx && diff < 42) {
          notes.splice(i, 1);
          hits++;
          matched = true;
          audio.playSfx("chord");

          const cx = laneIdx * laneW + laneW / 2;
          const isPerfect = diff < 16;
          fx.spawnBurst(cx, hitY, [lanes[laneIdx].color, "#ffffff", "#fef08a"], isPerfect ? 16 : 10, 3.5);
          fx.spawnText(cx, hitY - 24, isPerfect ? "¡ACORDE!" : "+1", isPerfect ? "#fef08a" : lanes[laneIdx].color);
          if (isPerfect) {
            fx.triggerShake(4);
            fx.triggerHitStop(2);
            fx.triggerFlash(lanes[laneIdx].color, 0.16);
          }

          fbEl.textContent = isPerfect ? "¡ACORDE PERFECTO!" : "¡ACORDE MÁGICO!";
          scoreEl.textContent = `Acordes: ${Math.min(12, hits)} / 12`;
          for (const t of unlockThresholds) {
            if (hits >= t.pts && !hooks.isUnlocked(t.id)) {
              hooks.onUnlockPhoto(t.id);
            }
          }
          if (hits >= 12) {
            session.ended = true;
            setTimeout(() => hooks.onCompleteRoom("duels"), 650);
          }
          break;
        }
      }
      if (!matched) {
        audio.playSfx("click");
        fbEl.textContent = "¡Sigue tocando!";
      }
    };

    pads.forEach((btn) => {
      btn.addEventListener("pointerdown", () => {
        triggerLane(Number(btn.dataset.lane));
      });
    });

    const onKeyDown = (e) => {
      const idx = lanes.findIndex((l) => l.key === e.key.toLowerCase());
      if (idx !== -1) {
        e.preventDefault();
        triggerLane(idx);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    session.addCleanup(() => window.removeEventListener("keydown", onKeyDown));

    const loop = () => {
      if (session.ended) return;
      ctx.imageSmoothingEnabled = false;

      if (!fx.consumeHitStop()) {
        tick++;
        if (tick % 32 === 0) {
          notes.push({
            lane: Math.floor(Math.random() * 4),
            y: -20,
            speed: 3.1
          });
        }
        for (let i = notes.length - 1; i >= 0; i--) {
          notes[i].y += notes[i].speed;
          if (notes[i].y > 350) notes.splice(i, 1);
        }
      }

      fx.beginCamera(ctx);

      ctx.fillStyle = "#0b0d17";
      ctx.fillRect(0, 0, 520, 330);

      lanes.forEach((l, i) => {
        ctx.fillStyle = i % 2 === 0 ? "#13172b" : "#181d36";
        ctx.fillRect(i * laneW, 0, laneW - 2, 330);
        if (flashes[i] > 0) {
          flashes[i]--;
          ctx.fillStyle = l.color;
          ctx.globalAlpha = 0.28;
          ctx.fillRect(i * laneW, hitY - 24, laneW - 2, 48);
          ctx.globalAlpha = 1;
        }
      });

      ctx.fillStyle = "rgba(251, 191, 36, 0.25)";
      ctx.fillRect(0, hitY - 18, 520, 36);
      ctx.fillStyle = "#fbbf24";
      ctx.fillRect(0, hitY - 2, 520, 4);

      notes.forEach((n) => {
        const lane = lanes[n.lane];
        const cx = n.lane * laneW + laneW / 2;
        ctx.fillStyle = lane.color;
        ctx.fillRect(cx - 24, n.y - 16, 48, 32);
        ctx.fillStyle = "#090b1a";
        ctx.fillRect(cx - 20, n.y - 12, 40, 24);
        ctx.font = "18px serif";
        ctx.textAlign = "center";
        ctx.fillText(lane.icon, cx, n.y + 6);
      });

      fx.endCameraAndDrawFX(ctx, 520, 330);
      session.rafId = requestAnimationFrame(loop);
    };

    session.rafId = requestAnimationFrame(loop);
    return session;
  }

  // =========================================================================
  // 3. BIBLIOTECA DEL PENSADERO (Pixel Memory — unlocks photos 7, 8, 9)
  // =========================================================================
  function startPensieveMemoryGame(container, hooks) {
    const session = new GameSession();
    const icons = ["🦉", "🎸", "⚡", "🎩", "🔮", "💿", "🧪", "👑"];
    const deck = [...icons, ...icons]
      .map((icon, idx) => ({ id: idx, icon, sort: Math.random() }))
      .sort((a, b) => a.sort - b.sort);

    let flipped = [];
    let matchedCount = 0;
    let locked = false;

    container.innerHTML = `
      <div class="mg-header">
        <div>
          <h3>📖 Biblioteca del Pensadero</h3>
          <p class="mg-sub">Encuentra los <strong>8 pares</strong> mágicos.</p>
        </div>
        <div class="mg-stats">
          <span id="m-score" class="badge-gold">Pares: 0 / 8</span>
        </div>
      </div>
      <div class="memory-grid">
        ${deck
          .map(
            (card, idx) => `
            <button class="mem-card" data-idx="${idx}">
              <span class="mem-front">✦</span>
              <span class="mem-back">${card.icon}</span>
            </button>`
          )
          .join("")}
      </div>
    `;

    const scoreEl = container.querySelector("#m-score");
    const cardEls = container.querySelectorAll(".mem-card");

    const unlockThresholds = [
      { pairs: 4, id: 6 },
      { pairs: 8, id: 7 }
    ];

    const spawnCardBurst = (btn, label) => {
      const colors = ["#4ade80", "#fbbf24", "#38bdf8", "#ffffff"];
      for (let i = 0; i < 8; i++) {
        const spark = document.createElement("span");
        spark.className = "mem-spark";
        const ang = (Math.PI * 2 * i) / 8;
        const dist = 24 + Math.random() * 20;
        spark.style.left = "50%";
        spark.style.top = "50%";
        spark.style.background = colors[i % colors.length];
        spark.style.setProperty("--dx", `${Math.round(Math.cos(ang) * dist)}px`);
        spark.style.setProperty("--dy", `${Math.round(Math.sin(ang) * dist)}px`);
        btn.appendChild(spark);
        setTimeout(() => spark.remove(), 500);
      }
      if (label) {
        const txt = document.createElement("span");
        txt.className = "mem-float-text";
        txt.textContent = label;
        txt.style.left = "50%";
        txt.style.top = "15%";
        btn.appendChild(txt);
        setTimeout(() => txt.remove(), 680);
      }
    };

    cardEls.forEach((btn) => {
      btn.addEventListener("click", () => {
        if (locked || session.ended) return;
        const idx = Number(btn.dataset.idx);
        if (btn.classList.contains("is-flipped") || btn.classList.contains("is-matched")) return;

        audio.playSfx("flip");
        btn.classList.add("is-flipped");
        flipped.push({ idx, btn, icon: deck[idx].icon });

        if (flipped.length === 2) {
          locked = true;
          const [a, b] = flipped;
          if (a.icon === b.icon) {
            a.btn.classList.add("is-matched");
            b.btn.classList.add("is-matched");
            spawnCardBurst(a.btn, "+1 PAR");
            spawnCardBurst(b.btn, null);
            matchedCount++;
            audio.playSfx("match");
            scoreEl.textContent = `Pares: ${matchedCount} / 8`;
            flipped = [];
            locked = false;

            for (const t of unlockThresholds) {
              if (matchedCount >= t.pairs && !hooks.isUnlocked(t.id)) {
                hooks.onUnlockPhoto(t.id);
              }
            }
            if (matchedCount >= 8) {
              session.ended = true;
              setTimeout(() => hooks.onCompleteRoom("library"), 650);
            }
          } else {
            const timer = setTimeout(() => {
              a.btn.classList.remove("is-flipped");
              b.btn.classList.remove("is-flipped");
              flipped = [];
              locked = false;
            }, 600);
            session.addCleanup(() => clearTimeout(timer));
          }
        }
      });
    });

    return session;
  }

  // =========================================================================
  // 4. PATIO DE POCIONES & AMPLIS (Catcher — unlocks photos 10, 11)
  // =========================================================================
  function startStageCatchGame(container, hooks) {
    const session = new GameSession();
    container.innerHTML = `
      <div class="mg-header">
        <div>
          <h3>⚡ Patio de Pociones & Amplis</h3>
          <p class="mg-sub"><strong>← → / A D / Arrastra</strong> · Atrapa 🎸⭐🎂, esquiva 💀 · Meta: <strong>12 pts</strong></p>
        </div>
        <div class="mg-stats">
          <span id="s-score" class="badge-gold">Puntos: 0 / 12</span>
        </div>
      </div>
      <canvas id="mg-canvas" class="mg-canvas" width="660" height="340"></canvas>
      <div class="mg-controls-hint">
        <button id="s-left" class="pixel-btn">⬅️ IZQ</button>
        <button id="s-right" class="pixel-btn">DER ➡️</button>
      </div>
    `;

    const canvas = container.querySelector("#mg-canvas");
    const ctx = canvas.getContext("2d");
    const scoreEl = container.querySelector("#s-score");
    const leftBtn = container.querySelector("#s-left");
    const rightBtn = container.querySelector("#s-right");
    const fx = createJuiceFX();

    let playerX = 330;
    let moveDir = 0;
    let score = 0;
    let tick = 0;
    const drops = [];

    const unlockThresholds = [
      { pts: 6, id: 8 },
      { pts: 12, id: 9 }
    ];

    const onKeyDown = (e) => {
      const k = e.key.toLowerCase();
      if (k === "arrowleft" || k === "a") moveDir = -1;
      if (k === "arrowright" || k === "d") moveDir = 1;
    };
    const onKeyUp = (e) => {
      const k = e.key.toLowerCase();
      if ((k === "arrowleft" || k === "a") && moveDir === -1) moveDir = 0;
      if ((k === "arrowright" || k === "d") && moveDir === 1) moveDir = 0;
    };
    const onPointerMove = (e) => {
      if (e.buttons > 0 || e.pointerType === "mouse") {
        const rect = canvas.getBoundingClientRect();
        playerX = ((e.clientX - rect.left) / rect.width) * 660;
      }
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    canvas.addEventListener("pointermove", onPointerMove);
    canvas.addEventListener("pointerdown", onPointerMove);
    leftBtn.addEventListener("pointerdown", () => (moveDir = -1));
    leftBtn.addEventListener("pointerup", () => (moveDir = 0));
    rightBtn.addEventListener("pointerdown", () => (moveDir = 1));
    rightBtn.addEventListener("pointerup", () => (moveDir = 0));

    session.addCleanup(() => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    });

    const loop = () => {
      if (session.ended) return;
      ctx.imageSmoothingEnabled = false;

      if (!fx.consumeHitStop()) {
        tick++;
        playerX = Math.max(36, Math.min(624, playerX + moveDir * 6.2));

        if (tick % 28 === 0) {
          const r = Math.random();
          const good = r > 0.22;
          const icon = good ? (r > 0.72 ? "🎂" : r > 0.48 ? "🎸" : "⭐") : "💀";
          drops.push({
            x: 35 + Math.random() * 590,
            y: -20,
            vy: 2.6 + Math.random() * 1.4,
            good,
            icon
          });
        }

        for (let i = drops.length - 1; i >= 0; i--) {
          const d = drops[i];
          d.y += d.vy;

          if (Math.abs(d.x - playerX) < 32 && d.y > 270 && d.y < 318) {
            if (d.good) {
              const pts = d.icon === "🎂" ? 2 : 1;
              score += pts;
              audio.playSfx("collect");
              fx.spawnBurst(
                d.x,
                d.y,
                pts === 2 ? ["#fbbf24", "#f43f5e", "#4ade80", "#ffffff"] : ["#38bdf8", "#fbbf24"],
                pts === 2 ? 15 : 10
              );
              fx.spawnText(d.x, d.y - 12, pts === 2 ? "+2!" : "+1", pts === 2 ? "#4ade80" : "#fef08a");
            } else {
              score = Math.max(0, score - 1);
              audio.playSfx("hit");
              fx.triggerHitStop(4);
              fx.triggerShake(8);
              fx.triggerFlash("#ef4444", 0.32);
              fx.spawnBurst(d.x, d.y, ["#ef4444", "#94a3b8", "#1f2937"], 14, 3.8);
              fx.spawnText(d.x, d.y - 12, "-1", "#ef4444");
            }
            scoreEl.textContent = `Puntos: ${Math.min(12, score)} / 12`;
            drops.splice(i, 1);

            for (const t of unlockThresholds) {
              if (score >= t.pts && !hooks.isUnlocked(t.id)) {
                hooks.onUnlockPhoto(t.id);
              }
            }
            if (score >= 12) {
              session.ended = true;
              setTimeout(() => hooks.onCompleteRoom("stage"), 650);
            }
            continue;
          }

          if (d.y > 360) drops.splice(i, 1);
        }
      }

      fx.beginCamera(ctx);

      ctx.fillStyle = "#111428";
      ctx.fillRect(0, 0, 660, 340);
      ctx.fillStyle = "rgba(168, 85, 247, 0.12)";
      ctx.beginPath();
      ctx.moveTo(120, 0);
      ctx.lineTo(240, 340);
      ctx.lineTo(40, 340);
      ctx.fill();
      ctx.fillStyle = "rgba(56, 189, 248, 0.12)";
      ctx.beginPath();
      ctx.moveTo(540, 0);
      ctx.lineTo(620, 340);
      ctx.lineTo(420, 340);
      ctx.fill();

      ctx.fillStyle = "#1f2937";
      ctx.fillRect(0, 305, 660, 35);

      drops.forEach((d) => {
        ctx.font = "24px serif";
        ctx.textAlign = "center";
        ctx.fillText(d.icon, d.x, d.y);
      });

      // Wizard-Rocker Catcher
      ctx.fillStyle = "#b91c1c";
      ctx.fillRect(playerX - 24, 282, 48, 22);
      ctx.fillStyle = "#fbbf24";
      ctx.fillRect(playerX - 24, 282, 48, 5);
      ctx.fillStyle = "#f5cfa0";
      ctx.fillRect(playerX - 10, 266, 20, 16);
      ctx.fillStyle = "#1c1917";
      ctx.fillRect(playerX - 14, 260, 28, 9);

      fx.endCameraAndDrawFX(ctx, 660, 340);
      session.rafId = requestAnimationFrame(loop);
    };

    session.rafId = requestAnimationFrame(loop);
    return session;
  }

  // =========================================================================
  // 5. EXPRESO HOGWARTS ROCK (3-Lane Rail Runner — unlocks photos 10, 11)
  // =========================================================================
  function startExpressGame(container, hooks) {
    const session = new GameSession();
    container.innerHTML = `
      <div class="mg-header">
        <div>
          <h3>🚂 Expreso Hogwarts Rock</h3>
          <p class="mg-sub"><strong>↑ ↓ / W S / Toca carril</strong> · Recoge ⚡🎫, esquiva 🚧 · Meta: <strong>10 pts</strong></p>
        </div>
        <div class="mg-stats">
          <span id="e-score" class="badge-gold">Puntos: 0 / 10</span>
          <span id="e-hearts" class="badge-red">❤️❤️❤️</span>
        </div>
      </div>
      <canvas id="mg-canvas" class="mg-canvas" width="680" height="330"></canvas>
      <div class="mg-controls-hint">
        <button id="e-up" class="pixel-btn">▲ SUBIR</button>
        <button id="e-down" class="pixel-btn">▼ BAJAR</button>
      </div>
    `;

    const canvas = container.querySelector("#mg-canvas");
    const ctx = canvas.getContext("2d");
    const scoreEl = container.querySelector("#e-score");
    const heartsEl = container.querySelector("#e-hearts");
    const upBtn = container.querySelector("#e-up");
    const downBtn = container.querySelector("#e-down");
    const fx = createJuiceFX();

    const laneYs = [95, 175, 255];
    let lane = 1;
    let trainY = laneYs[1];
    let score = 0;
    let hearts = 3;
    let invuln = 0;
    let tick = 0;
    const entities = [];

    const unlockThresholds = [
      { pts: 5, id: 10 },
      { pts: 10, id: 11 }
    ];

    const moveLane = (delta) => {
      if (session.ended) return;
      const next = Math.max(0, Math.min(2, lane + delta));
      if (next !== lane) {
        lane = next;
        audio.playSfx("click");
      }
    };

    const onKeyDown = (e) => {
      const k = e.key.toLowerCase();
      if (k === "arrowup" || k === "w") {
        e.preventDefault();
        moveLane(-1);
      } else if (k === "arrowdown" || k === "s") {
        e.preventDefault();
        moveLane(1);
      }
    };

    const onCanvasTap = (e) => {
      if (session.ended) return;
      const rect = canvas.getBoundingClientRect();
      const py = ((e.clientY - rect.top) / rect.height) * 330;
      let closest = 0;
      let bestDist = Infinity;
      laneYs.forEach((ly, idx) => {
        const d = Math.abs(py - ly);
        if (d < bestDist) {
          bestDist = d;
          closest = idx;
        }
      });
      if (closest !== lane) {
        lane = closest;
        audio.playSfx("click");
      }
    };

    window.addEventListener("keydown", onKeyDown);
    canvas.addEventListener("pointerdown", onCanvasTap);
    upBtn.addEventListener("pointerdown", () => moveLane(-1));
    downBtn.addEventListener("pointerdown", () => moveLane(1));

    session.addCleanup(() => {
      window.removeEventListener("keydown", onKeyDown);
      canvas.removeEventListener("pointerdown", onCanvasTap);
    });

    const loop = () => {
      if (session.ended) return;
      ctx.imageSmoothingEnabled = false;

      if (!fx.consumeHitStop()) {
        tick++;
        if (invuln > 0) invuln--;
        trainY += (laneYs[lane] - trainY) * 0.28;

        if (tick % 30 === 0) {
          const r = Math.random();
          const type = r < 0.36 ? "bolt" : r < 0.56 ? "ticket" : "barrier";
          entities.push({
            lane: Math.floor(Math.random() * 3),
            x: 705,
            vx: 4.4 + Math.min(1.6, score * 0.12),
            type
          });
        }

        for (let i = entities.length - 1; i >= 0; i--) {
          const ent = entities[i];
          ent.x -= ent.vx;
          const ey = laneYs[ent.lane];
          const hit = Math.abs(ent.x - 108) < 34 && Math.abs(ey - trainY) < 26;

          if (hit) {
            if (ent.type === "bolt") {
              score += 1;
              audio.playSfx("collect");
              fx.spawnBurst(ent.x, ey, ["#fbbf24", "#fef08a", "#ffffff"], 10);
              fx.spawnText(ent.x, ey - 14, "+1", "#fef08a");
            } else if (ent.type === "ticket") {
              score += 2;
              audio.playSfx("chord");
              fx.spawnBurst(ent.x, ey, ["#fb923c", "#38bdf8", "#fef08a"], 15, 3.6);
              fx.spawnText(ent.x, ey - 14, "+2 VIP!", "#38bdf8");
              fx.triggerShake(3);
            } else if (ent.type === "barrier" && invuln === 0) {
              hearts--;
              invuln = 55;
              audio.playSfx("hit");
              fx.triggerHitStop(4);
              fx.triggerShake(9);
              fx.triggerFlash("#ef4444", 0.34);
              fx.spawnBurst(108, trainY, ["#ef4444", "#fb923c", "#7f1d1d"], 14, 4);
              fx.spawnText(108, trainY - 22, "-1 ❤️", "#fca5a5");
              heartsEl.textContent = "❤️".repeat(Math.max(0, hearts)) || "💀";
              if (hearts <= 0) {
                hearts = 3;
                score = Math.max(0, score - 2);
                heartsEl.textContent = "❤️❤️❤️";
                fx.spawnText(108, trainY - 38, "-2 PTS", "#ef4444");
              }
            }

            scoreEl.textContent = `Puntos: ${Math.min(10, score)} / 10`;
            entities.splice(i, 1);

            for (const t of unlockThresholds) {
              if (score >= t.pts && !hooks.isUnlocked(t.id)) {
                hooks.onUnlockPhoto(t.id);
              }
            }
            if (score >= 10) {
              session.ended = true;
              setTimeout(() => hooks.onCompleteRoom("express"), 650);
            }
            continue;
          }

          if (ent.x < -36) entities.splice(i, 1);
        }
      }

      fx.beginCamera(ctx);

      // Night Sky + Distant Hills
      ctx.fillStyle = "#0b0f24";
      ctx.fillRect(0, 0, 680, 330);
      ctx.fillStyle = "#161d3b";
      ctx.fillRect(0, 52, 680, 278);

      // 3 Railway Tracks with animated sleepers
      const sleeperOffset = (tick * 5) % 32;
      laneYs.forEach((ly) => {
        ctx.fillStyle = "#1e293b";
        ctx.fillRect(0, ly - 18, 680, 36);
        ctx.fillStyle = "#475569";
        for (let sx = -sleeperOffset; sx < 680; sx += 32) {
          ctx.fillRect(sx, ly - 14, 8, 28);
        }
        ctx.fillStyle = "#94a3b8";
        ctx.fillRect(0, ly - 12, 680, 3);
        ctx.fillRect(0, ly + 9, 680, 3);
      });

      // Entities
      entities.forEach((ent) => {
        const ey = laneYs[ent.lane];
        ctx.font = "24px serif";
        ctx.textAlign = "center";
        if (ent.type === "bolt") {
          ctx.fillText("⚡", ent.x, ey + 8);
        } else if (ent.type === "ticket") {
          ctx.fillText("🎫", ent.x, ey + 8);
        } else {
          ctx.fillText("🚧", ent.x, ey + 8);
        }
      });

      // Pixel Hogwarts Rock Express Locomotive
      if (invuln % 6 < 4) {
        const tx = 76;
        const ty = Math.round(trainY);
        // Steam puff
        if (tick % 6 < 3) {
          ctx.fillStyle = "rgba(226, 232, 240, 0.45)";
          ctx.fillRect(tx + 34, ty - 30, 10, 8);
          ctx.fillRect(tx + 24, ty - 36, 12, 8);
        }
        // Engine body
        ctx.fillStyle = "#b91c1c";
        ctx.fillRect(tx, ty - 14, 56, 24);
        ctx.fillStyle = "#fbbf24";
        ctx.fillRect(tx, ty - 4, 56, 4);
        // Cabin & Chimney
        ctx.fillStyle = "#1e293b";
        ctx.fillRect(tx + 4, ty - 22, 18, 10);
        ctx.fillRect(tx + 40, ty - 22, 8, 8);
        // Front headlight
        ctx.fillStyle = "#fef08a";
        ctx.fillRect(tx + 56, ty - 8, 6, 8);
        // Wheels
        ctx.fillStyle = "#09090b";
        ctx.fillRect(tx + 6, ty + 8, 10, 8);
        ctx.fillRect(tx + 24, ty + 8, 10, 8);
        ctx.fillRect(tx + 42, ty + 8, 10, 8);
      }

      fx.endCameraAndDrawFX(ctx, 680, 330);
      session.rafId = requestAnimationFrame(loop);
    };

    session.rafId = requestAnimationFrame(loop);
    return session;
  }

  window.YamiGame.launchMiniGame = launchMiniGame;
})();
