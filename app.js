// ==========================================
// [v2026-FINAL] 1. 三伺服器自動切換 MQTT 跨裝置即時連線引擎
// ==========================================
let mqttClient = null;
let isConnected = false;
const myClientId = "yzu_" + Math.random().toString(36).substring(2, 10);
const localChannel = new BroadcastChannel("escape_1988_v2026_final");

const modeBadge = document.getElementById("sync-mode-badge");
const chatHeader = document.querySelector(".chat-header");

const BROKERS = [
  "wss://broker.emqx.io:8084/mqtt",
  "wss://broker.hivemq.com:8884/mqtt",
  "wss://test.mosquitto.org:8081/mqtt"
];
let brokerIndex = 0;

function logNetDebug(msg, color = "#86efac") {
  if (modeBadge) {
    modeBadge.textContent = msg;
    modeBadge.style.color = color;
  }
  if (chatHeader) {
    chatHeader.textContent = `📻 ${msg}`;
  }
}

function initMqttBroker() {
  if (typeof mqtt === "undefined") {
    logNetDebug("🔴 錯誤：index.html 未載入 mqtt.min.js！", "#fca5a5");
    return;
  }

  const url = BROKERS[brokerIndex];
  logNetDebug(`🟡 嘗試連線至伺服器 (${brokerIndex + 1}/3)...`, "#fde047");

  mqttClient = mqtt.connect(url, {
    clientId: myClientId,
    clean: true,
    connectTimeout: 5000,
    reconnectPeriod: 0
  });

  mqttClient.on("connect", () => {
    isConnected = true;
    logNetDebug(`🟢 已連線 (${brokerIndex + 1}/3)！跨裝置即時互通就緒`, "#86efac");
    if (currentRoomId) {
      subscribeRoomTopic(currentRoomId);
    }
  });

  mqttClient.on("error", () => {
    if (mqttClient) mqttClient.end(true);
    tryNextBroker();
  });

  mqttClient.on("close", () => {
    if (!isConnected) {
      tryNextBroker();
    }
  });

  mqttClient.on("message", (topic, messageBuffer) => {
    try {
      const data = JSON.parse(messageBuffer.toString());
      if (data.senderId === myClientId) return;
      handleIncomingPacket(data);
    } catch (e) {
      console.error("封包解析失敗", e);
    }
  });
}

function tryNextBroker() {
  isConnected = false;
  brokerIndex = (brokerIndex + 1) % BROKERS.length;
  setTimeout(initMqttBroker, 1500);
}

function subscribeRoomTopic(roomId) {
  if (!mqttClient || !isConnected) return;
  const topic = `yzu/escape1988/v2026final/room/${roomId}`;
  mqttClient.subscribe(topic, (err) => {
    if (!err) {
      sendPacket("PLAYER_JOINED", { name: myName, era: myEra });
      sendPacket("REQUEST_SYNC", {});
    }
  });
}

initMqttBroker();

localChannel.onmessage = (e) => {
  if (e.data.roomId === currentRoomId && e.data.senderId !== myClientId) {
    handleIncomingPacket(e.data);
  }
};

function sendPacket(type, payload) {
  const packet = {
    roomId: currentRoomId,
    senderId: myClientId,
    type,
    payload
  };
  const raw = JSON.stringify(packet);
  if (mqttClient && isConnected) {
    const topic = `yzu/escape1988/v2026final/room/${currentRoomId}`;
    mqttClient.publish(topic, raw);
  }
  localChannel.postMessage(packet);
}

// ==========================================
// 2. 遊戲初始狀態與隨機謎題生成器
// ==========================================
function generateRandomPuzzleState() {
  const code = `${Math.floor(Math.random() * 9) + 1} - ${Math.floor(Math.random() * 9) + 1} - ${Math.floor(Math.random() * 9) + 1}`;
  const notesPool = ["Do", "Re", "Mi", "Fa", "Sol", "La", "Si"];
  const pianoTarget = [...notesPool].sort(() => Math.random() - 0.5).slice(0, 4);

  const targetHour = Math.floor(Math.random() * 12) + 1;
  const minsPool = [0, 15, 30, 45];
  const targetMinute = minsPool[Math.floor(Math.random() * minsPool.length)];

  const startHour = targetHour === 12 ? 3 : targetHour + 1;
  const startMinute = (targetMinute + 30) % 60;

  return {
    player1988: "",
    player2026: "",
    lockerCode: code,
    lockerUnlocked: false,
    pianoTarget: pianoTarget,
    targetHour: targetHour,
    targetMinute: targetMinute,
    doorUnlocked: false,
    knockCount2026: 0,
    boardCleaned: false,
    lockerItem: "生鏽鋼琴鑰匙",
    inventory: [],
    pianoUnlocked: false,
    pianoSolved: false,
    pianoInput: [],
    clockHour: startHour,
    clockMinute: startMinute,
    escaped: false,
    ghostState: "safe",
    caughtPlayer: "",
    messages: [
      { sender: "系統", text: "歡迎來到舊音樂教室！輸入相同房號即可與另一時空合作逃脫。", sys: true }
    ]
  };
}

let currentState = generateRandomPuzzleState();
let myName = "";
let myEra = "1988";
let currentRoomId = "";
let randomGhostInterval = null;
let victoryShown = false;
let storyTypeTimer = null;

// ==========================================
// 3. 恐怖遊戲音效引擎（自動解鎖 AudioContext）
// ==========================================
let audioCtx = null;
let heartbeatTimer = null;
let staticTimer = null;
let ambientStarted = false;
let isHoldingBreath = false;
let oxygen = 100;

function initAudio() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
  if (audioCtx.state === "suspended") {
    audioCtx.resume();
  }
  if (!ambientStarted) {
    startAmbientHorror();
    ambientStarted = true;
  }
}

["click", "touchstart", "keydown"].forEach((evt) => {
  window.addEventListener(evt, () => {
    if (audioCtx && audioCtx.state === "suspended") {
      audioCtx.resume();
    }
  }, { passive: true });
});

function startAmbientHorror() {
  const now = audioCtx.currentTime;
  [110, 155.56].forEach((freq) => {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = "sawtooth";
    osc.frequency.value = freq;
    const filter = audioCtx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 175;
    gain.gain.value = 0.04;
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now);
  });
}

function playBreathSound(isInhale = true) {
  initAudio();
  const duration = isInhale ? 0.45 : 0.6;
  const bufferSize = audioCtx.sampleRate * duration;
  const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;

  const noise = audioCtx.createBufferSource();
  noise.buffer = buffer;

  const filter = audioCtx.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.setValueAtTime(isInhale ? 400 : 750, audioCtx.currentTime);
  filter.frequency.linearRampToValueAtTime(isInhale ? 850 : 300, audioCtx.currentTime + duration);
  filter.Q.value = 1.8;

  const gain = audioCtx.createGain();
  gain.gain.setValueAtTime(0.01, audioCtx.currentTime);
  gain.gain.linearRampToValueAtTime(0.32, audioCtx.currentTime + duration * 0.35);
  gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);

  noise.connect(filter);
  filter.connect(gain);
  gain.connect(audioCtx.destination);
  noise.start();
}

function playHeartbeat(volume = 0.9, muffled = false) {
  initAudio();
  const now = audioCtx.currentTime;
  [0, 0.2].forEach((offset, idx) => {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = muffled ? "sine" : "triangle";
    const startFreq = muffled ? (idx === 0 ? 95 : 78) : (idx === 0 ? 135 : 105);
    osc.frequency.setValueAtTime(startFreq, now + offset);
    osc.frequency.exponentialRampToValueAtTime(42, now + offset + 0.16);
    gain.gain.setValueAtTime(0.01, now + offset);
    gain.gain.exponentialRampToValueAtTime(volume, now + offset + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.18);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now + offset);
    osc.stop(now + offset + 0.19);
  });
}

function playRadioStatic(duration = 0.25, volume = 0.15) {
  initAudio();
  const bufferSize = audioCtx.sampleRate * duration;
  const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
  const noise = audioCtx.createBufferSource();
  noise.buffer = buffer;
  const filter = audioCtx.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.value = 1200;
  const gain = audioCtx.createGain();
  gain.gain.setValueAtTime(volume, audioCtx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
  noise.connect(filter);
  filter.connect(gain);
  gain.connect(audioCtx.destination);
  noise.start();
}

function playJumpscareSound() {
  initAudio();
  const now = audioCtx.currentTime;
  [620, 655, 890, 1240].forEach((freq) => {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.linearRampToValueAtTime(freq * 0.65, now + 0.9);
    gain.gain.setValueAtTime(0.25, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.95);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + 1.0);
  });
  playRadioStatic(0.8, 0.45);
}

function playKnockSound() {
  initAudio();
  const now = audioCtx.currentTime;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = "sine";
  osc.frequency.setValueAtTime(160, now);
  osc.frequency.exponentialRampToValueAtTime(55, now + 0.12);
  gain.gain.setValueAtTime(0.75, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start(now);
  osc.stop(now + 0.15);
}

function playSolveChime() {
  initAudio();
  [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
    setTimeout(() => playTone(freq, 0.6), i * 110);
  });
}

function playTone(freq, duration) {
  initAudio();
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = "triangle";
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0.45, audioCtx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start();
  osc.stop(audioCtx.currentTime + duration);
}

// ==========================================
// 4. 房間加入與雙向封包同步引擎
// ==========================================
function joinGame(era) {
  const nameInput = document.getElementById("player-name").value.trim();
  myName = nameInput || (era === "1988" ? "過去線學生" : "廢墟探險者");
  myEra = era;
  currentRoomId = (document.getElementById("room-id").value.trim() || "YZU1988").toUpperCase();

  initAudio();

  if (myEra === "1988") currentState.player1988 = myName;
  else currentState.player2026 = myName;

  document.getElementById("lobby-screen").classList.remove("active");
  document.getElementById("game-screen").classList.add("active");

  const scene = document.getElementById("scene-container");
  const badge = document.getElementById("era-badge");

  if (myEra === "1988") {
    scene.classList.add("scene-1988");
    document.getElementById("film-hud-1988").classList.remove("hidden");
    badge.textContent = "🕰️ 1988 過去線（底片視角）";
    badge.classList.add("era-1988");
  } else {
    scene.classList.add("scene-2026");
    document.getElementById("camera-hud-2026").classList.remove("hidden");
    badge.textContent = "🔦 2026 廢墟線（探測鏡頭）";
    badge.classList.add("era-2026");
  }

  document.getElementById("room-display").textContent = `房號：${currentRoomId}`;
  document.getElementById("player-display").textContent = `玩家：${myName}`;

  applyState(currentState);
  subscribeRoomTopic(currentRoomId);
  startRandomGhostScheduler();
}

function handleIncomingPacket(packet) {
  if (packet.type === "PLAYER_JOINED") {
    if (packet.payload.era === "1988") currentState.player1988 = packet.payload.name;
    if (packet.payload.era === "2026") currentState.player2026 = packet.payload.name;

    const joinText = `🔗 ${packet.payload.name}（${packet.payload.era} 時空）加入了房間！`;
    currentState.messages = [...(currentState.messages || []), { sender: "系統", text: joinText, sys: true }].slice(-45);
    renderChat();
    sendPacket("FULL_SYNC", currentState);
  } else if (packet.type === "CHAT_MSG") {
    currentState.messages = [...(currentState.messages || []), packet.payload].slice(-45);
    renderChat();
    playTone(880, 0.08);
  } else if (packet.type === "REQUEST_SYNC") {
    sendPacket("FULL_SYNC", currentState);
  } else if (packet.type === "FULL_SYNC") {
    const keep1988 = myEra === "1988" ? myName : (packet.payload.player1988 || currentState.player1988);
    const keep2026 = myEra === "2026" ? myName : (packet.payload.player2026 || currentState.player2026);
    currentState = { ...currentState, ...packet.payload, player1988: keep1988, player2026: keep2026 };
    applyState(currentState);
  } else if (packet.type === "STATE_PATCH") {
    currentState = { ...currentState, ...packet.payload };
    applyState(currentState);
  } else if (packet.type === "GAME_ESCAPED") {
    const keep1988 = myEra === "1988" ? myName : (packet.payload.player1988 || currentState.player1988);
    const keep2026 = myEra === "2026" ? myName : (packet.payload.player2026 || currentState.player2026);
    currentState = {
      ...currentState,
      ...packet.payload,
      player1988: keep1988,
      player2026: keep2026,
      escaped: true
    };
    applyState(currentState);
  } else if (packet.type === "PIANO_NOTE") {
    playTone(packet.payload.freq, 0.45);
  } else if (packet.type === "KNOCK_SOUND") {
    playKnockSound();
  }
}

function syncState(patch) {
  currentState = { ...currentState, ...patch };
  applyState(currentState);
  sendPacket("STATE_PATCH", patch);
}

function pushChat(sender, text, sys = false) {
  const msgObj = { sender, text, sys };
  currentState.messages = [...(currentState.messages || []), msgObj].slice(-45);
  renderChat();
  sendPacket("CHAT_MSG", msgObj);
}

function resetRoom() {
  const fresh = generateRandomPuzzleState();
  fresh.player1988 = currentState.player1988;
  fresh.player2026 = currentState.player2026;
  fresh.messages = [{ sender: "系統", text: `${myName} 重新隨機生成了一局全新謎題！`, sys: true }];
  victoryShown = false;
  clearInterval(storyTypeTimer);
  currentState = fresh;
  applyState(currentState);
  sendPacket("FULL_SYNC", currentState);
  setTimeout(() => sendPacket("FULL_SYNC", currentState), 350);
}

// ==========================================
// 5. 雙時空結局故事劇場與通關結算
// ==========================================
function ensureVictoryOverlayExists() {
  let overlay = document.getElementById("victory-overlay");
  if (!overlay) {
    overlay = document.createElement("div");
    overlay.id = "victory-overlay";
    overlay.style.cssText = "position:fixed;inset:0;z-index:99999;background:radial-gradient(circle at 50% 15%, rgba(251,191,36,0.45), rgba(15,23,42,0.97) 68%);display:flex;align-items:center;justify-content:center;padding:18px;overflow-y:auto;";
    overlay.innerHTML = `
      <div class="victory-card" style="max-width:680px;width:100%;background:linear-gradient(160deg,#241d18,#0f172a);border:2px solid #fbbf24;border-radius:20px;padding:28px;text-align:center;color:#fef3c7;">
        <div class="victory-header" style="display:flex;justify-content:space-between;margin-bottom:12px;">
          <span class="victory-badge">🌅 TRUE ENDING · 1988.11.01 06:00 AM</span>
          <div class="archive-stamp">檔案解密完成</div>
        </div>
        <h1 style="color:#fff;margin-bottom:4px;">《未寄出的畢業演奏曲》</h1>
        <p class="victory-subtitle" style="color:#fcd34d;margin-bottom:16px;">—— 舊藝能大樓 3F 時空輪迴終章 ——</p>
        <div class="twin-photos" style="display:flex;gap:12px;margin-bottom:16px;">
          <div class="photo-frame frame-1988" style="flex:1;padding:12px;border:1px solid #fbbf24;border-radius:10px;text-align:left;">
            <div class="photo-tag">FILM · 1988 記憶底片</div>
            <div class="photo-scene">🎹 暖陽灑落的完好琴房</div>
            <div class="photo-player" id="vic-p1988">1988 演奏者</div>
          </div>
          <div class="photo-frame frame-2026" style="flex:1;padding:12px;border:1px solid #38bdf8;border-radius:10px;text-align:left;">
            <div class="photo-tag">REC · 2026 廢墟鏡頭</div>
            <div class="photo-scene">🚪 晨光穿透的敞開木門</div>
            <div class="photo-player" id="vic-p2026">2026 探索者</div>
          </div>
        </div>
        <div class="story-scroll-box" style="background:rgba(0,0,0,0.5);border-left:3px solid #fbbf24;padding:14px;margin-bottom:16px;text-align:left;">
          <p id="victory-story-text" class="victory-story" style="line-height:1.75;color:#f3f4f6;white-space:pre-line;"></p>
        </div>
        <div class="victory-summary" style="margin-bottom:18px;">
          <div class="summary-grid" style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
            <div class="summary-item"><span class="label">🔐 社團置物櫃密碼</span><strong id="vic-code">--</strong></div>
            <div class="summary-item"><span class="label">🎶 鎮魂鋼琴旋律</span><strong id="vic-piano">--</strong></div>
            <div class="summary-item"><span class="label">🕰️ 時空重合時刻</span><strong id="vic-clock">--</strong></div>
            <div class="summary-item"><span class="label">📂 結案狀態</span><strong style="color:#86efac;">執念消散・全員生還</strong></div>
          </div>
        </div>
        <button class="btn-victory-restart" style="width:100%;padding:13px;background:#f59e0b;color:#111;font-weight:bold;border:none;border-radius:10px;cursor:pointer;" onclick="resetRoom()">🔄 重啟時空裂縫（開啟下一局隨機謎題）</button>
      </div>
    `;
    document.body.appendChild(overlay);
  }
  return overlay;
}

function showVictoryScreen() {
  closeModal();
  const victoryOverlay = ensureVictoryOverlayExists();

  const p1988 = currentState.player1988 || (myEra === "1988" ? myName : "1988 過去線學生");
  const p2026 = currentState.player2026 || (myEra === "2026" ? myName : "2026 廢墟探索者");
  const th = String(currentState.targetHour).padStart(2, "0");
  const tm = String(currentState.targetMinute).padStart(2, "0");
  const melody = (currentState.pianoTarget || []).join(" → ");

  const elP1988 = document.getElementById("vic-p1988");
  const elP2026 = document.getElementById("vic-p2026");
  const elCode = document.getElementById("vic-code");
  const elPiano = document.getElementById("vic-piano");
  const elClock = document.getElementById("vic-clock");

  if (elP1988) elP1988.textContent = p1988;
  if (elP2026) elP2026.textContent = p2026;
  if (elCode) elCode.textContent = currentState.lockerCode;
  if (elPiano) elPiano.textContent = melody;
  if (elClock) elClock.textContent = `${th} : ${tm}`;

  victoryOverlay.classList.remove("hidden");
  victoryOverlay.style.display = "flex";

  if (!victoryShown) {
    victoryShown = true;
    playSolveChime();

    const fullStory =
      `1988 年 10 月 31 日深夜，舊音樂社社長「${p1988}」為了錄製畢業紀念曲，獨自受困在門栓卡死的教室裡，時間自此凍結在午夜前兩分鐘；而走廊外徘徊的腳步聲，正是他尋找未完成旋律的執念。\n` +
      `三十八年後的 2026 年，探險者「${p2026}」透過探測鏡頭與無線電跨越時空，替他拂去布幕塵埃、找回生鏽鑰匙，並指引「${p1988}」彈奏出最後四個音符【${melody}】。\n` +
      `當機械校鐘的時針與分針在【${th} : ${tm}】完美重合，門外的腳步聲化作一陣溫柔的晨風——兩扇大門同時向著 1988 年 11 月 1 日的黎明敞開。`;

    const storyEl = document.getElementById("victory-story-text");
    if (storyEl) {
      storyEl.textContent = "";
      let idx = 0;
      clearInterval(storyTypeTimer);
      storyTypeTimer = setInterval(() => {
        storyEl.textContent += fullStory[idx];
        idx++;
        if (idx >= fullStory.length) {
          clearInterval(storyTypeTimer);
        }
      }, 26);
    }
  }
}

function hideVictoryScreen() {
  const victoryOverlay = document.getElementById("victory-overlay");
  if (!victoryOverlay) return;
  victoryOverlay.classList.add("hidden");
  victoryOverlay.style.display = "none";
}

function broadcastVictory(h, m) {
  currentState.clockHour = h;
  currentState.clockMinute = m;
  currentState.escaped = true;
  applyState(currentState);
  pushChat("系統", "🌅 校鐘歸零！教室木門在晨光中敞開，成功逃出舊校舍！", true);

  const victoryPayload = {
    clockHour: h,
    clockMinute: m,
    escaped: true,
    player1988: currentState.player1988,
    player2026: currentState.player2026,
    lockerCode: currentState.lockerCode,
    pianoTarget: currentState.pianoTarget,
    targetHour: currentState.targetHour,
    targetMinute: currentState.targetMinute
  };
  sendPacket("FULL_SYNC", currentState);
  sendPacket("GAME_ESCAPED", victoryPayload);
  setTimeout(() => sendPacket("GAME_ESCAPED", victoryPayload), 300);
  setTimeout(() => sendPacket("GAME_ESCAPED", victoryPayload), 800);
}

function forceVictoryDemo() {
  broadcastVictory(currentState.targetHour, currentState.targetMinute);
}

function applyState(state) {
  currentState = { ...currentState, ...state };

  document.getElementById("dynamic-locker-code").textContent = currentState.lockerCode;

  document.getElementById("door-status-text").textContent = currentState.doorUnlocked
    ? "門栓已解開（需校鐘歸零才可推開）"
    : `已上鎖（2026側已敲擊 ${currentState.knockCount2026}/3 次）`;

  const clueBox = document.getElementById("board-clue-box");
  const boardSub = document.getElementById("board-status-text");
  if (currentState.boardCleaned) {
    clueBox.classList.remove("blurred");
    boardSub.textContent = "布幕已擦拭乾淨";
  } else {
    clueBox.classList.add("blurred");
    boardSub.textContent = "布幕佈滿厚重灰塵（需 2026 側擦拭）";
  }

  document.getElementById("locker-status-text").textContent = !currentState.lockerUnlocked
    ? "密碼鎖定中（需輸入3碼密碼）"
    : currentState.lockerItem
    ? `已解鎖｜內有：【${currentState.lockerItem}】`
    : "已解鎖｜櫃內目前是空的";

  document.getElementById("piano-status-text").textContent = currentState.pianoSolved
    ? "已彈出正確旋律！校鐘已啟動"
    : currentState.pianoUnlocked
    ? "琴蓋已開啟（可彈奏）"
    : "琴蓋上鎖中";

  const hh = String(currentState.clockHour).padStart(2, "0");
  const mm = String(currentState.clockMinute).padStart(2, "0");
  document.getElementById("clock-display-text").textContent = `目前：${hh} : ${mm}`;

  const invList = document.getElementById("inventory-list");
  const items = currentState.inventory || [];
  if (items.length === 0) {
    invList.innerHTML = `<span class="empty-inv">尚未取得道具</span>`;
  } else {
    invList.innerHTML = items
      .map((item) => `<div class="inv-chip" onclick="inspectItem('${item}')">🎒 ${item}</div>`)
      .join("");
  }

  updateQuestGuide();
  renderChat();
  updateGhostVisuals(currentState.ghostState);

  const rescueBanner = document.getElementById("rescue-banner");
  const jumpscare = document.getElementById("jumpscare-overlay");
  if (currentState.caughtPlayer && !currentState.escaped) {
    if (currentState.caughtPlayer === myName) {
      jumpscare.classList.remove("hidden");
      rescueBanner.classList.add("hidden");
    } else {
      jumpscare.classList.add("hidden");
      rescueBanner.classList.remove("hidden");
      document.getElementById("caught-player-name").textContent = currentState.caughtPlayer;
    }
  } else {
    jumpscare.classList.add("hidden");
    rescueBanner.classList.add("hidden");
  }

  const modalTitle = document.getElementById("modal-title");
  const modalBackdrop = document.getElementById("modal-backdrop");
  if (!modalBackdrop.classList.contains("hidden")) {
    if (modalTitle.textContent.includes("教室木門")) {
      interactDoor();
    } else if (modalTitle.textContent.includes("鋼琴")) {
      if (currentState.pianoSolved) closeModal();
      else openPianoModal();
    } else if (modalTitle.textContent.includes("置物櫃")) {
      interactLocker();
    } else if (modalTitle.textContent.includes("機械校鐘")) {
      if (!currentState.escaped) openClockModal();
    }
  }

  if (currentState.escaped) {
    showVictoryScreen();
  } else {
    hideVictoryScreen();
  }
}

function updateQuestGuide() {
  const qEl = document.getElementById("quest-text");
  if (currentState.escaped) {
    qEl.textContent = "🎉 恭喜通關！已成功逃出舊校舍！";
  } else if (!currentState.doorUnlocked) {
    qEl.textContent =
      currentState.knockCount2026 < 3
        ? `步驟 1/5：請【2026 現代線】點擊「教室木門」敲門 3 下發出暗號（目前 ${currentState.knockCount2026}/3）。`
        : `步驟 1/5：暗號已發出！請【1988 過去線】點擊「教室木門」回敲解開門栓！`;
  } else if (!currentState.boardCleaned) {
    qEl.textContent = `步驟 2/5：請【2026 現代線】點擊「黑板與投影布幕」用抹布擦掉灰塵！`;
  } else if (!currentState.lockerUnlocked) {
    qEl.textContent = `步驟 3/5：【1988 過去線】已看清黑板密碼，請在聊天室告訴隊友，並打開「13 號置物櫃」拿取鑰匙！`;
  } else if (!currentState.pianoUnlocked) {
    qEl.textContent = `步驟 4/5：已取得鑰匙！請任一方點擊「直立式鋼琴」打開琴蓋。`;
  } else if (!currentState.pianoSolved) {
    qEl.textContent = `步驟 4/5：【2026 現代線】可看到琴鍵鬼火順序，請告訴【1988 過去線】彈出正確旋律！`;
  } else {
    const th = String(currentState.targetHour).padStart(2, "0");
    const tm = String(currentState.targetMinute).padStart(2, "0");
    qEl.textContent = `步驟 5/5（最終關）：雙方點擊「機械校鐘」，1988 調時針、2026 調分針，共同校準至【${th} : ${tm}】！`;
  }
}

function renderChat() {
  const chatBox = document.getElementById("chat-messages");
  const msgs = currentState.messages || [];
  chatBox.innerHTML = msgs
    .map((m) =>
      m.sys
        ? `<div class="msg-item sys">${m.text}</div>`
        : `<div class="msg-item"><strong>${m.sender}：</strong>${m.text}</div>`
    )
    .join("");
  chatBox.scrollTop = chatBox.scrollHeight;
}

// ==========================================
// 6. 五大跨時空機關互動邏輯
// ==========================================
function interactDoor() {
  if (currentState.escaped) return;
  if (currentState.doorUnlocked) {
    const th = String(currentState.targetHour).padStart(2, "0");
    const tm = String(currentState.targetMinute).padStart(2, "0");
    showModal("🚪 教室木門", `<p>第一道暗號鎖已解開，大門上刻著一組發光時刻：<b>【${th} : ${tm}】</b>，必須將牆上的<b>機械校鐘</b>校準至此時間才能推開大門！</p>`);
    return;
  }
  if (myEra === "2026") {
    showModal(
      "🚪 斑駁的教室木門（2026 視角）",
      `<p>門板上刻著一行字：<b>「敲門三下，喚醒過去的回音」</b>。</p>
       <p>目前敲擊次數：${currentState.knockCount2026} / 3</p>`,
      `<button class="primary" onclick="knockDoor2026()">✊ 敲擊門板</button><button onclick="closeModal()">關閉</button>`
    );
  } else {
    const ready = currentState.knockCount2026 >= 3;
    showModal(
      "🚪 完好的教室木門（1988 視角）",
      ready
        ? "<p>門外傳來三聲沉重的敲門回音！門栓似乎鬆動了，現在可以從內部回敲解鎖。</p>"
        : `<p>門從外面被鎖住了，需要 2026 廢墟時空的隊友先敲門三下發出暗號（目前 ${currentState.knockCount2026}/3）。</p>`,
      ready
        ? `<button class="primary" onclick="unlockDoor1988()">🔓 回敲並解開門栓</button><button onclick="closeModal()">關閉</button>`
        : `<button onclick="closeModal()">關閉</button>`
    );
  }
}

function knockDoor2026() {
  playKnockSound();
  sendPacket("KNOCK_SOUND", { nonce: Math.random() });
  const next = Math.min(3, currentState.knockCount2026 + 1);
  currentState.knockCount2026 = next;
  applyState(currentState);
  pushChat("系統", `${myName} 在 2026 敲擊了門板 (${next}/3)`, true);
  sendPacket("FULL_SYNC", currentState);
  setTimeout(() => sendPacket("FULL_SYNC", currentState), 250);
  interactDoor();
}

function unlockDoor1988() {
  playSolveChime();
  currentState.doorUnlocked = true;
  applyState(currentState);
  pushChat("系統", "1988 與 2026 完成了跨時空敲門暗號！第一道鎖已解開。", true);
  sendPacket("FULL_SYNC", currentState);
  closeModal();
}

function interactBoard() {
  if (myEra === "2026") {
    if (!currentState.boardCleaned) {
      showModal(
        "📽️ 佈滿灰塵的投影布幕（2026 視角）",
        "<p>布幕上積了幾十年的灰塵，什麼也看不見，但旁邊放著一塊還能用的抹布。</p>",
        `<button class="primary" onclick="cleanBoard()">🧹 擦拭乾淨布幕</button><button onclick="closeModal()">關閉</button>`
      );
    } else {
      showModal("📽️ 投影布幕（2026 視角）", "<p>布幕已經擦乾淨了！快問問 1988 時空的隊友，投影機照出了什麼密碼？</p>");
    }
  } else {
    if (!currentState.boardCleaned) {
      showModal(
        "📽️ 舊式幻燈片投影機（1988 視角）",
        "<p>投影機正亮著，但對面的布幕被未來時空的厚重灰塵遮住了，畫面模糊不清。請 2026 隊友幫忙擦拭！</p>"
      );
    } else {
      showModal(
        "📽️ 舊式幻燈片投影機（1988 視角）",
        `<p>畫面清晰了！布幕上投影出本局的社團密碼：<br><b style="font-size:1.3rem; color:#fde047;">「13 號置物櫃密碼：${currentState.lockerCode}」</b></p>
         <p>快把這組密碼告訴 2026 隊友，或直接輸入密碼打開 13 號置物櫃！</p>`
      );
    }
  }
}

function cleanBoard() {
  playSolveChime();
  currentState.boardCleaned = true;
  applyState(currentState);
  pushChat("系統", `${myName} 擦乾淨了投影布幕，1988 時空的投影密碼變清晰了！`, true);
  sendPacket("FULL_SYNC", currentState);
  closeModal();
}

function interactLocker() {
  if (!currentState.lockerUnlocked) {
    showModal(
      "🗄️ 13 號時空置物櫃（密碼鎖）",
      `<p>櫃門掛著一個三位數密碼鎖（提示在黑板投影布幕上）：</p>
       <input type="text" id="locker-pwd-input" placeholder="請輸入3位數字（例如 427）" maxlength="5" style="width:100%; padding:8px; margin-top:8px; background:#09090b; border:1px solid #52525b; color:#fff; font-size:1.1rem; text-align:center;" />`,
      `<button class="primary" onclick="checkLockerPwd()">🔓 解鎖櫃門</button><button onclick="closeModal()">關閉</button>`
    );
    return;
  }

  const hasItem = currentState.lockerItem;
  if (hasItem) {
    showModal(
      "🗄️ 13 號時空置物櫃（已開啟）",
      `<p>裡面放著：<b>【${hasItem}】</b>。</p>
       <p>拿取後會同步出現在兩個時空的共享道具欄中！</p>`,
      `<button class="primary" onclick="takeLockerItem()">✋ 拿取物品進共享道具欄</button><button onclick="closeModal()">關閉</button>`
    );
  } else {
    showModal("🗄️ 13 號時空置物櫃", "<p>櫃子裡的鑰匙已經拿出來了。</p>");
  }
}

function checkLockerPwd() {
  const input = document.getElementById("locker-pwd-input").value.replace(/[^0-9]/g, "");
  const cleanTarget = currentState.lockerCode.replace(/[^0-9]/g, "");
  if (input === cleanTarget) {
    playSolveChime();
    currentState.lockerUnlocked = true;
    applyState(currentState);
    pushChat("系統", `${myName} 輸入正確密碼【${cleanTarget}】，雙時空的 13 號置物櫃門已同步打開！`, true);
    sendPacket("FULL_SYNC", currentState);
    interactLocker();
  } else {
    playRadioStatic(0.25, 0.25);
    alert("密碼錯誤！請再確認黑板投影布幕上的三個數字。");
  }
}

function takeLockerItem() {
  const item = currentState.lockerItem;
  if (!item) return;
  playTone(587.33, 0.25);
  currentState.lockerItem = "";
  currentState.inventory = [...(currentState.inventory || []), item];
  applyState(currentState);
  pushChat("系統", `${myName} 從 13 號置物櫃拿出了【${item}】！`, true);
  sendPacket("FULL_SYNC", currentState);
  closeModal();
}

function inspectItem(itemName) {
  showModal(`🎒 道具檢視：${itemName}`, "<p>一把刻著音樂社團徽章的黃銅鑰匙，可以用來打開教室裡的<b>直立式鋼琴</b>琴蓋。</p>");
}

function openPianoModal() {
  const inv = currentState.inventory || [];
  if (!currentState.pianoUnlocked) {
    const hasKey = inv.includes("生鏽鋼琴鑰匙");
    showModal(
      "🎹 老舊直立式鋼琴",
      hasKey
        ? "<p>琴蓋上著鎖，剛好可以使用道具欄裡的<b>【生鏽鋼琴鑰匙】</b>打開！</p>"
        : "<p>琴蓋緊緊鎖著，需要找到鋼琴鑰匙才能打開。</p>",
      hasKey
        ? `<button class="primary" onclick="unlockPiano()">🔑 使用鑰匙打開琴蓋</button><button onclick="closeModal()">關閉</button>`
        : `<button onclick="closeModal()">關閉</button>`
    );
    return;
  }

  const currentInput = (currentState.pianoInput || []).join(" - ") || "等待 1988 彈奏中...";
  const targetStr = currentState.pianoTarget.join(" → ");

  if (myEra === "2026") {
    showModal(
      "🎹 損壞的鋼琴（2026 廢墟視角）",
      `<p>手電筒紫外線照出了琴鍵上的發光鬼火手印順序（每局隨機）：</p>
       <p style="font-size:1.3rem; color:#38bdf8; font-weight:bold; margin:10px 0;">${targetStr}</p>
       <p>目前從 1988 時空傳來的回音進度：<br><b style="color:#fde047;">${currentInput}</b></p>
       <p><small>※ 快在聊天室報出音符，讓 1988 隊友彈奏！</small></p>`
    );
  } else {
    showModal(
      "🎹 完好的直立式鋼琴（1988 過去視角）",
      `<p>請依照 2026 隊友提供的旋律順序彈奏四個音符（琴聲會同步傳送到 2026）：</p>
       <p>目前輸入：<b style="color:#fde047;">${currentInput}</b></p>
       <div class="piano-keys">
         <button onclick="pressPianoKey('Do', 261.6)">Do</button>
         <button onclick="pressPianoKey('Re', 293.7)">Re</button>
         <button onclick="pressPianoKey('Mi', 329.6)">Mi</button>
         <button onclick="pressPianoKey('Fa', 349.2)">Fa</button>
         <button onclick="pressPianoKey('Sol', 392.0)">Sol</button>
         <button onclick="pressPianoKey('La', 440.0)">La</button>
         <button onclick="pressPianoKey('Si', 493.9)">Si</button>
       </div>`
    );
  }
}

function unlockPiano() {
  playKnockSound();
  currentState.pianoUnlocked = true;
  applyState(currentState);
  pushChat("系統", `${myName} 用鑰匙打開了鋼琴琴蓋！`, true);
  sendPacket("FULL_SYNC", currentState);
  openPianoModal();
}

function pressPianoKey(note, freq) {
  playTone(freq, 0.45);
  sendPacket("PIANO_NOTE", { note, freq, nonce: Math.random() });

  const target = currentState.pianoTarget;
  let seq = [...(currentState.pianoInput || []), note];

  const isMatchSoFar = seq.every((val, idx) => val === target[idx]);
  if (!isMatchSoFar) {
    seq = [];
    playRadioStatic(0.25, 0.25);
    currentState.pianoInput = seq;
    applyState(currentState);
    pushChat("系統", "琴聲走音了……順序似乎不對，請重新彈奏！", true);
    sendPacket("FULL_SYNC", currentState);
    openPianoModal();
    return;
  }

  if (seq.length === 4) {
    playSolveChime();
    currentState.pianoInput = seq;
    currentState.pianoSolved = true;
    applyState(currentState);
    pushChat("系統", "🎶 悠揚的旋律在兩個時空同時響起！牆上的機械校鐘開始轉動了！", true);
    sendPacket("FULL_SYNC", currentState);
    setTimeout(() => sendPacket("FULL_SYNC", currentState), 400);
    closeModal();
    return;
  }

  currentState.pianoInput = seq;
  applyState(currentState);
  sendPacket("FULL_SYNC", currentState);
  openPianoModal();
}

function openClockModal() {
  if (!currentState.pianoSolved) {
    showModal("🕰️ 牆上的機械校鐘", "<p>校鐘的齒輪目前完全卡死，似乎需要解開鋼琴旋律才會啟動。</p>");
    return;
  }

  const hh = String(currentState.clockHour).padStart(2, "0");
  const mm = String(currentState.clockMinute).padStart(2, "0");
  const th = String(currentState.targetHour).padStart(2, "0");
  const tm = String(currentState.targetMinute).padStart(2, "0");

  const controlBtn =
    myEra === "1988"
      ? `<button class="primary" onclick="adjustClock('hour')">🕒 撥動【時針】(+1 小時)</button>`
      : `<button class="primary" onclick="adjustClock('minute')">🕕 撥動【分針】(+15 分鐘)</button>`;

  showModal(
    "🕰️ 午夜機械校鐘校準",
    `<p>大門提示的本局目標時刻為：<b style="font-size:1.3rem; color:#38bdf8;">${th} : ${tm}</b></p>
     <p style="font-size:1.8rem; text-align:center; margin:14px 0; color:#fbbf24; font-weight:bold;">目前校鐘時間：${hh} : ${mm}</p>
     <p><small>※ 1988 過去線負責調整「時針」，2026 現代線負責調整「分針」。</small></p>`,
    `${controlBtn}<button onclick="closeModal()">關閉</button>`
  );
}

function adjustClock(type) {
  playKnockSound();
  let h = Number(currentState.clockHour);
  let m = Number(currentState.clockMinute);

  if (type === "hour") {
    h = h >= 12 ? 1 : h + 1;
  } else {
    m = (m + 15) % 60;
  }

  const isEscaped = (h === Number(currentState.targetHour)) && (m === Number(currentState.targetMinute));

  if (!isEscaped) {
    currentState.clockHour = h;
    currentState.clockMinute = m;
    applyState(currentState);
    sendPacket("FULL_SYNC", currentState);
    openClockModal();
  } else {
    broadcastVictory(h, m);
  }
}

// ==========================================
// 7. 怨靈隨機出現 ＋ 出現前 3 秒全螢幕預警 ＋ 憋氣音效
// ==========================================
function startRandomGhostScheduler() {
  if (randomGhostInterval) clearInterval(randomGhostInterval);
  randomGhostInterval = setInterval(() => {
    if (
      document.getElementById("game-screen").classList.contains("active") &&
      currentState.ghostState === "safe" &&
      !currentState.escaped
    ) {
      triggerGhostEvent();
    }
  }, 32000);
}

function triggerGhostEvent() {
  if (currentState.ghostState !== "safe" || currentState.escaped) return;
  playRadioStatic(0.45, 0.3);
  pushChat("系統", "👣 警告！走廊傳來沉重腳步聲，3 秒後怨靈將抵達門外！", true);
  syncState({ ghostState: "warning" });

  setTimeout(() => {
    if (currentState.escaped) return;
    syncState({ ghostState: "danger" });
    setTimeout(() => {
      syncState({ ghostState: "safe" });
      if (!currentState.escaped) {
        pushChat("系統", "腳步聲漸漸遠去了……暫時安全。", true);
      }
    }, 4000);
  }, 3000);
}

let lastGhostState = "safe";
let warningCountdownTimer = null;

function updateGhostVisuals(state) {
  if (state === lastGhostState) return;
  lastGhostState = state;

  const statusEl = document.getElementById("ghost-status");
  const warningOverlay = document.getElementById("ghost-warning-overlay");
  const countdownText = document.getElementById("warning-countdown");

  clearInterval(heartbeatTimer);
  clearInterval(staticTimer);
  clearInterval(warningCountdownTimer);
  document.body.classList.remove("ghost-danger");
  warningOverlay.classList.add("hidden");

  if (state === "safe") {
    statusEl.className = "safe";
    statusEl.textContent = "走廊狀態：安靜（怨靈將隨機巡邏）";
  } else if (state === "warning") {
    statusEl.className = "warning";
    statusEl.textContent = "⚠️ 怨靈逼近中！準備長按空白鍵憋氣！";
    warningOverlay.classList.remove("hidden");

    let secLeft = 3;
    countdownText.textContent = `${secLeft} 秒後怨靈將經過門外，請立刻長按【空白鍵 Space】憋氣！`;
    warningCountdownTimer = setInterval(() => {
      secLeft--;
      if (secLeft > 0) {
        countdownText.textContent = `${secLeft} 秒後怨靈將經過門外，請立刻長按【空白鍵 Space】憋氣！`;
      }
    }, 1000);

    heartbeatTimer = setInterval(() => playHeartbeat(isHoldingBreath ? 0.35 : 0.75, isHoldingBreath), 700);
    staticTimer = setInterval(() => playRadioStatic(0.2, 0.16), 900);
  } else if (state === "danger") {
    statusEl.className = "danger";
    statusEl.textContent = "🚨 怨靈就在門外！保持長按【空白鍵 Space】憋氣！";
    document.body.classList.add("ghost-danger");
    heartbeatTimer = setInterval(() => playHeartbeat(isHoldingBreath ? 0.45 : 1.0, isHoldingBreath), 380);
    staticTimer = setInterval(() => playRadioStatic(0.3, 0.28), 500);
  }
}

function startBreath() {
  if (isHoldingBreath) return;
  isHoldingBreath = true;
  document.body.classList.add("holding-breath");
  playBreathSound(true);
}

function stopBreath() {
  if (!isHoldingBreath) return;
  isHoldingBreath = false;
  document.body.classList.remove("holding-breath");
  playBreathSound(false);
}

window.addEventListener("keydown", (e) => {
  if (document.activeElement.tagName === "INPUT") return;
  if (e.code === "Space") {
    e.preventDefault();
    startBreath();
  }
});

window.addEventListener("keyup", (e) => {
  if (e.code === "Space") {
    stopBreath();
  }
});

setInterval(() => {
  if (!document.getElementById("game-screen").classList.contains("active") || currentState.escaped) return;

  if (isHoldingBreath) {
    oxygen = Math.max(0, oxygen - 1.5);
    if (oxygen === 0) {
      stopBreath();
      if (currentState.ghostState === "danger") {
        handlePlayerCaught("憋氣太久忍不住大口喘氣，被怨靈發現了！");
      }
    }
  } else {
    oxygen = Math.min(100, oxygen + 2.2);
    if (currentState.ghostState === "danger" && !currentState.caughtPlayer) {
      handlePlayerCaught("沒有屏住呼吸，被門外的怨靈發現了！");
    }
  }
  document.getElementById("oxygen-bar").style.width = `${oxygen}%`;
}, 100);

function handlePlayerCaught(reason) {
  playJumpscareSound();
  syncState({ caughtPlayer: myName, ghostState: "safe" });
  pushChat("系統", `😱 ${myName} ${reason}`, true);
  setTimeout(() => {
    if (currentState.caughtPlayer === myName) {
      syncState({ caughtPlayer: "" });
    }
  }, 6000);
}

function rescueTeammate() {
  playKnockSound();
  syncState({ caughtPlayer: "" });
  pushChat("系統", `🔨 ${myName} 敲擊鐵櫃引開了怨靈，成功救出隊友！`, true);
}

// ==========================================
// 8. 聊天室、手電筒游標與彈窗工具
// ==========================================
function handleChatSubmit(e) {
  e.preventDefault();
  const input = document.getElementById("chat-input");
  const text = input.value.trim();
  if (!text) return;
  pushChat(`[${myEra}] ${myName}`, text, false);
  input.value = "";
}

function sendQuickChat(text) {
  pushChat(`[${myEra}] ${myName}`, text, false);
}

document.getElementById("scene-container").addEventListener("mousemove", (e) => {
  const rect = e.currentTarget.getBoundingClientRect();
  const x = e.clientX - rect.left;
  const y = e.clientY - rect.top;
  const mask = document.getElementById("flashlight-mask");
  if (mask) {
    mask.style.setProperty("--mx", `${x}px`);
    mask.style.setProperty("--my", `${y}px`);
  }
});

function showModal(title, bodyHtml, actionsHtml = `<button onclick="closeModal()">關閉</button>`) {
  document.getElementById("modal-title").textContent = title;
  document.getElementById("modal-body").innerHTML = bodyHtml;
  document.getElementById("modal-actions").innerHTML = actionsHtml;
  document.getElementById("modal-backdrop").classList.remove("hidden");
}

function closeModal() {
  document.getElementById("modal-backdrop").classList.add("hidden");
}