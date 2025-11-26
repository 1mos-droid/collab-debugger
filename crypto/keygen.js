const nacl = require("tweetnacl");
const util = require("tweetnacl-util");

function generateKeys() {
    const kp = nacl.box.keyPair();
    return {
        publicKey: util.encodeBase64(kp.publicKey),
        secretKey: util.encodeBase64(kp.secretKey)
    };
}

module.exports = { generateKeys };
