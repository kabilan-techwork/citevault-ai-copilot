import {Router} from 'express';
import bcrypt from 'bcryptjs';
import {z} from 'zod';
import {pool} from '../db';
import {signToken} from '../lib/jwt';
import {requireAuth} from '../middleware/auth';

export const authRouter = Router();

const BCRYPT_ROUNDS = 12;
const DUMMY_HASH = bcrypt.hashSync('dummy-password-for-timing', BCRYPT_ROUNDS);

const credentialsSchema = z.object({
    email:z.string().trim().toLowerCase().pipe(z.email('invalid email')),
    password:z.string().min(8,'Password must be at least 8 characters').max(72,'Password must be at most 72 characters'),
})

function validateError(error:z.ZodError){
    return {
        error:'Invalid input',
        details:error.issues.map((i)=>({field:i.path.join('.'), message:i.message})),
    };
}

//Post /api/auth/register
authRouter.post('/register',async (req,res)=>{
    const parsed=credentialsSchema.safeParse(req.body);
    if(!parsed.success){
        return res.status(400).json(validateError(parsed.error));
    }
    const {email,password}=parsed.data;
    const passwordHash=await bcrypt.hash(password,BCRYPT_ROUNDS);

    try{
        const result=await pool.query<{id: string; email: string; created_at:Date}>(
            'INSERT INTO users (email, password_hash) VALUES ($1, $2) RETURNING id, email, created_at',
            [email,passwordHash],
        );
        const user=result.rows[0];
        return res.status(201).json({token: signToken(user.id),user});
    }catch(error){
        if((error as {code?:string}).code==='23505'){
            return res.status(409).json({error:'Email already registered'});
        }
        throw error;
    }
})


//Post /api/auth/login
authRouter.post('/login',async (req,res)=>{
    const parsed=credentialsSchema.safeParse(req.body);
    if(!parsed.success){
        return res.status(400).json(validateError(parsed.error));
    }
    const {email,password}=parsed.data;

    const result = await pool.query<{id:string; email:string; password_hash:string; created_at:Date}>(
        'SELECT id, email, password_hash, created_at FROM users WHERE email = $1',
        [email],
    );
    const row =result.rows[0];
    const passwordOk=await bcrypt.compare(password,row?.password_hash ?? DUMMY_HASH);
    if(!row || !passwordOk){
        return res.status(401).json({error:'Invalid email or password'});
    }
    const user={id:row.id,email:row.email,created_at:row.created_at};
    return res.json({token:signToken(user.id),user});
})


//Get /api/auth/me (protected route)
authRouter.get('/me',requireAuth,async (_req,res)=>{
    const result = await pool.query<{id:string; email:string; created_at:Date}>(
        'SELECT id, email, created_at FROM users WHERE id = $1',
        [res.locals.userId],
    );
    const user=result.rows[0];
    if(!user){
        return res.status(401).json({error:'User no longer exists'});
    }
    return res.json({user});
});
