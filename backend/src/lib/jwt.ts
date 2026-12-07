import jwt from 'jsonwebtoken';
import {env} from '../env';

const ALGORITHM = 'HS256';
const EXPIRES_IN = '7d';

export function signToken(userId: string): string {
    return jwt.sign({}, env.JWT_SECRET, {
        algorithm: ALGORITHM,
        expiresIn: EXPIRES_IN,
        subject: userId,
    });
}

export function verifyToken(token: string): string | null {
    try{
        const payload=jwt.verify(token, env.JWT_SECRET, {algorithms: [ALGORITHM]});
        if (typeof payload === 'object' && typeof payload.sub === 'string') {
            return payload.sub;
        }
        return null;
    } catch (error) {
        console.warn('Token verification failed:', (error as Error).message);
        return null;
    }
}