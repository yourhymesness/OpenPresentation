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
let deviceInfo = [];
try { deviceInfo = JSON.parse(argumentsMap.get("-info") || "{}").devices || []; } catch { /* Unknown device */ }
if (!port || !uuid || !registration) {
  process.exitCode = 1;
} else {
  const socket = new WebSocket(`ws://127.0.0.1:${port}`);
  const visible = new Map();
  const pageByDevice = new Map();
  const lastRendered = new Map();
  const commands = new Map([
    ["org.openpresentation.control.next", "next"],
    ["org.openpresentation.control.previous", "previous"],
    ["org.openpresentation.control.take", "take"],
    ["org.openpresentation.control.blackout", "blackout"],
    ["org.openpresentation.control.clear", "clear"]
  ]);
  const titles = new Map([
    ["next", "NEXT"], ["previous", "PREV"], ["take", "TAKE"],
    ["blackout", "BLACKOUT"], ["clear", "CLEAR"]
  ]);

  function send(event, context, payload = {}) {
    if (socket.readyState === WebSocket.OPEN) {
      socket.send(JSON.stringify({ event, context, payload }));
    }
  }

  function pageSize(deviceId) {
    const device = deviceInfo.find((item) => item.id === deviceId);
    const count = (device?.size?.columns || 3) * (device?.size?.rows || 5);
    // Half the keys can be slides; the rest remain available for transport,
    // emergency controls, and status on devices from Mini through XL.
    return Math.min(16, Math.max(2, Math.floor(count / 2)));
  }

  function slotNumber(action) {
    const match = action?.match(/\.slot(\d+)$/);
    return match ? Number(match[1]) : null;
  }

  function slideNumber(action, deviceId) {
    const slot = slotNumber(action);
    if (slot == null || slot > pageSize(deviceId)) return null;
    return (pageByDevice.get(deviceId) || 0) * pageSize(deviceId) + slot;
  }

  function artwork(color, action, title, pulse = false) {
    const suffix = action.split(".").pop();
    const icon = {
      next: '<path d="M44 38v68M62 42l40 30-40 30z"/>',
      previous: '<path d="M100 38v68M82 42L42 72l40 30z"/>',
      take: '<path d="M49 34l57 38-57 38z"/>',
      blackout: '<circle cx="72" cy="72" r="34"/><path d="M48 96l48-48"/>',
      clear: '<path d="M40 88l42-48 30 25-40 42H55zM76 104h37"/>',
      status: '<rect x="32" y="40" width="80" height="57" rx="7"/><path d="M55 111h34M72 98v13"/>',
      pageprevious: '<path d="M85 39L51 72l34 33"/>',
      pagenext: '<path d="M59 39l34 33-34 33"/>',
      slide: '<rect x="33" y="39" width="78" height="61" rx="6"/><path d="M45 55h54M45 70h42M45 84h30"/>'
    }[suffix] || '<rect x="33" y="39" width="78" height="61" rx="6"/><path d="M45 55h54M45 70h42M45 84h30"/>';
    const ring = pulse ? '<rect x="6" y="6" width="132" height="132" rx="19" fill="none" stroke="#fff" stroke-width="4" opacity="0.8"/>' : '';
    const escapeXML = (value) => String(value).replace(/[&<>"']/g, (char) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[char]);
    const lines = title.split("\n").slice(0, 2).map((line) => escapeXML(line.slice(0, 15)));
    const labels = lines.map((line, index) => `<text x="72" y="${lines.length === 1 ? 124 : 111 + index * 18}" text-anchor="middle" font-family="-apple-system,Arial,sans-serif" font-size="${line.length > 12 ? 13 : 16}" font-weight="700" fill="#fff">${line}</text>`).join("");
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="144" height="144" viewBox="0 0 144 144"><defs><linearGradient id="g" x2="1" y2="1"><stop stop-color="${color}"/><stop offset="1" stop-color="#07121e"/></linearGradient></defs><rect width="144" height="144" rx="22" fill="url(#g)"/><rect x="8" y="8" width="128" height="128" rx="17" fill="none" stroke="#ffffff" stroke-opacity="0.23" stroke-width="2"/>${ring}<g transform="translate(23 -6) scale(0.68)" fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round" stroke-linejoin="round">${icon}</g>${labels}</svg>`;
    return `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;
  }

  function token() {
    try {
      return execFileSync("/usr/bin/defaults", ["read", "org.openpresentation.prototype.v015",
        "localShowControlToken"], { encoding: "utf8", timeout: 1200 }).trim();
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
    if (!visible.size) return;
    let status;
    try { status = await request("GET", "status"); } catch { status = null; }
    for (const [context, item] of visible) {
      const { action, deviceId, settings } = item;
      const command = commands.get(action);
      let title = command ? titles.get(command) : "PROGRAM";
      let color = "#172b4d";
      const slide = slideNumber(action, deviceId);
      if (action.endsWith(".slide")) {
        const entry = status?.slides?.find((value) => value.id === settings?.slideID);
        title = entry ? `${entry.number}\n${String(entry.title).slice(0, 15)}` : "CHOOSE\nSLIDE";
        if (entry && entry.number === status.liveIndex) color = "#18794e";
        else if (entry && entry.number === status.selectedIndex) color = "#af741e";
      } else if (slotNumber(action) != null) {
        const entry = slide != null && status?.slides?.[slide - 1];
        title = entry ? `${slide}\n${String(entry.title).slice(0, 15)}` : "—";
        if (entry && slide === status.liveIndex) color = "#18794e";
        else if (entry && slide === status.selectedIndex) color = "#af741e";
      } else if (action.endsWith(".pageprevious")) {
        title = `◀ PAGE\n${(pageByDevice.get(deviceId) || 0) + 1}`;
      } else if (action.endsWith(".pagenext")) {
        title = `PAGE ▶\n${(pageByDevice.get(deviceId) || 0) + 1}`;
      }
      if (action.endsWith(".status")) {
        title = status ? `LIVE ${status.liveIndex || "—"}\n${status.blackout ? "BLACK" : status.cleared ? "CLEAR" : status.mode}` : "OFFLINE";
      } else if (command === "blackout" && status?.blackout) {
        title = "BLACKOUT\nON";
        color = "#a02b33";
      } else if (command === "clear" && status?.cleared) {
        title = "CLEAR\nON";
        color = "#a02b33";
      }
      const pulse = (command === "blackout" && status?.blackout) && Math.floor(Date.now() / 850) % 2 === 0;
      const signature = `${title}|${color}|${pulse}`;
      if (lastRendered.get(context) !== signature) {
        lastRendered.set(context, signature);
        // Stream Deck's native title overlaps custom icons. Draw the label into
        // the SVG with reserved space, and explicitly clear the native title.
        send("setTitle", context, { title: "", target: 0 });
        send("setImage", context, { image: artwork(color, action, title, pulse), target: 0 });
      }
    }
  }

  socket.addEventListener("open", () => {
    socket.send(JSON.stringify({ event: registration, uuid }));
    setInterval(() => { void updateStatus(); }, 1300);
  });

  socket.addEventListener("message", async (event) => {
    let message;
    try { message = JSON.parse(String(event.data)); } catch { return; }
    if (message.event === "willAppear") {
      visible.set(message.context, { action: message.action, deviceId: message.device,
                                     settings: message.payload?.settings || {} });
      await updateStatus();
    } else if (message.event === "willDisappear") {
      visible.delete(message.context);
      lastRendered.delete(message.context);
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
      const deviceId = message.device;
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
      if (message.action.endsWith(".pagenext") || message.action.endsWith(".pageprevious")) {
        try {
          const direction = message.action.endsWith(".pagenext") ? 1 : -1;
          const oldPage = pageByDevice.get(deviceId) || 0;
          const maxPage = Math.max(0, Math.ceil((await request("GET", "status")).slideCount / pageSize(deviceId)) - 1);
          pageByDevice.set(deviceId, Math.min(maxPage, Math.max(0, oldPage + direction)));
        } catch {
          send("showAlert", message.context);
        }
        await updateStatus();
        return;
      }
      const slide = slideNumber(message.action, deviceId);
      if (slotNumber(message.action) != null) {
        if (slide == null) return;
        try {
          await request("POST", `command/slide/${slide}`);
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
