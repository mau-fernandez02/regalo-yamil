(() => {
  const { MAIN_CARD, FINAL_BLESSING, ROOMS, PHOTOS, audio, CastleHub, launchMiniGame } =
    window.YamiGame;

const STORAGE_KEY = "hogwarts_rock_unlocked_v1";

// State
const unlockedIds = new Set(loadProgress());
let activeSession = null;
let finaleShownOnce = false;
let fireworksRaf = null;

function loadProgress() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveProgress() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([...unlockedIds]));
  } catch {
    // ignore storage errors
  }
}

// Elements
const hudCount = document.getElementById("hud-count");
const albumCount = document.getElementById("album-count");
const btnMusicToggle = document.getElementById("btn-music-toggle");
const musicStatus = document.getElementById("music-status");
const btnMusicNext = document.getElementById("btn-music-next");
const musicTrackName = document.getElementById("music-track-name");

const welcomeModal = document.getElementById("welcome-modal");
const gameModal = document.getElementById("game-modal");
const roomClearModal = document.getElementById("room-clear-modal");
const albumModal = document.getElementById("album-modal");
const finaleModal = document.getElementById("finale-modal");
const lightboxModal = document.getElementById("lightbox-modal");
const finaleBanner = document.getElementById("finale-banner");

const roomCardsEl = document.getElementById("room-cards");
const gameStage = document.getElementById("game-stage");
const gameRoomBadge = document.getElementById("game-room-badge");
const gameRoomRewards = document.getElementById("game-room-rewards");
const hudMusicEl = document.querySelector(".hud-music");

function closeModalAnimated(modalEl, callback) {
  if (!modalEl || modalEl.classList.contains("hidden")) {
    if (callback) callback();
    return;
  }
  modalEl.classList.add("is-closing");
  setTimeout(() => {
    modalEl.classList.add("hidden");
    modalEl.classList.remove("is-closing");
    if (callback) callback();
  }, 150);
}

/**
 * Aplica onerror fallback a cualquier <img> de fotos del proyecto.
 * Prueba extensiones alternativas (.jpg, .JPG, .JPEG, .png) y si todas fallan
 * muestra un placeholder pixel-art estilizado sin icono de imagen rota.
 */
function attachImgFallback(imgEl) {
  if (!imgEl || imgEl.dataset.fallbackAttached) return;
  imgEl.dataset.fallbackAttached = "1";

  const FALLBACK_EXTS = [".jpg", ".JPG", ".JPEG", ".jpeg", ".png"];

  imgEl.addEventListener("error", function onImgError() {
    const src = imgEl.src || "";
    // Extraer la extensión actual y la base
    const match = src.match(/^(.*?)(\.[^./?#]+)?(\?.*)?$/);
    if (!match) return showPlaceholder(imgEl);

    const base = match[1] || "";
    const currentExt = (match[2] || "").toLowerCase();

    // Encontrar la siguiente extensión a probar
    const remaining = FALLBACK_EXTS.filter((ext) => ext.toLowerCase() !== currentExt);
    if (!imgEl.dataset.fallbackIndex) imgEl.dataset.fallbackIndex = "0";

    const idx = parseInt(imgEl.dataset.fallbackIndex, 10);
    if (idx >= remaining.length) {
      imgEl.removeEventListener("error", onImgError);
      showPlaceholder(imgEl);
      return;
    }
    imgEl.dataset.fallbackIndex = String(idx + 1);
    imgEl.src = base + remaining[idx];
  });
}

function showPlaceholder(imgEl) {
  imgEl.style.display = "none";
  const wrap = imgEl.parentElement;
  if (!wrap || wrap.querySelector(".img-placeholder")) return;
  const ph = document.createElement("div");
  ph.className = "img-placeholder";
  ph.setAttribute("aria-label", imgEl.alt || "Foto");
  ph.innerHTML = `<span>📸</span><small>${imgEl.alt || "Foto"}</small>`;
  wrap.appendChild(ph);
}

/** Aplica el fallback a todos los <img> de fotos presentes o futuros en el DOM. */
function applyImgFallbacksToScope(root) {
  const scope = root || document;
  scope.querySelectorAll("img[src*='assets/photos']").forEach(attachImgFallback);
  scope.querySelectorAll("img[src*='assets/photos']").forEach((img) => {
    // Si ya falló antes de que se adjuntara el listener (carga muy rápida)
    if (!img.complete || img.naturalWidth === 0) attachImgFallback(img);
  });
}

// Aplicar al cargar la página
document.addEventListener("DOMContentLoaded", () => applyImgFallbacksToScope(document));

// Populate Welcome & Finale text
document.getElementById("welcome-verse-text").textContent = MAIN_CARD.verseText;
document.getElementById("welcome-verse-ref").textContent = MAIN_CARD.verseRef;
document.getElementById("welcome-intro").textContent = MAIN_CARD.intro;

document.getElementById("finale-title").textContent = FINAL_BLESSING.title;
document.getElementById("finale-subtitle").textContent = FINAL_BLESSING.subtitle;
document.getElementById("finale-messages").innerHTML = FINAL_BLESSING.message
  .map((p) => `<p>${p}</p>`)
  .join("");
document.getElementById("finale-verse-text").textContent = FINAL_BLESSING.verseText;
document.getElementById("finale-verse-ref").textContent = FINAL_BLESSING.verseRef;
document.getElementById("finale-from").textContent = FINAL_BLESSING.from;

// Initialize Castle Canvas
const castleCanvas = document.getElementById("castle-canvas");
const castle = new CastleHub(castleCanvas, {
  onEnterRoom: (room) => openRoomGame(room.id),
  onEnterGrandHall: () => handleGrandHallEntry(),
  isUnlocked: (id) => unlockedIds.has(id),
  getUnlockedCount: () => unlockedIds.size
});

// Music Controls
function syncMusicUI() {
  musicStatus.textContent = audio.isPlaying ? "ON" : "OFF";
  musicTrackName.textContent = audio.getTrack().name;
  if (hudMusicEl) {
    hudMusicEl.classList.toggle("is-playing", Boolean(audio.isPlaying));
  }
}

audio.onTrackChange = () => syncMusicUI();

btnMusicToggle.addEventListener("click", () => {
  audio.toggle();
  syncMusicUI();
});

btnMusicNext.addEventListener("click", () => {
  audio.nextTrack();
  if (!audio.isPlaying) audio.start();
  syncMusicUI();
});

// Welcome Screen CTA
document.getElementById("btn-start-adventure").addEventListener("click", () => {
  try {
    audio.start();
    audio.playSfx("unlock");
    syncMusicUI();
  } catch {
    // Do not block entering the castle if audio is unavailable
  }
  closeModalAnimated(welcomeModal, () => castle.start());
});

document.getElementById("btn-main-card").addEventListener("click", () => {
  audio.playSfx("click");
  castle.pause();
  welcomeModal.classList.remove("hidden");
});

// Render Room Quick Cards
function renderRoomCards() {
  roomCardsEl.innerHTML = ROOMS.map((room) => {
    const done = room.rewardIds.filter((id) => unlockedIds.has(id)).length;
    const total = room.rewardIds.length;
    const isComplete = done >= total;
    return `
      <article class="room-card ${isComplete ? "is-complete" : ""}" data-room="${room.id}">
        <div class="room-card-head">
          <span class="room-card-title">${room.icon} ${room.name}</span>
          <span class="${isComplete ? "badge-cyan" : "badge-gold"}">${done}/${total}</span>
        </div>
        <p class="room-card-desc">${room.description}</p>
        <div class="room-card-foot">
          <span>${isComplete ? "✅ Completada" : "🎮 Jugar prueba"}</span>
          <span style="color: ${room.accent}">Entrar →</span>
        </div>
      </article>
    `;
  }).join("");

  roomCardsEl.querySelectorAll(".room-card").forEach((card) => {
    card.addEventListener("click", () => {
      audio.playSfx("click");
      openRoomGame(card.dataset.room);
    });
  });
}

function updateCounts() {
  const count = unlockedIds.size;
  hudCount.textContent = count;
  albumCount.textContent = count;
  if (count >= PHOTOS.length) {
    finaleBanner.classList.remove("hidden");
  } else {
    finaleBanner.classList.add("hidden");
  }
  renderRoomCards();
}

// Photo Unlock Flow
let toastTimer = null;
function unlockPhoto(photoId) {
  if (unlockedIds.has(photoId)) return;
  unlockedIds.add(photoId);
  saveProgress();
  updateCounts();
  audio.playSfx("unlock");

  const photo = PHOTOS.find((p) => p.id === photoId);
  if (photo) {
    const toast = document.getElementById("unlock-toast");
    document.getElementById("toast-img").src = photo.src;
    document.getElementById("toast-title").textContent = photo.title;
    toast.classList.remove("hidden");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.add("hidden"), 3400);
    attachImgFallback(document.getElementById("toast-img"));
  }

  // Update rewards strip if game modal is open
  const currentRoomId = gameModal.dataset.roomId;
  if (currentRoomId) renderRoomRewardsStrip(currentRoomId);
}

function renderRoomRewardsStrip(roomId) {
  const room = ROOMS.find((r) => r.id === roomId);
  if (!room) return;
  gameRoomRewards.innerHTML = room.rewardIds
    .map((id) => {
      const p = PHOTOS.find((ph) => ph.id === id);
      const got = unlockedIds.has(id);
      return `
        <div class="reward-chip ${got ? "unlocked" : ""}">
          ${got ? `<img src="${p.src}" alt="${p.title}" />` : "<span>🔒</span>"}
          <span>${got ? p.title : "Recuerdo Secreto"}</span>
        </div>
      `;
    })
    .join("");
  applyImgFallbacksToScope(gameRoomRewards);
}

function openRoomGame(roomId) {
  const room = ROOMS.find((r) => r.id === roomId);
  if (!room) return;
  castle.pause();
  if (activeSession) {
    activeSession.destroy();
    activeSession = null;
  }

  gameModal.dataset.roomId = roomId;
  gameRoomBadge.textContent = `${room.icon} ${room.name}`;
  renderRoomRewardsStrip(roomId);
  gameModal.classList.remove("hidden");

  activeSession = launchMiniGame(roomId, gameStage, {
    onUnlockPhoto: (id) => unlockPhoto(id),
    isUnlocked: (id) => unlockedIds.has(id),
    onCompleteRoom: (rid) => handleRoomComplete(rid),
    onExit: () => closeRoomGame()
  });
}

function closeRoomGame() {
  if (activeSession) {
    activeSession.destroy();
    activeSession = null;
  }
  closeModalAnimated(gameModal, () => {
    gameStage.innerHTML = "";
    castle.start();
  });
}

document.getElementById("btn-exit-game").addEventListener("click", () => {
  audio.playSfx("click");
  closeRoomGame();
});

function handleRoomComplete(roomId) {
  const room = ROOMS.find((r) => r.id === roomId);
  if (!room) return;

  // Guarantee all photos of this room are unlocked on completion
  room.rewardIds.forEach((id) => unlockPhoto(id));

  if (activeSession) {
    activeSession.destroy();
    activeSession = null;
  }
  gameModal.classList.add("hidden");
  audio.playSfx("victory");

  const clearSubtitle = document.getElementById("clear-subtitle");
  const clearPhotos = document.getElementById("clear-photos");
  clearSubtitle.textContent = `¡Dominaste ${room.name} y ganaste estos recuerdos!`;
  clearPhotos.innerHTML = room.rewardIds
    .map((id) => {
      const p = PHOTOS.find((ph) => ph.id === id);
      return `
        <div class="album-item unlocked" data-photo-id="${p.id}">
          <img src="${p.src}" alt="${p.title}" />
          <div class="album-item-title">${p.title}</div>
        </div>
      `;
    })
    .join("");

  clearPhotos.querySelectorAll(".album-item").forEach((el) => {
    el.addEventListener("click", () => openLightbox(Number(el.dataset.photoId)));
  });
  applyImgFallbacksToScope(clearPhotos);

  const continueBtn = document.getElementById("btn-clear-continue");
  if (unlockedIds.size >= PHOTOS.length && !finaleShownOnce) {
    continueBtn.textContent = "🏆 ¡IR AL GRAN SALÓN FINAL!";
  } else {
    continueBtn.textContent = "🏰 Seguir en el Castillo";
  }

  roomClearModal.classList.remove("hidden");
}

document.getElementById("btn-clear-continue").addEventListener("click", () => {
  audio.playSfx("click");
  closeModalAnimated(roomClearModal, () => {
    if (unlockedIds.size >= PHOTOS.length && !finaleShownOnce) {
      openFinale();
    } else {
      castle.start();
    }
  });
});

// Grand Hall & Finale
function handleGrandHallEntry() {
  audio.playSfx("click");
  if (unlockedIds.size >= PHOTOS.length) {
    openFinale();
  } else {
    openAlbum();
  }
}

document.getElementById("btn-open-finale").addEventListener("click", () => {
  audio.playSfx("click");
  openFinale();
});

function openFinale() {
  finaleShownOnce = true;
  castle.pause();
  audio.playSfx("victory");

  const gallery = document.getElementById("finale-gallery");
  const allItems = [
    {
      src: MAIN_CARD.photo,
      title: "Foto Principal — Todos Juntos",
      caption: MAIN_CARD.from
    },
    ...PHOTOS.map((p) => ({ src: p.src, title: p.title, caption: p.caption }))
  ];

  gallery.innerHTML = allItems
    .map(
      (item, idx) => `
      <div class="album-item unlocked" data-fin-idx="${idx}">
        <img src="${item.src}" alt="${item.title}" />
        <div class="album-item-title">${item.title}</div>
      </div>
    `
    )
    .join("");

  gallery.querySelectorAll(".album-item").forEach((el) => {
    el.addEventListener("click", () => {
      const item = allItems[Number(el.dataset.finIdx)];
      showLightboxDirect(item.src, item.title, item.caption);
    });
  });
  applyImgFallbacksToScope(gallery);

  finaleModal.classList.remove("hidden");
  startFireworks();
}

document.getElementById("btn-close-finale").addEventListener("click", () => {
  audio.playSfx("click");
  stopFireworks();
  closeModalAnimated(finaleModal, () => castle.start());
});

// Album Modal
function openAlbum() {
  castle.pause();
  const grid = document.getElementById("album-grid");
  grid.innerHTML = PHOTOS.map((p) => {
    const got = unlockedIds.has(p.id);
    if (got) {
      return `
        <div class="album-item unlocked" data-photo-id="${p.id}">
          <img src="${p.src}" alt="${p.title}" />
          <div class="album-item-title">${p.title}</div>
        </div>
      `;
    }
    return `
      <div class="album-item">
        <div class="album-locked-box">
          <span>🔒</span>
          <small style="font-size:10px;margin-top:6px;">${p.tag}</small>
        </div>
        <div class="album-item-title" style="color:#64748b">Por desbloquear</div>
      </div>
    `;
  }).join("");

  grid.querySelectorAll(".album-item.unlocked").forEach((el) => {
    el.addEventListener("click", () => openLightbox(Number(el.dataset.photoId)));
  });
  applyImgFallbacksToScope(grid);

  albumModal.classList.remove("hidden");
}

document.getElementById("btn-album").addEventListener("click", () => {
  audio.playSfx("click");
  openAlbum();
});

document.getElementById("btn-close-album").addEventListener("click", () => {
  audio.playSfx("click");
  closeModalAnimated(albumModal, () => castle.start());
});

function resetAdventureWithConfirm() {
  const confirmed = window.confirm(
    "¿Reiniciar tu aventura? Se borrarán los recuerdos desbloqueados y volverás al inicio."
  );
  if (!confirmed) return;

  audio.playSfx("click");
  if (activeSession) {
    activeSession.destroy();
    activeSession = null;
  }
  stopFireworks();

  unlockedIds.clear();
  finaleShownOnce = false;
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    saveProgress();
  }

  [gameModal, roomClearModal, albumModal, finaleModal, lightboxModal].forEach((m) => {
    if (m) {
      m.classList.add("hidden");
      m.classList.remove("is-closing");
    }
  });
  gameStage.innerHTML = "";

  castle.player.x = 390;
  castle.player.y = 255;
  castle.player.targetX = null;
  castle.player.targetY = null;
  castle.player.pendingRoom = null;

  updateCounts();
  castle.start();
}

document.getElementById("btn-hud-reset").addEventListener("click", resetAdventureWithConfirm);
document.getElementById("btn-reset-progress").addEventListener("click", resetAdventureWithConfirm);

// Lightbox
function openLightbox(photoId) {
  const p = PHOTOS.find((ph) => ph.id === photoId);
  if (!p) return;
  showLightboxDirect(p.src, p.title, p.caption);
}

function showLightboxDirect(src, title, caption) {
  audio.playSfx("click");
  document.getElementById("lb-img").src = src;
  document.getElementById("lb-title").textContent = title;
  document.getElementById("lb-caption").textContent = caption;
  lightboxModal.classList.remove("hidden");
}

document.getElementById("btn-close-lb").addEventListener("click", () => {
  audio.playSfx("click");
  closeModalAnimated(lightboxModal);
});

// Mobile D-Pad Bindings
document.querySelectorAll(".dpad-btn").forEach((btn) => {
  const key = btn.dataset.key;
  btn.addEventListener("pointerdown", () => castle.setVirtualKey(key, true));
  btn.addEventListener("pointerup", () => castle.setVirtualKey(key, false));
  btn.addEventListener("pointerleave", () => castle.setVirtualKey(key, false));
});

document.getElementById("btn-dpad-enter").addEventListener("click", () => {
  castle._interactNearby();
});

// Pixel Fireworks for Finale
function startFireworks() {
  const fwCanvas = document.getElementById("fireworks-canvas");
  const ctx = fwCanvas.getContext("2d");
  const resize = () => {
    fwCanvas.width = window.innerWidth;
    fwCanvas.height = window.innerHeight;
  };
  resize();

  const sparks = [];
  let tick = 0;
  const palette = ["#fbbf24", "#38bdf8", "#f43f5e", "#a855f7", "#4ade80"];

  const burst = () => {
    const cx = 80 + Math.random() * (fwCanvas.width - 160);
    const cy = 60 + Math.random() * (fwCanvas.height * 0.55);
    const col = palette[Math.floor(Math.random() * palette.length)];
    for (let i = 0; i < 24; i++) {
      const ang = (Math.PI * 2 * i) / 24;
      const spd = 1.5 + Math.random() * 3.2;
      sparks.push({
        x: cx,
        y: cy,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: 1,
        color: col
      });
    }
  };

  const loop = () => {
    tick++;
    ctx.clearRect(0, 0, fwCanvas.width, fwCanvas.height);
    if (tick % 28 === 1) burst();
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      s.x += s.vx;
      s.y += s.vy;
      s.vy += 0.04;
      s.life -= 0.018;
      if (s.life <= 0) {
        sparks.splice(i, 1);
        continue;
      }
      ctx.globalAlpha = s.life;
      ctx.fillStyle = s.color;
      ctx.fillRect(Math.round(s.x), Math.round(s.y), 5, 5);
    }
    ctx.globalAlpha = 1;
    fireworksRaf = requestAnimationFrame(loop);
  };
  fireworksRaf = requestAnimationFrame(loop);
}

function stopFireworks() {
  if (fireworksRaf) {
    cancelAnimationFrame(fireworksRaf);
    fireworksRaf = null;
  }
}

// Init
updateCounts();
syncMusicUI();
})();
