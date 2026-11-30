// OpenPresentation Stream Deck companion (Node.js 24, Stream Deck SDK v2).
// Deliberately connects only to the local Mac's opt-in control endpoint.
import { execFileSync } from "node:child_process";

const argumentsMap = new Map();
for (let index = 2; index < process.argv.length - 1; index += 1) {
  if (process.argv[index].startsWith("-")) {
    argumentsMap.set(process.argv[index], process.argv[index + 1]);
    index += 1;
  }
}

const port = argumentsMap.get("-port");
const uuid = argumentsMap.get("-pluginUUID");
const registration = argumentsMap.get("-registerEvent");
if (!port || !uuid || !registration) {
  process.exitCode = 1;
} else {
  const socket = new WebSocket(`ws://127.0.0.1:${port}`);
  const visible = new Map();
  const lastRendered = new Map();
  const heldPeaks = new Map();
  const shownLevels = new Map();
  const commands = new Map([
    ["org.openpresentation.control.next", "next"],
    ["org.openpresentation.control.previous", "previous"],
    ["org.openpresentation.control.blackout", "blackout"],
    ["org.openpresentation.control.clear", "clear"],
    ["org.openpresentation.control.volumeup", "volumeup"],
    ["org.openpresentation.control.volumedown", "volumedown"],
    ["org.openpresentation.control.mute", "mute"],
    ["org.openpresentation.control.auto", "auto"],
    ["org.openpresentation.control.loop", "loop"]
  ]);
  const titles = new Map([
    ["next", "NEXT"], ["previous", "PREV"],
    ["blackout", "BLACKOUT"], ["clear", "CLEAR"],
    ["volumeup", "VOL UP"], ["volumedown", "VOL DOWN"],
    ["mute", "MUTE"], ["auto", "AUTO"], ["loop", "LOOP"]
  ]);

  function send(event, context, payload = {}) {
    if (socket.readyState === WebSocket.OPEN) {
      socket.send(JSON.stringify({ event, context, payload }));
    }
  }

  function artwork(color, action, title, pulse = false, countdownSeconds = null) {
    const suffix = action.split(".").pop();
    const icon = {
      next: '<path d="M44 38v68M62 42l40 30-40 30z"/>',
      previous: '<path d="M100 38v68M82 42L42 72l40 30z"/>',
      blackout: '<circle cx="72" cy="72" r="34"/><path d="M48 96l48-48"/>',
      clear: '<path d="M40 88l42-48 30 25-40 42H55zM76 104h37"/>',
      status: '<rect x="32" y="40" width="80" height="57" rx="7"/><path d="M55 111h34M72 98v13"/>',
      volumeup: '<path d="M32 62h22l24-20v60L54 82H32zM94 52v30M80 67h29"/>',
      volumedown: '<path d="M32 62h22l24-20v60L54 82H32zM87 67h25"/>',
      mute: '<path d="M32 62h22l24-20v60L54 82H32zM93 54l22 26m0-26L93 80"/>',
      auto: '<circle cx="72" cy="72" r="38"/><path d="M72 46v28l18 11"/>',
      loop: '<path d="M107 56l-13-13-13 13M94 43H53a21 21 0 0 0-21 21v5M37 89l13 13 13-13m-13 13h41a21 21 0 0 0 21-21v-5"/>',
      slide: '<rect x="33" y="39" width="78" height="61" rx="6"/><path d="M45 55h54M45 70h42M45 84h30"/>'
    }[suffix] || '<rect x="33" y="39" width="78" height="61" rx="6"/><path d="M45 55h54M45 70h42M45 84h30"/>';
    const ring = pulse ? '<rect x="6" y="6" width="132" height="132" rx="19" fill="none" stroke="#fff" stroke-width="4" opacity="0.8"/>' : '';
    // When Auto is running, replace the clock graphic with a large numeric
    // countdown. No animated ring or duplicate time in the lower label.
    const autoCountdown = suffix === "auto" && countdownSeconds !== null;
    const countdown = autoCountdown
      ? `<text x="72" y="92" text-anchor="middle" font-family="-apple-system,Arial,sans-serif" font-size="${String(countdownSeconds).length > 3 ? 49 : 65}" font-weight="800" fill="#fff">${countdownSeconds}</text>`
      : "";
    const escapeXML = (value) => String(value).replace(/[&<>"']/g, (char) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[char]);
    const lines = (autoCountdown ? ["AUTO"] : title.split("\n").slice(0, 2))
      .map((line) => escapeXML(line.slice(0, 15)));
    const labels = lines.map((line, index) => `<text x="72" y="${lines.length === 1 ? 124 : 111 + index * 18}" text-anchor="middle" font-family="-apple-system,Arial,sans-serif" font-size="${line.length > 12 ? 13 : 16}" font-weight="700" fill="#fff">${line}</text>`).join("");
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="144" height="144" viewBox="0 0 144 144"><defs><linearGradient id="g" x2="1" y2="1"><stop stop-color="${color}"/><stop offset="1" stop-color="#07121e"/></linearGradient></defs><rect width="144" height="144" rx="22" fill="url(#g)"/><rect x="8" y="8" width="128" height="128" rx="17" fill="none" stroke="#ffffff" stroke-opacity="0.23" stroke-width="2"/>${ring}${countdown}${autoCountdown ? "" : `<g transform="translate(23 -6) scale(0.68)" fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round" stroke-linejoin="round">${icon}</g>`}${labels}</svg>`;
    return `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;
  }

  function meterArtwork(left, right, heldLeft, heldRight, offline = false) {
    const clamp = (level) => Math.max(0, Math.min(1, Number(level) || 0));
    const segments = (x, value, peak) => {
      const count = Math.ceil(clamp(value) * 15);
      const peakRow = Math.min(14, Math.max(0, Math.ceil(clamp(peak) * 15) - 1));
      let shapes = "";
      for (let row = 0; row < 15; row += 1) {
        const y = 104 - row * 6.3;
        const active = row < count;
        // Red begins only at -0.5 dBFS; yellow starts at -9 dBFS.
        const color = row >= 14 ? "#f43f5e" : row >= 10 ? "#facc15" : "#33df7a";
        shapes += `<rect x="${x}" y="${y.toFixed(1)}" width="27" height="4.5" rx="1" fill="${active ? color : "#203a42"}"/>`;
        if (peak > 0 && row === peakRow) shapes += `<rect x="${x}" y="${(y - 1).toFixed(1)}" width="27" height="1.5" fill="#ffffff"/>`;
      }
      return shapes;
    };
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="144" height="144" viewBox="0 0 144 144"><rect width="144" height="144" rx="22" fill="#081b27"/><rect x="8" y="8" width="128" height="128" rx="17" fill="none" stroke="#547a84" stroke-width="2"/>${segments(34, left, heldLeft)}${segments(83, right, heldRight)}<g fill="#e7f7f5" font-family="Arial,sans-serif" font-weight="700" text-anchor="middle"><text x="47" y="119" font-size="10">L</text><text x="96" y="119" font-size="10">R</text><text x="72" y="133" font-size="11">${offline ? "OFFLINE" : "MASTER · EST"}</text></g></svg>`;
    return `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;
  }

  let cachedToken = "";
  let tokenExpiration = 0;
  function token() {
    if (cachedToken && Date.now() < tokenExpiration) return cachedToken;
    try {
      cachedToken = execFileSync("/usr/bin/defaults", ["read", "org.openpresentation.prototype.v015",
        "localShowControlToken"], { encoding: "utf8", timeout: 1200 }).trim();
      tokenExpiration = Date.now() + 10000;
      return cachedToken;
    } catch {
      return "";
    }
  }

  async function request(method, route) {
    const accessToken = token();
    if (!accessToken) throw Error("Enable control in OpenPresentation Settings");
    const response = await fetch(`http://127.0.0.1:47392/v1/${route}`, {
      method,
      headers: { Authorization: `Bearer ${accessToken}` },
      signal: AbortSignal.timeout(1600)
    });
    if (!response.ok) throw Error(`OpenPresentation: HTTP ${response.status}`);
    return response.json();
  }

  async function updateStatus() {
    if (![...visible.values()].some(({action}) => !action.endsWith(".meter"))) return;
    let status;
    try { status = await request("GET", "status"); } catch { status = null; }
    for (const [context, item] of visible) {
      const { action, settings } = item;
      if (action.endsWith(".meter")) continue;
      const command = commands.get(action);
      let title = command ? titles.get(command) : "PROGRAM";
      let color = "#172b4d";
      let countdownSeconds = null;
      if (action.endsWith(".slide")) {
        const entry = status?.slides?.find((value) => value.id === settings?.slideID);
        title = entry ? `${entry.number}\n${String(entry.title).slice(0, 15)}` : "CHOOSE\nSLIDE";
        if (entry && entry.number === status.liveIndex) color = "#18794e";
        else if (entry && entry.number === status.selectedIndex) color = "#af741e";
      }
      if (action.endsWith(".status")) {
        title = status ? `LIVE ${status.liveIndex || "—"}\n${status.blackout ? "BLACK" : status.cleared ? "CLEAR" : status.mode}` : "OFFLINE";
      } else if (command === "blackout" && status?.blackout) {
        title = "BLACKOUT\nON";
        color = "#a02b33";
      } else if (command === "clear" && status?.cleared) {
        title = "CLEAR\nON";
        color = "#a02b33";
      } else if (command === "volumeup" || command === "volumedown") {
        title = `${command === "volumeup" ? "VOL +" : "VOL −"}\n${status ? Math.round(status.masterVolume * 100) + "%" : "OFFLINE"}`;
      } else if (command === "mute") {
        title = status?.masterMuted ? "MUTED\nON" : "MASTER\nMUTE";
        if (status?.masterMuted) color = "#a02b33";
      } else if (command === "loop") {
        title = status?.loopEnabled ? "LOOP\nON" : "LOOP\nOFF";
        if (status?.loopEnabled) color = "#18794e";
      } else if (command === "auto") {
        title = status?.autoEnabled ? "AUTO" : "AUTO\nOFF";
        if (status?.autoEnabled) {
          color = "#18794e";
          countdownSeconds = status.autoRemaining > 0 ? Math.ceil(status.autoRemaining) : "—";
        }
      }
      const pulse = (command === "blackout" && status?.blackout) && Math.floor(Date.now() / 850) % 2 === 0;
      const signature = `${title}|${color}|${pulse}|${countdownSeconds}`;
      if (lastRendered.get(context) !== signature) {
        lastRendered.set(context, signature);
        // Stream Deck's native title overlaps custom icons. Draw the label into
        // the SVG with reserved space, and explicitly clear the native title.
        send("setTitle", context, { title: "", target: 0 });
        send("setImage", context, { image: artwork(color, action, title, pulse, countdownSeconds), target: 0 });
      }
    }
  }

  let meterPolling = false;
  // Explicit dBFS LED thresholds. A linear -60..0 scale lit red around -8 dB,
  // which looked like clipping even during healthy program audio.
  const ledThresholdsDB = [-54, -48, -42, -36, -30, -26, -22, -18,
                           -15, -12, -9, -6, -4, -2, -0.5];
  function meterLEDLevel(amplitude) {
    if (!(amplitude > 0)) return 0;
    const db = 20 * Math.log10(amplitude);
    return ledThresholdsDB.filter((threshold) => db >= threshold).length / 15;
  }
  async function updateMeters() {
    if (meterPolling) return;
    const contexts = [...visible].filter(([, item]) => item.action.endsWith(".meter"));
    if (!contexts.length) return;
    meterPolling = true;
    let meter;
    try { meter = await request("GET", "meter"); } catch { meter = null; }
    for (const [context] of contexts) {
      const previousLevel = shownLevels.get(context) || {left:0,right:0};
      const follow = (previous, incoming) => Math.max(incoming, previous - 0.045);
      const left = meter ? follow(previousLevel.left, meterLEDLevel(meter.peakLeft)) : 0;
      const right = meter ? follow(previousLevel.right, meterLEDLevel(meter.peakRight)) : 0;
      shownLevels.set(context, {left,right});
      const previous = heldPeaks.get(context) || {left:0,right:0};
      const peak = {left:Math.max(left, previous.left - 0.012),
                    right:Math.max(right, previous.right - 0.012)};
      heldPeaks.set(context, peak);
      // Quantize changes to LED segments, avoiding redundant image transfers.
      const signature = [left, right, peak.left, peak.right].map(x => Math.ceil(x * 15)).join("|") + `|${!meter}`;
      if (lastRendered.get(context) !== signature) {
        lastRendered.set(context, signature);
        send("setTitle", context, {title:"",target:0});
        send("setImage", context, {image:meterArtwork(left,right,peak.left,peak.right,!meter),target:0});
      }
    }
    meterPolling = false;
  }

  socket.addEventListener("open", () => {
    socket.send(JSON.stringify({ event: registration, uuid }));
    setInterval(() => { void updateStatus(); }, 1000);
    setInterval(() => { void updateMeters(); }, 100);
  });

  socket.addEventListener("message", async (event) => {
    let message;
    try { message = JSON.parse(String(event.data)); } catch { return; }
    if (message.event === "willAppear") {
      visible.set(message.context, { action: message.action,
                                     settings: message.payload?.settings || {} });
      await updateStatus();
      await updateMeters();
    } else if (message.event === "willDisappear") {
      visible.delete(message.context);
      lastRendered.delete(message.context);
      heldPeaks.delete(message.context);
      shownLevels.delete(message.context);
    } else if (message.event === "didReceiveSettings") {
      const item = visible.get(message.context);
      if (item) item.settings = message.payload?.settings || {};
      lastRendered.delete(message.context);
      await updateStatus();
    } else if (message.event === "sendToPlugin" && message.payload?.type === "listSlides") {
      let slides = [];
      try { slides = (await request("GET", "status")).slides || []; } catch { /* Offline */ }
      if (socket.readyState === WebSocket.OPEN) {
        socket.send(JSON.stringify({event:"sendToPropertyInspector",action:message.action,
                                    context:message.context,payload:{slides}}));
      }
    } else if (message.event === "keyDown") {
      if (message.action.endsWith(".slide")) {
        const slideID = visible.get(message.context)?.settings?.slideID;
        if (!slideID) { send("showAlert", message.context); return; }
        try {
          await request("POST", `command/slide-id/${encodeURIComponent(slideID)}`);
        } catch {
          send("showAlert", message.context);
        }
        await updateStatus();
        return;
      }
      const command = commands.get(message.action);
      if (!command) return;
      try {
        await request("POST", `command/${command}`);
      } catch {
        send("showAlert", message.context);
      }
      await updateStatus();
    }
  });
}
