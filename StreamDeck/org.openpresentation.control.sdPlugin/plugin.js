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
    for (const [context, action] of visible) {
      const command = commands.get(action);
      let title = command ? titles.get(command) : "PROGRAM";
      if (action.endsWith(".status")) {
        title = status ? `LIVE ${status.liveIndex || "—"}\n${status.blackout ? "BLACK" : status.cleared ? "CLEAR" : status.mode}` : "OFFLINE";
      } else if (command === "blackout" && status?.blackout) {
        title = "BLACKOUT\nON";
      } else if (command === "clear" && status?.cleared) {
        title = "CLEAR\nON";
      }
      send("setTitle", context, { title, target: 0 });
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
      visible.set(message.context, message.action);
      await updateStatus();
    } else if (message.event === "willDisappear") {
      visible.delete(message.context);
    } else if (message.event === "keyDown") {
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
