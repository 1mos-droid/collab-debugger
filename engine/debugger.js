const WebSocket = require("ws");
const http = require("http");
const EventEmitter = require("events");

class DebuggerEngine extends EventEmitter {
    constructor() {
        super();
        this.ws = null;
        this.msgId = 1;
        this.callbacks = {};
    }

    connect(port = 9229) {
        console.log("[ENGINE] Connecting to Node inspector...");

        // Use http.get instead of fetch()
        http.get(`http://127.0.0.1:${port}/json`, (res) => {
            let data = "";

            res.on("data", chunk => data += chunk);
            res.on("end", () => {
                try {
                    const json = JSON.parse(data);
                    const wsUrl = json[0].webSocketDebuggerUrl;

                    this.ws = new WebSocket(wsUrl);

                    this.ws.on("open", () => {
                        console.log("[ENGINE] Debugger connected.");
                        this.send("Debugger.enable");
                        this.send("Runtime.enable");
                        this.emit("connected");
                    });

                    this.ws.on("message", (msg) => {
                        const parsed = JSON.parse(msg);

                        // handle command callbacks
                        if (parsed.id && this.callbacks[parsed.id]) {
                            this.callbacks[parsed.id](parsed.result);
                            delete this.callbacks[parsed.id];
                        }

                        // handle pause events
                        if (parsed.method === "Debugger.paused") {
                            this.emit("paused", parsed.params);
                        }
                    });

                } catch (err) {
                    console.error("[ENGINE] Failed to parse inspector JSON:", err);
                }
            });
        }).on("error", (err) => {
            console.error("[ENGINE] HTTP error:", err.message);
        });
    }

    send(method, params = {}) {
        const id = this.msgId++;
        this.ws.send(JSON.stringify({ id, method, params }));
        return new Promise(resolve => {
            this.callbacks[id] = resolve;
        });
    }

    setBreakpoint(file, line) {
        return this.send("Debugger.setBreakpointByUrl", {
            lineNumber: line,
            url: file
        });
    }

    resume() {
        return this.send("Debugger.resume");
    }

    stepOver() {
        return this.send("Debugger.stepOver");
    }
}

module.exports = DebuggerEngine;
