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

  function background(color) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="144" height="144" viewBox="0 0 144 144"><rect width="144" height="144" rx="22" fill="${color}"/><rect x="12" y="12" width="120" height="120" rx="15" fill="none" stroke="#ffffff" stroke-opacity="0.5" stroke-width="4"/></svg>`;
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
      const { action, deviceId } = item;
      const command = commands.get(action);
      let title = command ? titles.get(command) : "PROGRAM";
      let color = "#172b4d";
      const slide = slideNumber(action, deviceId);
      if (slotNumber(action) != null) {
        const entry = slide != null && status?.slides?.[slide - 1];
        title = entry ? `${slide}\n${String(entry.title).slice(0, 28)}` : "—";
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
      const signature = `${title}|${color}`;
      if (lastRendered.get(context) !== signature) {
        lastRendered.set(context, signature);
        send("setTitle", context, { title, target: 0 });
        send("setImage", context, { image: background(color), target: 0 });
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
      visible.set(message.context, { action: message.action, deviceId: message.device });
      await updateStatus();
    } else if (message.event === "willDisappear") {
      visible.delete(message.context);
      lastRendered.delete(message.context);
    } else if (message.event === "keyDown") {
      const deviceId = message.device;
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
          send("showOk", message.context);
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
        send("showOk", message.context);
      } catch {
        send("showAlert", message.context);
      }
      await updateStatus();
    }
  });
}
