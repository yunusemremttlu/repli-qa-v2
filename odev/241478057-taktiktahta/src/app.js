const form = document.querySelector("#question-form");
const input = document.querySelector("#question");
const waiting = document.querySelector("#waiting");
const waitingCaption = document.querySelector("#waiting-caption");
const emptyState = document.querySelector("#empty-state");
const ytPlayer = document.querySelector("#yt-player");
const clipTitle = document.querySelector("#clip-title");
const categoryBadge = document.querySelector("#category");
const layerBadge = document.querySelector("#layer-badge");
const rangeBadge = document.querySelector("#range-badge");
const latencyEl = document.querySelector("#latency");
const reasonEl = document.querySelector("#reason");
const transcriptEl = document.querySelector("#transcript");
const metaLine = document.querySelector("#meta-line");
const replayBtn = document.querySelector("#replay-btn");
const sourceLink = document.querySelector("#source-link");

let currentClip = null;
let waitingTimer = null;
let waitIndex = 0;

const waitMessages = [
  "Aşama 1: Ön-filtre ve anahtar kelimeler taranıyor",
  "Aşama 2: Katalogdaki klip aralığı seçiliyor",
  "Doğru zaman aralığı hazırlanıyor",
];

function formatTime(totalSeconds) {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function buildEmbedUrl(clip) {
  return `https://www.youtube.com/embed/${encodeURIComponent(clip.video_id)}?start=${clip.start_s}&end=${clip.end_s}&autoplay=1&rel=0`;
}

function beginWaiting() {
  emptyState.hidden = true;
  ytPlayer.hidden = true;
  waiting.hidden = false;
  waitingCaption.textContent = waitMessages[waitIndex % waitMessages.length];
  waitIndex += 1;
  waitingTimer = window.setInterval(() => {
    waitingCaption.textContent = waitMessages[waitIndex % waitMessages.length];
    waitIndex += 1;
  }, 650);
}

function stopWaiting() {
  if (waitingTimer !== null) window.clearInterval(waitingTimer);
  waitingTimer = null;
  waiting.hidden = true;
}

function renderClip(payload) {
  const { decision, clip, usage } = payload;
  currentClip = clip;

  const duration = clip.end_s - clip.start_s;
  clipTitle.textContent = clip.title;
  categoryBadge.textContent = decision.category.toLocaleUpperCase("tr-TR");
  layerBadge.textContent = `KATMAN: ${decision.layer.toUpperCase()}`;
  layerBadge.dataset.layer = decision.layer;
  layerBadge.hidden = false;

  rangeBadge.textContent = `${formatTime(clip.start_s)} – ${formatTime(clip.end_s)} (${duration} sn)`;
  rangeBadge.hidden = false;

  latencyEl.textContent = `· ${decision.latency_ms} ms`;
  reasonEl.textContent = decision.reason;
  transcriptEl.textContent = clip.transcript;

  const costText = usage && usage.cost_usd > 0 ? ` · Maliyet ~$${usage.cost_usd.toFixed(6)}` : " · Maliyet $0.00";
  metaLine.textContent =
    `clip_id: ${decision.clip_id} · Katman: ${decision.layer} · Güven: %${Math.round(decision.confidence * 100)} · Gecikme: ${decision.latency_ms} ms · Kanal: ${clip.channel}${costText}${decision.fallback ? " · Güvenli fallback" : ""}`;

  sourceLink.href = clip.source_url;
  sourceLink.textContent = `${clip.channel} · YouTube ↗`;
  sourceLink.setAttribute("aria-disabled", "false");
  replayBtn.disabled = false;

  emptyState.hidden = true;
  ytPlayer.src = buildEmbedUrl(clip);
  ytPlayer.hidden = false;
}

async function ask(query) {
  replayBtn.disabled = true;
  clipTitle.textContent = "Doğru klip aranıyor…";
  reasonEl.textContent = "Karar motoru soruyu katalogdaki kliplerle eşleştiriyor.";
  latencyEl.textContent = "";
  beginWaiting();
  try {
    const response = await fetch("/api/route", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ query }),
    });
    const body = await response.json();
    if (!response.ok) throw new Error(body.error || "Soru yönlendirilemedi.");
    renderClip(body);
  } catch (error) {
    clipTitle.textContent = "Bağlantı kurulamadı";
    reasonEl.textContent = error.message;
    emptyState.hidden = false;
  } finally {
    stopWaiting();
  }
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  ask(input.value);
});

document.querySelectorAll("[data-question]").forEach((button) => {
  button.addEventListener("click", () => {
    input.value = button.dataset.question;
    ask(input.value);
  });
});

replayBtn.addEventListener("click", () => {
  if (!currentClip) return;
  ytPlayer.src = buildEmbedUrl(currentClip);
});
