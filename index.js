// index.js

require('dotenv').config();
const express = require('express');
const { PrismaClient } = require('@prisma/client');
const cors = require('cors');
const speakeasy = require('speakeasy');
const QRCode = require('qrcode');
const jwt = require('jsonwebtoken');
const rateLimit = require('express-rate-limit');
const { createNidLookupHash, encryptSecret, decryptSecret } = require('./crypto.service');

const app = express();
const prisma = new PrismaClient();
app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 3000;
const SERVICE_NAME = "Philo Test TOTP"; // This will now appear correctly
const JWT_SECRET = process.env.JWT_SECRET;
const MAX_LOGIN_ATTEMPTS = 5;

if (!JWT_SECRET) {
    throw new Error('JWT_SECRET is not defined in environment variables.');
}

// === MIDDLEWARE ===
const authLimiter = rateLimit({
	windowMs: 15 * 60 * 1000,
	max: 10,
	standardHeaders: true,
	legacyHeaders: false,
    message: { error: 'Too many requests, please try again after 15 minutes.' },
});

// === ONBOARDING ENDPOINT (CORRECTED) ===

app.post('/admin/users', async (req, res) => {
    try {
        const { nid } = req.body;
        if (!nid || typeof nid !== 'string') {
            return res.status(400).json({ error: 'National ID (nid) is required.' });
        }

        const nid_hash = createNidLookupHash(nid);

        const existingUser = await prisma.user.findUnique({ where: { nid_hash } });
        if (existingUser) {
            return res.status(409).json({ error: 'A user with this National ID already exists.' });
        }

        // ======================== FIXED SECTION START ========================
        //
        // Step 1: Generate the secret key object.
        // We only use this to get the raw secret (`.base32`).
        const secret = speakeasy.generateSecret({
            length: 20,
            name: nid, // We still use name here for internal consistency
        });

        // Step 2: Explicitly generate the OTPAuth URL with the issuer.
        // This is the key change. It forces the 'issuer' parameter into the URL.
        const otpauth_url = speakeasy.otpauthURL({
            secret: secret.base32,
            encoding: 'base32',
            label: nid, // The account identifier shown in the app
            issuer: SERVICE_NAME, // The service name shown in the app
        });

        // ========================= FIXED SECTION END =========================

        const totp_secret_encrypted = encryptSecret(secret.base32);

        const newUser = await prisma.user.create({
            data: {
                nid_hash,
                totp_secret_encrypted,
            },
        });

        // Generate QR code from the correctly-formatted URL
        const qrCodeDataUrl = await QRCode.toDataURL(otpauth_url);

        console.log(`Successfully created user ${newUser.user_id}.`);
        res.status(201).json({
            message: "User account created successfully. Have the user scan the QR code.", // Updated message
            userId: newUser.user_id,
            totpQrCodeDataUrl: qrCodeDataUrl,
        });

    } catch (error) {
        console.error("Error during user creation:", error);
        res.status(500).json({ error: 'An internal server error occurred.' });
    }
});


// === AUTHENTICATION ENDPOINT (No changes needed here) ===
app.post('/auth/token', authLimiter, async (req, res) => {
    try {
        const { nid, totpCode } = req.body;
        if (!nid || !totpCode) {
            return res.status(400).json({ error: 'NID and TOTP code are required.' });
        }
        const nid_hash = createNidLookupHash(nid);
        const user = await prisma.user.findUnique({ where: { nid_hash } });

        if (!user) {
            return res.status(401).json({ error: 'Invalid credentials.' });
        }
        
        if (user.is_locked) {
            return res.status(403).json({ error: 'Account is locked due to too many failed login attempts.' });
        }

        const decryptedSecret = decryptSecret(user.totp_secret_encrypted);

        const isValid = speakeasy.totp.verify({
            secret: decryptedSecret,
            encoding: 'base32',
            token: totpCode,
            window: 1,
        });

        if (!isValid) {
            const updatedUser = await prisma.user.update({
                where: { user_id: user.user_id },
                data: {
                    failed_login_attempts: { increment: 1 },
                    is_locked: user.failed_login_attempts + 1 >= MAX_LOGIN_ATTEMPTS,
                },
            });
            if (updatedUser.is_locked) {
                console.log(`Account for user ${user.user_id} has been locked.`);
            }
            return res.status(401).json({ error: 'Invalid credentials.' });
        }

        await prisma.user.update({
            where: { user_id: user.user_id },
            data: {
                failed_login_attempts: 0,
                last_login_at: new Date(),
            },
        });
        
        const token = jwt.sign(
            { sub: user.user_id },
            JWT_SECRET,
            { expiresIn: '1h' }
        );

        res.status(200).json({ accessToken: token });

    } catch (error) {
        console.error('Error during authentication:', error);
        res.status(500).json({ error: 'An internal server error occurred.' });
    }
});


app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});