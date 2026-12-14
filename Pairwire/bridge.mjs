import express from "express";
import { createServer } from "node:http";
import { createConnection } from "node:net";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
import { WebSocketServer, WebSocket } from "ws";

const root = fileURLToPath(new URL(".", import.meta.url));
const app = express();
app.use(express.static(resolve(root, "dist")));
const http = createServer(app);
const web = new WebSocketServer({ noServer: true, maxPayload: 8192 });
http.on("upgrade", (request, socket, head) => {
  if (
    request.url !== "/chat" ||
    request.headers.origin !== "http://" + request.headers.host
  ) {
    socket.destroy();
    return;
  }
  web.handleUpgrade(request, socket, head, (ws) => web.emit("connection", ws));
});

let current;
function send(ws, packet) {
  if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(packet));
}
function end(room, reason) {
  if (room.ending) return;
  room.ending = true;
  for (const seat of room.seats) {
    send(seat.ws, { type: "ended", reason });
    seat.ws.close();
    seat.tcp?.destroy();
  }
  room.child.kill();
}
function startRoom() {
  const child = spawn(resolve(root, "bin/server"), [], {
    stdio: ["ignore", "pipe", "inherit"],
  });
  const room = { child, seats: [], listening: false, ending: false };
  current = room;
  child.stdout.once("data", () => {
    room.listening = true;
    room.seats.forEach((seat) => attach(room, seat));
  });
  child.stdout.resume();
  child.on("error", () =>
    end(room, "Could not start the C server. Run make first."),
  );
  child.on("close", () => {
    end(room, "C relay stopped. Check that TCP port 1234 is available.");
    if (current === room) current = undefined;
  });
  return room;
}
function attach(room, seat) {
  if (room.ending) return;
  const tcp = createConnection({ host: "127.0.0.1", port: 1234 });
  seat.tcp = tcp;
  tcp.setEncoding("utf8");
  tcp.on("connect", () => {
    seat.ready = true;
    if (room.seats.length === 2 && room.seats.every((s) => s.ready)) {
      for (const s of room.seats) send(s.ws, { type: "live" });
    }
  });
  let pending = "";
  tcp.on("data", (chunk) => {
    pending += chunk;
    let boundary;
    while ((boundary = pending.indexOf("\n")) >= 0) {
      const body = pending.slice(0, boundary);
      pending = pending.slice(boundary + 1);
      send(seat.ws, { type: "message", body });
    }
    if (pending.length > 8192) end(room, "Invalid relay frame.");
  });
  tcp.on("error", () => end(room, "Lost the TCP connection."));
  tcp.on("close", () => end(room, "The other client disconnected."));
}
web.on("connection", (ws) => {
  const room = current ?? startRoom();
  if (room.ending || room.seats.length === 2) {
    send(ws, {
      type: "ended",
      reason: room.ending
        ? "Room is resetting. Try again."
        : "Both seats are taken.",
    });
    ws.close();
    return;
  }
  const seat = { ws, ready: false };
  room.seats.push(seat);
  send(ws, { type: "seat", id: room.seats.length });
  if (room.listening) attach(room, seat);
  ws.on("close", () => end(room, "The other client left the room."));
  ws.on("error", () => end(room, "Connection interrupted."));
  ws.on("message", (raw, binary) => {
    if (
      room.ending ||
      room.seats.length !== 2 ||
      !room.seats.every((s) => s.ready)
    )
      return;
    const body = raw.toString();
    if (binary || !body.trim() || /[\r\n]/.test(body) || body.length > 2000)
      return;
    seat.tcp.write(body + "\n");
    send(ws, { type: "sent", body });
  });
});
process.on("exit", () => current?.child.kill());
for (const signal of ["SIGINT", "SIGTERM"])
  process.on(signal, () => process.exit());
http.listen(8080, "127.0.0.1", () =>
  console.log("Pairwire → http://127.0.0.1:8080"),
);
