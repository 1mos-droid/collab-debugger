// client.js
// Node client with REAL end-to-end encryption (X25519 + AES-GCM)

const { io } = require("socket.io-client");
const crypto = require("crypto").webcrypto;

const SERVER_URL = "http://192.168.0.100:3000"; // <-- CHANGE TO YOUR LAN IP

const socket = io(SERVER_URL, { transports: ["websocket"] });

let myKeyPair;
let sharedSecrets = {}; // id -> CryptoKey

// ---- Helpers ----
async function bufToBase64(buf) {
  return Buffer.from(buf).toString("base64");
}

async function base64ToBuf(b64) {
  return Buffer.from(b64, "base64");
}

// ---- Key Generation ----
async function generateKeys() {
  myKeyPair = await crypto.subtle.generateKey(
    {
      name: "ECDH",
      namedCurve: "X25519",
    },
    true,
    ["deriveKey"]
  );

  const pub = await crypto.subtle.exportKey("raw", myKeyPair.publicKey);
  return bufToBase64(pub);
}

// ---- Shared Key ----
async function deriveAES(otherPublicKeyBase64) {
  const otherPubRaw = await base64ToBuf(otherPublicKeyBase64);

  const otherPubKey = await crypto.subtle.importKey(
    "raw",
    otherPubRaw,
    { name: "ECDH", namedCurve: "X25519" },
    false,
    []
  );

  return await crypto.subtle.deriveKey(
    {
      name: "ECDH",
      public: otherPubKey,
    },
    myKeyPair.privateKey,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  );
}

// ---- Encryption ----
async function encryptMessage(key, text) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encoded = new TextEncoder().encode(text);

  const ciphertext = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    encoded
  );

  return {
    iv: await bufToBase64(iv),
    data: await bufToBase64(ciphertext),
  };
}

// ---- Decryption ----
async function decryptMessage(key, payload) {
  const iv = base64ToBuf(payload.iv);
  const data = base64ToBuf(payload.data);

  const decrypted = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv },
    key,
    data
  );

  return new TextDecoder().decode(decrypted);
}

// ------------------------
// CONNECT
// ------------------------
(async () => {
  const pubKey = await generateKeys();
  socket.emit("publicKey", pubKey);
})();

// Receive full key list when joining
socket.on("allPublicKeys", async (clients) => {
  for (const [id, pub] of Object.entries(clients)) {
    if (id === socket.id) continue;
    sharedSecrets[id] = await deriveAES(pub);
  }

  console.log("Connected & keys exchanged.");
});

// New user joined
socket.on("newPublicKey", async ({ id, publicKey }) => {
  sharedSecrets[id] = await deriveAES(publicKey);
  console.log("New client joined:", id);
});

// Receive encrypted messages
socket.on("encryptedMessage", async (msg) => {
  const key = sharedSecrets[msg.from];
  if (!key) return;

  const plain = await decryptMessage(key, msg.payload);
  console.log(`[${msg.from}] → ${plain}`);
});

// ------------------------
// Send Message from Terminal
// ------------------------
const readline = require("readline").createInterface({
  input: process.stdin,
  output: process.stdout,
});

function ask() {
  readline.question("> ", async (text) => {
    for (const [id, key] of Object.entries(sharedSecrets)) {
      const encrypted = await encryptMessage(key, text);

      socket.emit("encryptedMessage", {
        from: socket.id,
        to: id,
        payload: encrypted,
      });
    }
    ask();
  });
}

ask();
