# Pairwire

A two-person chat room built on a C TCP server. Open two browser tabs, send a message from either one, and watch it appear in the other. The original terminal clients are included too.

## Run locally

Use Linux or WSL2 with a C compiler, GNU Make, Node.js 22.12 or newer, and npm. On Arch Linux, you can install the prerequisites with `sudo pacman -S --needed base-devel nodejs npm`.

From the extracted project directory, run the following commands.

```sh
make
npm ci
npm run build
npm start
```

1. Open **http://127.0.0.1:8080** in your browser. The first tab takes the Client 1 seat.
2. Select **Open second client**. The new tab takes Client 2, and both tabs show **On air**.
3. Type in either tab and press **Enter** or **Send**. Try replying from the other tab.
4. Select **Leave room** to end the session for both clients. Select **Rejoin room** in each tab to start again.

The bridge starts the C server for each browser session. Keep TCP port 1234 free before starting a chat. Both services listen on the local machine. A third tab sees a room-full message. Refreshing or closing an active tab ends the pair’s session. Messages stay in tab memory and disappear when you refresh or rejoin.

## How a message travels

| Stage | What happens |
| --- | --- |
| Sender’s browser | React sends the text through a WebSocket to the Node.js bridge on port 8080. |
| Bridge to C | The bridge gives each tab its own TCP socket. It writes the text and a newline to that socket. |
| C relay | The original server uses `poll()` to watch both sockets. It reads bytes from one and forwards them to the other. |
| Recipient’s browser | The bridge buffers TCP chunks until a complete line arrives, then sends one WebSocket event to the receiving tab. |

A browser message can span several 1,024-byte reads. Newline framing lets the receiver display it as one bubble. The composer accepts single-line messages up to 2,000 UTF-16 code units. Your outgoing bubble appears when the bridge accepts the message.

## Run the original CLI version

Stop the web bridge with **Ctrl+C** and run `make`. Open three terminals in the project directory and start the programs in this order.

| Terminal | Command |
| --- | --- |
| Server | `./bin/server` |
| Client 1 | `./bin/client1` |
| Client 2 | `./bin/client2` |

Type a line and press Enter. End either client with Ctrl+C. Restart the server and both clients for another CLI session.

## Project layout

| Path | Purpose |
| --- | --- |
| `native/` | The uploaded C server and both CLI clients. The server flushes its startup message so the bridge knows when it can connect. |
| `bridge.mjs` | Serves the frontend, manages the two seats, and connects each WebSocket to the TCP relay. |
| `src/main.tsx` | React and TypeScript interface, participant status, message composer, and session controls. |
| `src/style.css` | Responsive layouts, chat bubbles, and the CSS walkie-talkie illustration. |
| `index.html` | HTML entry point. |
| `Makefile` | Builds all three C programs into `bin/`. |

## Visual design

The radio illustration and Send button use mustard gold `#F4BE38`. Lemon `#EDDA5E` marks Client 1. Leaf green `#71951E` shows a live connection, and dark olive `#587529` accents channel details. [View the Color Hunt palette](https://colorhunt.co/palette/f4be38edda5e71951e587529).

## Troubleshooting

- **The room stays on standby.** Open a second tab at the same address. If the browser blocks the new tab, open the URL manually.
- **The C relay stops as you join.** Check for a CLI server already using port 1234 and confirm that `make` built `bin/server`.
- **The web page shows “Cannot GET /”.** Run `npm run build` to generate the frontend. Repeat this command after editing React or CSS, then refresh the page.
- **Port 8080 is in use.** Stop the previous Pairwire bridge or the application using that port, then run `npm start` again.
