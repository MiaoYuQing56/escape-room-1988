import mqtt from "https://esm.sh/mqtt@5.10.1";

// ==========================================
// 穩定公開即時同步引擎（MQTT over WebSocket，支援雙伺服器自動備援）
// ==========================================
const brokers = [
  "wss://broker.emqx.io:8084/mqtt",
  "wss://broker.hivemq.com:8884/mqtt"
];
let brokerIndex = 0;

const client = mqtt.connect(brokers[brokerIndex], {
  clientId: "yzu1988_" + Math.random().toString(16).substring(2, 10),
  clean: true,
  reconnectPeriod: 2000,
  connectTimeout: 5000
});

let roomTopic = "";
let isConnected = false;
const localChannel = new BroadcastChannel("escape_1988_mqtt_sync");

const modeBadge = document.getElementById("sync-mode-badge");
if (modeBadge) {
  modeBadge.textContent = "🟡 正在連線至雲端即時伺服器...";
}

client.on("connect", () => {
  isConnected = true;
  if (modeBadge) {
    modeBadge.textContent = "🟢 雲端即時伺服器已連線（跨裝置秒傳就緒）";
    modeBadge.style.color = "#86efac";
  }
  if (roomTopic) {
    client.subscribe(roomTopic);
    publishEvent("REQUEST_SYNC", {});
  }
});

client.on("error", () => {
  isConnected = false;
  if (modeBadge) {
    modeBadge.textContent = "🔴 連線不穩，正在切換備援伺服器...";
    modeBadge.style.color = "#fca5a5";
  }
});

// ==========================================
// 遊戲狀態定義
// ==========================================
const defaultState = {
  doorUnlocked: false,
  knockCount2026: 0,
  boardCleaned: false,
  lockerItem: "生鏽鋼琴鑰匙",
  inventory: [],
  pianoUnlocked: false,
  pianoSolved: false,
  pianoInput: [],
  clockHour: 9,
  clockMinute: 30,
  escaped: false,
  ghostState: "safe",
  caughtPlayer: "",
  messages: [
    { sender: "系統", text: "歡迎來到舊音樂教室。請點擊場景物品尋找線索，並與另一時空的隊友合作逃脫！", sys: true }
  ]
};

let currentState = structuredClone(defaultState);
let myName = "";
let myEra = "1988";
let currentRoomId = "YZU1988";
const myClientId = Math.random().toString(36).substring(2, 10);

// ==========================================
// 恐怖遊戲音效引擎（Web Audio API）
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
  if (audioCtx.state === "suspended") audioCtx.resume();
  if (!ambientStarted) {
    startAmbientHorror();
    ambientStarted = true;
  }
}

function startAmbientHorror() {
  const now = audioCtx.currentTime;
  [110, 155.56].forEach((freq) => {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = "sawtooth";
    osc.frequency.value = freq;
    const filter = audioCtx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 180;
    gain.gain.value = 0.045;
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now);
  });
}

function playHeartbeat(volume = 0.9) {
  initAudio();
  const now = audioCtx.currentTime;
  [0, 0.2].forEach((offset, idx) => {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(idx === 0 ? 135 : 105, now + offset);
    osc.frequency.exponentialRampToValueAtTime(45, now + offset + 0.16);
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
// 房間連線與事件廣播引擎
// ==========================================
window.joinGame = function (era) {
  const nameInput = document.getElementById("player-name").value.trim();
  myName = nameInput || (era === "1988" ? "過去線學生" : "廢墟探險者");
  myEra = era;
  currentRoomId = (document.getElementById("room-id").value.trim() || "YZU1988").toUpperCase();
  roomTopic = `yzu_escape_room_1988/${currentRoomId}`;

  initAudio();

  document.getElementById("lobby-screen").classList.remove("active");
  document.getElementById("game-screen").classList.add("active");

  const scene = document.getElementById("scene-container");
  const badge = document.getElementById("era-badge");
  if (myEra === "1988") {
    scene.classList.add("scene-1988");
    badge.textContent = "🕰️ 1988 過去線";
    badge.classList.add("era-1988");
  } else {
    scene.classList.add("scene-2026");
    badge.textContent = "🔦 2026 廢墟線";
    badge.classList.add("era-2026");
  }
  document.getElementById("room-display").textContent = `房號：${currentRoomId}`;
  document.getElementById("player-display").textContent = `玩家：${myName}`;

  if (isConnected) {
    client.subscribe(roomTopic);
    publishEvent("REQUEST_SYNC", {});
  }

  pushChat("系統", `${myName} 進入了【${myEra} 時空】`, true);
};

// 接收遠端 MQTT 訊息
client.on("message", (topic, messageBuffer) => {
  if (topic !== roomTopic) return;
  try {
    const packet = JSON.parse(messageBuffer.toString());
    if (packet.senderId === myClientId) return;

    if (packet.type === "STATE_PATCH") {
      currentState = { ...currentState, ...packet.payload };
      applyState(currentState);
    } else if (packet.type === "CHAT_MSG") {
      currentState.messages = [...(currentState.messages || []), packet.payload].slice(-40);
      applyState(currentState);
    } else if (packet.type === "REQUEST_SYNC") {
      publishEvent("FULL_SYNC", currentState);
    } else if (packet.type === "FULL_SYNC") {
      currentState = { ...defaultState, ...packet.payload };
      applyState(currentState);
    } else if (packet.type === "PIANO_NOTE") {
      playTone(packet.payload.freq, 0.4);
    }
  } catch (e) {
    console.warn("封包解析失敗", e);
  }
});

// 同瀏覽器分頁備援
localChannel.onmessage = (e) => {
  if (e.data.roomId === currentRoomId) {
    if (e.data.pianoFreq) {
      playTone(e.data.pianoFreq, 0.4);
    }
    if (e.data.state) {
      currentState = { ...defaultState, ...e.data.state };
      applyState(currentState);
    }
  }
};

function publishEvent(type, payload) {
  const packet = JSON.stringify({ senderId: myClientId, type, payload });
  if (isConnected && roomTopic) {
    client.publish(roomTopic, packet);
  }
}

function syncState(patch) {
  currentState = { ...currentState, ...patch };
  applyState(currentState);
  publishEvent("STATE_PATCH", patch);
  localChannel.postMessage({ roomId: currentRoomId, state: currentState });
}

function pushChat(sender, text, sys = false) {
  const msgObj = { sender, text, sys };
  currentState.messages = [...(currentState.messages || []), msgObj].slice(-40);
  applyState(currentState);
  publishEvent("CHAT_MSG", msgObj);
  localChannel.postMessage({ roomId: currentRoomId, state: currentState });
}

window.resetRoom = function () {
  const fresh = structuredClone(defaultState);
  fresh.messages = [{ sender: "系統", text: `${myName} 重置了關卡進度！`, sys: true }];
  currentState = fresh;
  applyState(currentState);
  publishEvent("FULL_SYNC", currentState);
};

// ==========================================
// 根據同步狀態更新前端畫面
// ==========================================
function applyState(state) {
  currentState = { ...defaultState, ...state };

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

  document.getElementById("locker-status-text").textContent = currentState.lockerItem
    ? `內有物品：【${currentState.lockerItem}】`
    : "櫃內目前是空的";

  document.getElementById("piano-status-text").textContent = currentState.pianoSolved
    ? "已彈出正確旋律！校鐘開始啟動"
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

  updateGhostVisuals(currentState.ghostState);

  const rescueBanner = document.getElementById("rescue-banner");
  const jumpscare = document.getElementById("jumpscare-overlay");
  if (currentState.caughtPlayer) {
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
  if (!modalBackdrop.classList.contains("hidden") && modalTitle.textContent.includes("鋼琴")) {
    if (currentState.pianoSolved) {
      closeModal();
    } else {
      openPianoModal();
    }
  }

  if (currentState.escaped) {
    showModal(
      "🌅 黎明到來：成功逃出舊校舍！",
      `<p>1988 與 2026 的時空裂縫已成功閉合，教室大門緩緩打開，清晨的陽光灑進走廊。</p>
       <p style="margin-top:10px; color:#fde047;">恭喜你們完成了跨時空多人協作挑戰！</p>`,
      `<button class="primary" onclick="resetRoom(); closeModal();">再玩一次</button>`
    );
  }
}

// ==========================================
// 5 大跨時空機關互動邏輯
// ==========================================
window.interactDoor = function () {
  if (currentState.escaped) return;
  if (currentState.doorUnlocked) {
    showModal("🚪 教室木門", "<p>第一道暗號鎖已解開，但大門仍被一股磁場吸住，必須將牆上的<b>機械校鐘</b>校準至 <b>12:00</b> 才能徹底開啟！</p>");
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
        : "<p>門從外面被鎖住了，需要 2026 廢墟時空的隊友先敲門三下發出暗號。</p>",
      ready
        ? `<button class="primary" onclick="unlockDoor1988()">🔓 回敲並解開門栓</button><button onclick="closeModal()">關閉</button>`
        : `<button onclick="closeModal()">關閉</button>`
    );
  }
};

window.knockDoor2026 = function () {
  playKnockSound();
  const next = Math.min(3, currentState.knockCount2026 + 1);
  syncState({ knockCount2026: next });
  pushChat("系統", `${myName} 在 2026 敲擊了門板 (${next}/3)`, true);
  interactDoor();
};

window.unlockDoor1988 = function () {
  playSolveChime();
  syncState({ doorUnlocked: true });
  pushChat("系統", "1988 與 2026 完成了跨時空敲門暗號！第一道鎖已解開。", true);
  closeModal();
};

window.interactBoard = function () {
  if (myEra === "2026") {
    if (!currentState.boardCleaned) {
      showModal(
        "📽️ 佈滿灰塵的投影布幕（2026 視角）",
        "<p>布幕上積了幾十年的灰塵，什麼也看不見，但旁邊放著一塊還能用的抹布。</p>",
        `<button class="primary" onclick="cleanBoard()">🧹 擦拭乾淨布幕</button><button onclick="closeModal()">關閉</button>`
      );
    } else {
      showModal("📽️ 投影布幕（2026 視角）", "<p>布幕已經擦乾淨了！快問問 1988 時空的隊友，投影機照出了什麼字？</p>");
    }
  } else {
    if (!currentState.boardCleaned) {
      showModal(
        "📽️ 舊式幻燈片投影機（1988 視角）",
        "<p>投影機正亮著，但對面的布幕似乎被未來時空的厚重灰塵遮住了，畫面模糊不清（4 - 2 - 7 的影子若隱若現）。請 2026 隊友幫忙擦拭！</p>"
      );
    } else {
      showModal(
        "📽️ 舊式幻燈片投影機（1988 視角）",
        "<p>畫面清晰了！布幕上投影出一張社團筆記：<br><b>「13 號置物櫃密碼：4 - 2 - 7」</b></p><p>快把這組密碼告訴 2026 隊友，或是直接去開 13 號置物櫃！</p>"
      );
    }
  }
};

window.cleanBoard = function () {
  playSolveChime();
  syncState({ boardCleaned: true });
  pushChat("系統", `${myName} 擦乾淨了投影布幕，1988 時空的投影畫面變清晰了！`, true);
  closeModal();
};

window.interactLocker = function () {
  const hasItem = currentState.lockerItem;
  const inv = currentState.inventory || [];

  if (hasItem) {
    showModal(
      "🗄️ 13 號時空置物櫃",
      `<p>櫃門沒鎖（密碼 4-2-7 已自動感應），裡面放著：<b>【${hasItem}】</b>。</p>
       <p>放進這個櫃子的物品會同步出現在兩個時空的共享道具欄中！</p>`,
      `<button class="primary" onclick="takeLockerItem()">✋ 拿取物品進共享道具欄</button><button onclick="closeModal()">關閉</button>`
    );
  } else {
    showModal(
      "🗄️ 13 號時空置物櫃",
      `<p>櫃子裡面目前是空的。</p>`,
      inv.length > 0
        ? `<button class="primary" onclick="putItemBack()">📦 把【${inv[0]}】放回櫃子</button><button onclick="closeModal()">關閉</button>`
        : `<button onclick="closeModal()">關閉</button>`
    );
  }
};

window.takeLockerItem = function () {
  const item = currentState.lockerItem;
  if (!item) return;
  playTone(587.33, 0.25);
  const newInv = [...(currentState.inventory || []), item];
  syncState({ lockerItem: "", inventory: newInv });
  pushChat("系統", `${myName} 從 13 號置物櫃拿出了【${item}】！`, true);
  closeModal();
};

window.putItemBack = function () {
  playKnockSound();
  const inv = [...(currentState.inventory || [])];
  const item = inv.shift();
  syncState({ lockerItem: item, inventory: inv });
  pushChat("系統", `${myName} 將【${item}】放進了 13 號時空置物櫃。`, true);
  closeModal();
};

window.inspectItem = function (itemName) {
  showModal(`🎒 道具檢視：${itemName}`, "<p>一把刻著音樂社團徽章的黃銅鑰匙，似乎可以用來打開教室裡的<b>直立式鋼琴</b>琴蓋。</p>");
};

window.openPianoModal = function () {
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

  if (myEra === "2026") {
    showModal(
      "🎹 損壞的鋼琴（2026 廢墟視角）",
      `<p>琴鍵已經斷裂無法按下，但在你的手電筒紫外線照射下，琴鍵上浮現了發光的鬼火手印順序：</p>
       <p style="font-size:1.25rem; color:#38bdf8; font-weight:bold; margin:10px 0;">Do → Mi → Sol → Si</p>
       <p>目前從 1988 時空傳來的回音進度：<br><b style="color:#fde047;">${currentInput}</b></p>
       <p><small>※ 快在聊天室報出音符，讓 1988 隊友彈奏！</small></p>`
    );
  } else {
    showModal(
      "🎹 完好的直立式鋼琴（1988 過去視角）",
      `<p>請依照 2026 隊友提供的旋律順序彈奏四個音符（琴聲會同步傳送到 2026 時空）：</p>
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
};

window.unlockPiano = function () {
  playKnockSound();
  syncState({ pianoUnlocked: true });
  pushChat("系統", `${myName} 用鑰匙打開了鋼琴琴蓋！`, true);
  openPianoModal();
};

window.pressPianoKey = function (note, freq) {
  playTone(freq, 0.4);
  publishEvent("PIANO_NOTE", { note, freq });
  localChannel.postMessage({ roomId: currentRoomId, pianoFreq: freq });

  const target = ["Do", "Mi", "Sol", "Si"];
  let seq = [...(currentState.pianoInput || []), note];

  const isMatchSoFar = seq.every((val, idx) => val === target[idx]);
  if (!isMatchSoFar) {
    seq = [];
    playRadioStatic(0.25, 0.25);
    syncState({ pianoInput: seq });
    pushChat("系統", "琴聲走音了……順序似乎不對，請重新彈奏！", true);
    openPianoModal();
    return;
  }

  if (seq.length === 4) {
    playSolveChime();
    syncState({ pianoInput: seq, pianoSolved: true });
    pushChat("系統", "🎶 悠揚的旋律在兩個時空同時響起！牆上的機械校鐘開始轉動了！", true);
    closeModal();
    return;
  }

  syncState({ pianoInput: seq });
  openPianoModal();
};

window.openClockModal = function () {
  if (!currentState.pianoSolved) {
    showModal("🕰️ 牆上的機械校鐘", "<p>校鐘的齒輪目前完全卡死，似乎需要某種聲音的共鳴（解開鋼琴謎題）才會啟動。</p>");
    return;
  }

  const hh = String(currentState.clockHour).padStart(2, "0");
  const mm = String(currentState.clockMinute).padStart(2, "0");
  const controlBtn =
    myEra === "1988"
      ? `<button class="primary" onclick="adjustClock('hour')">🕒 撥動【時針】(+1 小時)</button>`
      : `<button class="primary" onclick="adjustClock('minute')">🕕 撥動【分針】(+15 分鐘)</button>`;

  showModal(
    "🕰️ 午夜機械校鐘校準",
    `<p>必須讓兩個時空的時間同時停在 <b>12 : 00</b> 才能打開大門！</p>
     <p style="font-size:1.5rem; text-align:center; margin:12px 0; color:#fbbf24;">目前時間：${hh} : ${mm}</p>
     <p><small>※ 1988 時空只能調整「時針」，2026 時空只能調整「分針」。</small></p>`,
    `${controlBtn}<button onclick="closeModal()">關閉</button>`
  );
};

window.adjustClock = function (type) {
  playKnockSound();
  let h = currentState.clockHour;
  let m = currentState.clockMinute;
  if (type === "hour") {
    h = h >= 12 ? 1 : h + 1;
  } else {
    m = (m + 15) % 60;
  }

  const isEscaped = h === 12 && m === 0 && currentState.doorUnlocked;
  syncState({ clockHour: h, clockMinute: m, escaped: isEscaped });

  if (!isEscaped) {
    openClockModal();
  } else {
    playSolveChime();
    closeModal();
  }
};

// ==========================================
// 怨靈巡邏 ＋ 心跳聲 ＋ 空白鍵憋氣躲避系統
// ==========================================
window.triggerGhostEvent = function () {
  if (currentState.ghostState !== "safe") return;
  playRadioStatic(0.4, 0.25);
  pushChat("系統", "👣 走廊傳來拖行聲……有東西正在靠近教室！準備按住空白鍵憋氣！", true);
  syncState({ ghostState: "warning" });

  setTimeout(() => {
    syncState({ ghostState: "danger" });
    setTimeout(() => {
      syncState({ ghostState: "safe" });
      pushChat("系統", "腳步聲漸漸遠去了……暫時安全。", true);
    }, 4000);
  }, 3500);
};

let lastGhostState = "safe";
function updateGhostVisuals(state) {
  if (state === lastGhostState) return;
  lastGhostState = state;

  const statusEl = document.getElementById("ghost-status");
  clearInterval(heartbeatTimer);
  clearInterval(staticTimer);
  document.body.classList.remove("ghost-danger");

  if (state === "safe") {
    statusEl.className = "safe";
    statusEl.textContent = "走廊狀態：安靜（按 G 鍵可測試怨靈靠近）";
  } else if (state === "warning") {
    statusEl.className = "warning";
    statusEl.textContent = "⚠️ 腳步聲靠近中……準備屏住呼吸！";
    heartbeatTimer = setInterval(() => playHeartbeat(isHoldingBreath ? 0.3 : 0.7), 750);
    staticTimer = setInterval(() => playRadioStatic(0.18, 0.14), 1100);
  } else if (state === "danger") {
    statusEl.className = "danger";
    statusEl.textContent = "🚨 怨靈就在門外！立刻長按【空白鍵 Space】憋氣！";
    document.body.classList.add("ghost-danger");
    heartbeatTimer = setInterval(() => playHeartbeat(isHoldingBreath ? 0.4 : 1.0), 400);
    staticTimer = setInterval(() => playRadioStatic(0.3, 0.28), 500);
  }
}

window.startBreath = function () {
  if (isHoldingBreath) return;
  isHoldingBreath = true;
  document.body.classList.add("holding-breath");
};

window.stopBreath = function () {
  isHoldingBreath = false;
  document.body.classList.remove("holding-breath");
};

window.addEventListener("keydown", (e) => {
  if (document.activeElement.tagName === "INPUT") return;
  if (e.code === "Space") {
    e.preventDefault();
    startBreath();
  } else if (e.key.toLowerCase() === "g") {
    triggerGhostEvent();
  }
});

window.addEventListener("keyup", (e) => {
  if (e.code === "Space") {
    stopBreath();
  }
});

setInterval(() => {
  if (!document.getElementById("game-screen").classList.contains("active")) return;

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

window.rescueTeammate = function () {
  playKnockSound();
  syncState({ caughtPlayer: "" });
  pushChat("系統", `🔨 ${myName} 敲擊鐵櫃引開了怨靈，成功救出隊友！`, true);
};

// ==========================================
// 聊天室、手電筒游標與彈窗工具
// ==========================================
window.handleChatSubmit = function (e) {
  e.preventDefault();
  const input = document.getElementById("chat-input");
  const text = input.value.trim();
  if (!text) return;
  pushChat(`[${myEra}] ${myName}`, text, false);
  input.value = "";
};

window.sendQuickChat = function (text) {
  pushChat(`[${myEra}] ${myName}`, text, false);
};

document.getElementById("scene-container").addEventListener("mousemove", (e) => {
  const rect = e.currentTarget.getBoundingClientRect();
  const x = e.clientX - rect.left;
  const y = e.clientY - rect.top;
  const mask = document.getElementById("flashlight-mask");
  mask.style.setProperty("--mx", `${x}px`);
  mask.style.setProperty("--my", `${y}px`);
});

function showModal(title, bodyHtml, actionsHtml = `<button onclick="closeModal()">關閉</button>`) {
  document.getElementById("modal-title").textContent = title;
  document.getElementById("modal-body").innerHTML = bodyHtml;
  document.getElementById("modal-actions").innerHTML = actionsHtml;
  document.getElementById("modal-backdrop").classList.remove("hidden");
}

window.closeModal = function () {
  document.getElementById("modal-backdrop").classList.add("hidden");
};