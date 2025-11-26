const nacl = require("tweetnacl");
const util = require("tweetnacl-util");

function deriveSharedSecret(secretKey, peerPublicKey) {
    const sk = util.decodeBase64(secretKey);
    const pk = util.decodeBase64(peerPublicKey);
    const shared = nacl.box.before(pk, sk);
    return util.encodeBase64(shared);
}

function encryptMessage(sharedSecret, plaintext) {
    const secret = util.decodeBase64(sharedSecret);
    const nonce = nacl.randomBytes(24);
    const messageUint8 = util.decodeUTF8(plaintext);
    const encrypted = nacl.box.after(messageUint8, nonce, secret);

    return {
        nonce: util.encodeBase64(nonce),
        data: util.encodeBase64(encrypted)
    };
}

function decryptMessage(sharedSecret, packet) {
    const secret = util.decodeBase64(sharedSecret);
    const nonce = util.decodeBase64(packet.nonce);
    const data = util.decodeBase64(packet.data);

    const decrypted = nacl.box.open.after(data, nonce, secret);
    if (!decrypted) return null;

    return util.encodeUTF8(decrypted);
}

module.exports = { deriveSharedSecret, encryptMessage, decryptMessage };
