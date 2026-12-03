"use strict";

// 鸟叫播放器（PWA 版）
// - 启动时把全部音频取回并用 Web Audio 解码到内存，点击即播、无延迟
// - 随机抽一段，避开同类别上一次播过的那段
// - 播放中再点任意按钮：立即停掉当前段，切到新段

let ctx = null;
const buffers = { short: [], long: [] };   // [{name, buffer}]
const lastIndex = { short: -1, long: -1 };
let currentSource = null;
let currentCategory = null;

const btnShort = document.getElementById("btnShort");
const btnLong = document.getElementById("btnLong");
const statusEl = document.getElementById("status");

function displayName(path) {
  return path.split("/").pop().replace(/\.mp3$/i, "");
}

function setStatus(text) {
  statusEl.textContent = text;
}

function idleStatus() {
  setStatus(`短音 ${buffers.short.length} 段 · 长音 ${buffers.long.length} 段`);
}

async function preload() {
  ctx = new (window.AudioContext || window.webkitAudioContext)();
  let files;
  try {
    files = await (await fetch("files.json")).json();
  } catch (e) {
    setStatus("音频清单加载失败，请检查网络后刷新");
    return;
  }
  const total = files.short.length + files.long.length;
  let done = 0;
  async function loadOne(category, path) {
    try {
      const data = await (await fetch(path)).arrayBuffer();
      const buffer = await ctx.decodeAudioData(data);
      buffers[category].push({ name: displayName(path), buffer });
    } catch (e) {
      // 单段失败跳过，不拖累其余
    }
    done += 1;
    setStatus(`加载中… ${done}/${total}`);
  }
  await Promise.all([
    ...files.short.map((p) => loadOne("short", p)),
    ...files.long.map((p) => loadOne("long", p)),
  ]);
  btnShort.disabled = buffers.short.length === 0;
  btnLong.disabled = buffers.long.length === 0;
  if (total > 0 && buffers.short.length + buffers.long.length === 0) {
    setStatus("音频解码失败，请刷新重试");
  } else {
    idleStatus();
  }
}

function stopCurrent() {
  if (currentSource) {
    try { currentSource.onended = null; currentSource.stop(); } catch (e) {}
    currentSource = null;
  }
  currentCategory = null;
  btnShort.classList.remove("playing");
  btnLong.classList.remove("playing");
}

async function playRandom(category) {
  const list = buffers[category];
  if (!list.length || !ctx) return;
  if (ctx.state === "suspended") {
    try { await ctx.resume(); } catch (e) {}
  }
  let idx = Math.floor(Math.random() * list.length);
  if (list.length > 1 && idx === lastIndex[category]) {
    idx = (idx + 1) % list.length;
  }
  lastIndex[category] = idx;

  stopCurrent();

  const source = ctx.createBufferSource();
  source.buffer = list[idx].buffer;
  source.connect(ctx.destination);
  source.onended = () => {
    if (source === currentSource) {
      currentSource = null;
      currentCategory = null;
      btnShort.classList.remove("playing");
      btnLong.classList.remove("playing");
      idleStatus();
    }
  };
  source.start(0);
  currentSource = source;
  currentCategory = category;
  (category === "short" ? btnShort : btnLong).classList.add("playing");
  setStatus(`正在播放：${list[idx].name}`);
}

btnShort.addEventListener("click", () => playRandom("short"));
btnLong.addEventListener("click", () => playRandom("long"));

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  });
}

preload();
