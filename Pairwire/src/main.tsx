import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  Activity,
  ArrowUpRight,
  Cable,
  CornerDownLeft,
  LogOut,
  MessagesSquare,
  Radio,
  Send,
  Users,
} from "lucide-react";
import "@fontsource/dm-sans/400.css";
import "@fontsource/dm-sans/600.css";
import "@fontsource/dm-sans/700.css";
import "@fontsource/space-mono/400.css";
import "./style.css";

type Phase = "joining" | "waiting" | "live" | "ended";
type Entry = { own: boolean; body: string; time: string };
type Packet =
  | { type: "seat"; id: number }
  | { type: "live" }
  | { type: "ended"; reason: string }
  | { type: "message" | "sent"; body: string };
function Handset({ second = false }: { second?: boolean }) {
  return (
    <div className={"handset " + (second ? "second" : "first")}>
      <i className="antenna" />
      <i className="knob" />
      <div className="radio-face">
        <div className="screen">
          <b />
          <b />
          <b />
        </div>
        <div className="grille" />
        <div className="buttons">
          <i />
          <i />
        </div>
      </div>
    </div>
  );
}
function App() {
  const [phase, setPhase] = useState<Phase>("joining");
  const [seat, setSeat] = useState<number | null>(null);
  const [reason, setReason] = useState("");
  const [entries, setEntries] = useState<Entry[]>([]);
  const [draft, setDraft] = useState("");
  const [attempt, setAttempt] = useState(0);
  const socket = useRef<WebSocket | null>(null);
  const log = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const ws = new WebSocket("ws://" + location.host + "/chat");
    socket.current = ws;
    ws.onmessage = (e) => {
      const p: Packet = JSON.parse(e.data);
      if (p.type === "seat") {
        setSeat(p.id);
        setPhase("waiting");
      } else if (p.type === "live") setPhase("live");
      else if (p.type === "ended") {
        setReason(p.reason);
        setPhase("ended");
      } else
        setEntries((list) => [
          ...list,
          {
            own: p.type === "sent",
            body: p.body,
            time: new Date().toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            }),
          },
        ]);
    };
    ws.onclose = () => {
      setPhase("ended");
      setReason((s) => s || "Connection closed.");
    };
    return () => {
      ws.onmessage = null;
      ws.onclose = null;
      ws.close();
    };
  }, [attempt]);
  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [entries.length]);
  const live = phase === "live";
  const count = live ? 2 : phase === "waiting" ? 1 : 0;
  const state = live
    ? "On air"
    : phase === "waiting"
      ? "Standby"
      : phase === "joining"
        ? "Connecting"
        : "Offline";
  function rejoin() {
    setPhase("joining");
    setSeat(null);
    setReason("");
    setDraft("");
    setEntries([]);
    setAttempt((a) => a + 1);
  }
  function openPeer() {
    window.open(location.href, "_blank", "noopener");
  }
  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!live || !draft.trim() || socket.current?.readyState !== WebSocket.OPEN)
      return;
    socket.current.send(draft.trim());
    setDraft("");
  }
  return (
    <div className="shell">
      <header className="mast">
        <div className="brand">
          <span className="brand-icon">
            <MessagesSquare size={23} />
          </span>
          Pairwire<span className="brand-dot">.</span>
        </div>
        <span className="mast-label">
          <i /> Local workspace
        </span>
      </header>
      <main>
        <div className="intro">
          <div className="kicker">
            <span /> TWO-CLIENT MESSENGER
          </div>
          <h1>
            Chat room<span>.</span>
          </h1>
        </div>
        <div className="layout">
          <aside>
            <div className="poster" aria-hidden="true">
              <span className="poster-label">PAIRWIRE / RADIO CLUB</span>
              <div className="orbit" />
              <Handset />
              <Handset second />
              <div className="poster-foot">
                <b>PW—02</b>
                <span>↗</span>
              </div>
            </div>
            <section className="panel seats">
              <div className="section-title">
                <Users size={17} />
                <h2>Participants</h2>
                <small>{count}/2</small>
              </div>
              {[1, 2].map((n) => {
                const here = live || (phase === "waiting" && n === seat);
                return (
                  <div className="seat" key={n}>
                    <span className={"avatar a" + n}>{"0" + n}</span>
                    <div>
                      <strong>
                        Client {n}
                        {seat === n && <em>You</em>}
                      </strong>
                      <small>
                        <i className={here ? "online" : ""} />
                        {here ? "Connected" : "Offline"}
                      </small>
                    </div>
                  </div>
                );
              })}
            </section>
          </aside>
          <section className="chat panel">
            <div className="chathead">
              <span className="channel-icon">
                <Radio />
              </span>
              <div>
                <h2>Room 01</h2>
                <small>Direct channel</small>
              </div>
              <span
                className={"status " + (live ? "active" : "")}
                role="status"
              >
                <i />
                {state}
              </span>
            </div>
            <div
              className="feed"
              ref={log}
              role="log"
              aria-label="Conversation"
            >
              <div className="date">
                <span />
                Session messages
                <span />
              </div>
              {entries.length === 0 && (
                <div className="empty">
                  <div className="dial">
                    <Radio size={32} />
                  </div>
                  <h3>
                    {live
                      ? "You’re both on air."
                      : phase === "waiting"
                        ? "Waiting for a peer."
                        : phase === "joining"
                          ? "Tuning in…"
                          : "Session closed."}
                  </h3>
                  <p>
                    {live
                      ? "Send the first message to Client " +
                        (seat === 1 ? 2 : 1) +
                        "."
                      : phase === "waiting"
                        ? "Open a second client to start chatting."
                        : phase === "joining"
                          ? "Connecting to the relay."
                          : reason}
                  </p>
                  {phase === "waiting" && (
                    <button className="secondary" onClick={openPeer}>
                      Open second client <ArrowUpRight size={15} />
                    </button>
                  )}
                </div>
              )}
              {entries.map((m, i) => (
                <div key={i} className={"message " + (m.own ? "own" : "")}>
                  <small>
                    {m.own ? "You" : "Client " + (seat === 1 ? 2 : 1)} ·{" "}
                    {m.time}
                  </small>
                  <div>{m.body}</div>
                </div>
              ))}
              {phase === "ended" && (
                <div className="ended">
                  {entries.length > 0 && <p>{reason}</p>}
                  <button className="secondary" onClick={rejoin}>
                    Rejoin room
                  </button>
                </div>
              )}
            </div>
            <form onSubmit={submit}>
              <div className="compose">
                <input
                  aria-label="Message"
                  maxLength={2000}
                  placeholder="Write a message…"
                  value={draft}
                  disabled={!live}
                  onChange={(e) => setDraft(e.target.value)}
                />
                <button
                  disabled={!live || !draft.trim()}
                  aria-label="Send message"
                >
                  <Send size={17} /> Send
                </button>
              </div>
              <div className="form-foot">
                <span>
                  <CornerDownLeft size={12} /> Enter to send
                </span>
                {(live || phase === "waiting") && (
                  <button
                    type="button"
                    onClick={() => {
                      setReason("You left the room.");
                      socket.current?.close();
                    }}
                  >
                    <LogOut size={13} /> Leave room
                  </button>
                )}
              </div>
            </form>
          </section>
        </div>
        <footer>
          <span>
            <Cable size={15} /> TCP relay
          </span>
          <span>
            <Activity size={15} /> 127.0.0.1 : 1234
          </span>
        </footer>
      </main>
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
