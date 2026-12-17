import jwt from 'jsonwebtoken';
import config from '../config/env.js';

// ─── Token Generation ───

export const generateAccessToken = (payload) => {
    return jwt.sign(payload, config.accessTokenSecret, {
        expiresIn: config.accessTokenExpiry,
    });
};

export const generateRefreshToken = (payload) => {
    return jwt.sign(payload, config.refreshTokenSecret, {
        expiresIn: config.refreshTokenExpiry,
    });
};

// ─── Token Verification ───

export const verifyAccessToken = (token) => {
    try {
        if (!token) return null;
        return jwt.verify(token, config.accessTokenSecret);
    } catch (err) {
        return null;
    }
};

export const verifyRefreshToken = (token) => {
    try {
        if (!token) return null;
        return jwt.verify(token, config.refreshTokenSecret);
    } catch (err) {
        return null;
    }
};

// ─── Cookie Helpers ───

export const setAuthCookies = (res, accessToken, refreshToken) => {
    const isProduction = config.nodeEnv === 'production';

    if (accessToken) {
        res.cookie('AccessToken', accessToken, {
            httpOnly: true,
            secure: isProduction,
            sameSite: isProduction ? 'Strict' : 'Lax',
            signed: true,
            maxAge: 15 * 60 * 1000, // 15 minutes
        });
    }

    if (refreshToken) {
        res.cookie('RefreshToken', refreshToken, {
            httpOnly: true,
            secure: isProduction,
            sameSite: isProduction ? 'Strict' : 'Lax',
            signed: true,
            maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
        });
    }
};

export const clearAuthCookies = (res) => {
    const isProduction = config.nodeEnv === 'production';
    const opts = {
        httpOnly: true,
        secure: isProduction,
        sameSite: isProduction ? 'Strict' : 'Lax',
        signed: true,
    };
    res.clearCookie('AccessToken', opts);
    res.clearCookie('RefreshToken', opts);
};
