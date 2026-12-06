import {Router} from "express";
import {pool} from "../db";

export const healthRouter=Router();

healthRouter.get('/health',async(req,res)=>{
    try{
        await pool.query('SELECT 1');
        res.json({status:'ok', database:'ok'});
    }catch{
        res.status(503).json({status:'error', database:'unreachable'});
    }
});