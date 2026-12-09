import type{Request, Response, NextFunction} from 'express';
import multer from 'multer';

//404 for unknow routes
export function notFound(req:Request, res:Response){
    res.status(404).json({error:`Route not found: ${req.method} ${req.originalUrl}`});
}

//catched every error thrown in routes (must have 4 parameters)
export function errorHandler(err:unknown, _req:Request, res:Response, _next:NextFunction){
    //Broken Json body, eg {"email":}
    if(err instanceof SyntaxError && 'body' in err){
        return res.status(400).json({error:'Invalid JSON body'});
    }

    // Upload problems (file too big, wrong field name, ...)
    if(err instanceof multer.MulterError){
        if(err.code=='LIMIT_FILE_SIZE'){
            return res.status(413).json({error:'File is too large (max 10MB)'});
        }
        return res.status(400).json({error:`Upload error: ${err.message}`});
    }

    console.error('Error:', err);
    res.status(500).json({error:'Internal server error'});
}