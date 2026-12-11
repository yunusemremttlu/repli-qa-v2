const form = document.querySelector("#question-form");
const input = document.querySelector("#question");
const board = document.querySelector("#board");
const waiting = document.querySelector("#waiting");
const waitingCaption = document.querySelector("#waiting-caption");
const speakButton = document.querySelector("#speak");
const coachAvatar = document.querySelector("#coach-avatar");
const coachLine = document.querySelector("#coach-line");
const voiceStatus = document.querySelector("#voice-status");
const autoVoice = document.querySelector("#auto-voice");
let clips = [];
let currentTranscript = "";
let isSpeaking = false;
let waitingTimer = null;
let waitIndex = 0;
const waitMessages = ["Rakip dizilişi okunuyor", "Boş alan aranıyor", "Doğru klip seçiliyor"];
const positions = {
  press: [[15, 23, 0], [29, 42, 0], [28, 68, 0], [52, 42, 0], [51, 72, 0], [72, 42, 1], [82, 27, 1], [83, 68, 1], [61, 52, 1], [91, 48, 1], [58, 51, 2]],
  build: [[12, 30, 0], [12, 70, 0], [30, 30, 0], [30, 70, 0], [48, 50, 0], [60, 25, 0], [60, 74, 0], [73, 35, 1], [76, 65, 1], [90, 45, 1], [20, 52, 2]],
  counter: [[18, 30, 0], [29, 52, 0], [49, 40, 0], [64, 30, 0], [79, 45, 0], [30, 28, 1], [51, 60, 1], [65, 70, 1], [78, 28, 1], [88, 55, 1], [42, 48, 2]],
  offside: [[18, 24, 0], [20, 75, 0], [48, 38, 0], [73, 50, 0], [52, 68, 0], [64, 22, 1], [64, 40, 1], [64, 60, 1], [64, 78, 1], [89, 50, 1], [50, 48, 2]],
  finish: [[30, 48, 0], [55, 30, 0], [76, 50, 0], [20, 25, 0], [20, 74, 0], [55, 38, 1], [64, 34, 1], [70, 66, 1], [89, 48, 1], [78, 50, 1], [79, 51, 2]],
  wide: [[18, 26, 0], [34, 42, 0], [51, 30, 0], [48, 65, 0], [67, 10, 0], [26, 72, 0], [63, 24, 0], [72, 16, 1], [76, 52, 1], [84, 72, 1], [66, 7, 2]],
  triangle: [[25, 35, 0], [42, 60, 0], [58, 34, 0], [18, 60, 0], [72, 62, 0], [77, 30, 0], [35, 46, 1], [56, 70, 1], [65, 51, 1], [86, 47, 1], [44, 58, 2]],
  defend: [[28, 25, 0], [29, 42, 0], [29, 59, 0], [28, 76, 0], [48, 34, 0], [48, 66, 0], [70, 25, 1], [70, 47, 1], [70, 69, 1], [88, 50, 1], [65, 47, 2]],
  corner: [[89, 7, 0], [82, 30, 0], [84, 48, 0], [80, 68, 0], [63, 50, 0], [77, 25, 1], [82, 42, 1], [82, 60, 1], [70, 72, 1], [96, 3, 2]],
  transition: [[26, 25, 0], [31, 48, 0], [27, 72, 0], [46, 35, 0], [48, 68, 0], [65, 25, 1], [66, 47, 1], [65, 70, 1], [83, 36, 1], [84, 64, 1], [36, 51, 2]],
  keeper: [[12, 25, 0], [28, 37, 0], [38, 60, 0], [61, 30, 0], [76, 52, 0], [64, 25, 1], [72, 72, 1], [82, 31, 1], [83, 68, 1], [93, 49, 1, "keeper"], [82, 50, 2]],
  space: [[25, 26, 0], [40, 49, 0], [61, 37, 0], [75, 24, 0], [75, 71, 0], [52, 69, 0], [56, 26, 1], [68, 45, 1], [69, 65, 1], [88, 49, 1], [46, 52, 2]],
  fallback: [[15, 25, 0], [29, 43, 0], [29, 65, 0], [46, 29, 0], [46, 70, 0], [67, 25, 1], [67, 46, 1], [67, 69, 1], [82, 36, 1], [82, 62, 1], [49, 50, 2]]
};

function beginWaiting() {
  waiting.hidden = false;
  waitingCaption.textContent = waitMessages[waitIndex % waitMessages.length];
  waitIndex += 1;
  waitingTimer = window.setInterval(() => {
    waitingCaption.textContent = waitMessages[waitIndex % waitMessages.length];
    waitIndex += 1;
  }, 850);
}

function stopWaiting() {
  if (waitingTimer !== null) window.clearInterval(waitingTimer);
  waitingTimer = null;
  waiting.hidden = true;
}

function drawBoard(move, showPlayers = true) {
  const field = document.createElement("div");
  field.className = "field-scene";

  const centerLine = document.createElement("span");
  centerLine.className = "center-line";
  field.append(centerLine);

  const center = document.createElement("span");
  center.className = "pitch-mark";
  field.append(center);
  const centerSpot = document.createElement("span");
  centerSpot.className = "center-spot";
  field.append(centerSpot);

  const leftBox = document.createElement("span");
  leftBox.className = "box left";
  const rightBox = document.createElement("span");
  rightBox.className = "box right";
  field.append(leftBox, rightBox);

  const leftGoal = document.createElement("span");
  leftGoal.className = "goal left";
  const rightGoal = document.createElement("span");
  rightGoal.className = "goal right";
  field.append(leftGoal, rightGoal);

  if (move === "offside") {
    const offsideLine = document.createElement("span");
    offsideLine.className = "offside-line";
    offsideLine.setAttribute("aria-label", "İkinci son savunmacının ofsayt çizgisi");
    field.append(offsideLine);
  }
  if (move === "corner") {
    const cornerArc = document.createElement("span");
    cornerArc.className = "corner-arc";
    cornerArc.setAttribute("aria-label", "Korner yayı");
    field.append(cornerArc);
  }
  if (move === "keeper") {
    const angle = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    angle.classList.add("keeper-angle");
    angle.setAttribute("viewBox", "0 0 1000 500");
    angle.setAttribute("preserveAspectRatio", "none");
    angle.setAttribute("aria-label", "Top ile kale arasındaki şut açısı");
    const area = document.createElementNS("http://www.w3.org/2000/svg", "path");
    area.setAttribute("class", "keeper-angle-area");
    area.setAttribute("d", "M820 250 L995 208 L995 292 Z");
    const lines = document.createElementNS("http://www.w3.org/2000/svg", "path");
    lines.setAttribute("class", "keeper-angle-lines");
    lines.setAttribute("d", "M820 250 L995 208 M820 250 L995 292");
    angle.append(area, lines);
    field.append(angle);
  }
  if (move === "space") {
    const overlay = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    overlay.classList.add("space-overlay");
    overlay.setAttribute("viewBox", "0 0 1000 500");
    overlay.setAttribute("preserveAspectRatio", "none");
    overlay.setAttribute("aria-label", "Boş alan ve üçüncü oyuncu koşusu");
    const zone = document.createElementNS("http://www.w3.org/2000/svg", "ellipse");
    zone.setAttribute("class", "space-zone");
    zone.setAttribute("cx", "770");
    zone.setAttribute("cy", "248");
    zone.setAttribute("rx", "48");
    zone.setAttribute("ry", "40");
    const run = document.createElementNS("http://www.w3.org/2000/svg", "path");
    run.setAttribute("class", "space-run-path");
    run.setAttribute("d", "M535 350 C615 335 690 270 757 248");
    const arrow = document.createElementNS("http://www.w3.org/2000/svg", "path");
    arrow.setAttribute("class", "space-run-arrow");
    arrow.setAttribute("d", "M744 240 L760 247 L746 257 Z");
    const label = document.createElementNS("http://www.w3.org/2000/svg", "text");
    label.setAttribute("class", "space-zone-label");
    label.setAttribute("x", "770");
    label.setAttribute("y", "203");
    label.textContent = "BOŞ ALAN";
    overlay.append(zone, run, arrow, label);
    field.append(overlay);
  }

  if (showPlayers) {
    for (const [left, top, team, role] of positions[move] || positions.fallback) {
      const player = document.createElement("span");
      player.className = `player-dot${team === 1 ? " away" : ""}${team === 2 ? " ball" : ""}${role === "keeper" ? " keeper" : ""}`;
      player.style.left = `${left}%`;
      player.style.top = `${top}%`;
      field.append(player);
    }
  }

  board.replaceChildren(field, waiting);
}

function showClip(result) {
  const clip = clips.find((item) => item.clip_id === result.clip_id);
  if (!clip) throw new Error(`Sunucu katalog dışı klip döndürdü: ${result.clip_id}`);
  drawBoard(clip.move);
  document.querySelector("#clip-title").textContent = clip.title;
  document.querySelector("#category").textContent = result.category.toLocaleUpperCase("tr-TR");
  document.querySelector("#scene").textContent = clip.scene;
  document.querySelector("#transcript").textContent = clip.transcript;
  document.querySelector("#reason").textContent =
    `${result.reason} · Güven ${Math.round(result.confidence * 100)}%${result.fallback ? " · Güvenli fallback" : ""}`;
  document.querySelector("#latency").textContent = `· ${result.latency_ms} ms`;
  currentTranscript = clip.transcript;
  coachLine.textContent = clip.transcript;
  speakButton.disabled = false;
  if (autoVoice.checked) narrateCurrent();
}

function updateVoiceState(speaking) {
  isSpeaking = speaking;
  coachAvatar.classList.toggle("coach-speaking", speaking);
  voiceStatus.textContent = speaking ? "ANLATIYOR" : "HAZIR";
  speakButton.innerHTML = speaking
    ? '<span aria-hidden="true">■</span> ANLATIMI DURDUR'
    : '<span aria-hidden="true">▶</span> ANLATIMI DİNLE';
}

function narrateCurrent() {
  if (!("speechSynthesis" in window) || !currentTranscript) return;
  window.speechSynthesis.cancel();
  const narration = new SpeechSynthesisUtterance(currentTranscript);
  narration.lang = "tr-TR";
  narration.rate = 0.94;
  narration.onstart = () => updateVoiceState(true);
  narration.onend = () => updateVoiceState(false);
  narration.onerror = () => updateVoiceState(false);
  window.speechSynthesis.speak(narration);
}

async function ask(query) {
  speakButton.disabled = true;
  if ("speechSynthesis" in window) window.speechSynthesis.cancel();
  updateVoiceState(false);
  document.querySelector("#clip-title").textContent = "Saha okunuyor…";
  document.querySelector("#reason").textContent = "Deterministik ön-katman soruyu değerlendiriyor.";
  document.querySelector("#latency").textContent = "";
  beginWaiting();
  try {
    const response = await fetch("/api/route", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ query })
    });
    const body = await response.json();
    if (!response.ok) throw new Error(body.error || "Soru yönlendirilemedi.");
    showClip(body);
  } catch (error) {
    document.querySelector("#clip-title").textContent = "Bağlantı kurulamadı";
    document.querySelector("#reason").textContent = error.message;
  } finally {
    stopWaiting();
  }
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  ask(input.value.trim());
});
document.querySelectorAll("[data-question]").forEach((button) => {
  button.addEventListener("click", () => {
    input.value = button.dataset.question;
    ask(input.value);
  });
});
speakButton.addEventListener("click", () => {
  if (!("speechSynthesis" in window) || !currentTranscript) return;
  if (isSpeaking) {
    window.speechSynthesis.cancel();
    updateVoiceState(false);
  } else {
    narrateCurrent();
  }
});

fetch("/api/clips")
  .then((response) => {
    if (!response.ok) throw new Error("Klip kataloğu yüklenemedi.");
    return response.json();
  })
  .then((data) => { clips = data.clips; })
  .catch((error) => {
    document.querySelector("#reason").textContent = error.message;
  });

drawBoard("fallback", false);
