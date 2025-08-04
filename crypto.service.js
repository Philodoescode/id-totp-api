const crypto = require('crypto');

// Load secrets from environment variables
const masterKey = Buffer.from(process.env.MASTER_ENCRYPTION_KEY, 'hex');
const nidPepper = process.env.NID_PEPPER;

if (!nidPepper) {
    throw new Error('NID_PEPPER is not defined in environment variables.');
}

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 12; // GCM standard IV length is 12 bytes
const AUTH_TAG_LENGTH = 16; // GCM standard auth tag length is 16 bytes

/**
 * Creates a deterministic, pseudonymous hash of a National ID for database lookups.
 * Uses HMAC-SHA256 with a system-wide pepper.
 * @param {string} nid - The plaintext National ID.
 * @returns {string} - The resulting HMAC hash as a hex string.
 */
function createNidLookupHash(nid) {
    return crypto
        .createHmac('sha256', nidPepper)
        .update(nid)
        .digest('hex');
}

/**
 * Encrypts a TOTP secret using AES-256-GCM.
 * @param {string} text - The plaintext TOTP secret.
 * @returns {Buffer} - A single buffer containing [iv | authTag | ciphertext].
 */
function encryptSecret(text) {
    const iv = crypto.randomBytes(IV_LENGTH);
    const cipher = crypto.createCipheriv(ALGORITHM, masterKey, iv);
    const encrypted = Buffer.concat([cipher.update(text, 'utf8'), cipher.final()]);
    const authTag = cipher.getAuthTag();
    return Buffer.concat([iv, authTag, encrypted]);
}

/**
 * Decrypts a TOTP secret encrypted with AES-256-GCM.
 * @param {Buffer} encryptedBuffer - The buffer from the database.
 * @returns {string} - The decrypted plaintext TOTP secret.
 */
function decryptSecret(encryptedBuffer) {
    const iv = encryptedBuffer.slice(0, IV_LENGTH);
    const authTag = encryptedBuffer.slice(IV_LENGTH, IV_LENGTH + AUTH_TAG_LENGTH);
    const encrypted = encryptedBuffer.slice(IV_LENGTH + AUTH_TAG_LENGTH);

    const decipher = crypto.createDecipheriv(ALGORITHM, masterKey, iv);
    decipher.setAuthTag(authTag);

    const decrypted = Buffer.concat([decipher.update(encrypted, 'binary'), decipher.final()]);
    return decrypted.toString('utf8');
}


module.exports = {
    createNidLookupHash,
    encryptSecret,
    decryptSecret,
};