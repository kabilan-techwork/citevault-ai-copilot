import type { Request, Response, NextFunction } from 'express';
import {verifyToken} from '../lib/jwt';

export function requireAuth(req: Request, res: Response, next: NextFunction) {
    const header = req.headers.authorization;
    if (!header || !header.startsWith('Bearer ')) {
        return res.status(401).json({ error: 'missing or invalid authorization header' });
    }

    const userId = verifyToken(header.slice('Bearer '.length).trim());
    if (!userId) {
        return res.status(401).json({ error: 'Invalid or expired token' });
    }

    res.locals.userId = userId;
    next();
}