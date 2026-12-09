export type FileKind ='pdf'|'text';

export type Page={
    pageNumber:number |null;
    text:string;
}

export async function extractPages(buffer:Buffer,kind:FileKind):Promise<{pages:Page[],pageCount:number|null}>{
    if (kind==='text'){
        return {pages:[{pageNumber:null,text:buffer.toString('utf-8')}],pageCount:null};
    }

    const {getDocumentProxy,extractText}= await import ('unpdf');
    const pdf=await getDocumentProxy(new Uint8Array(buffer));
    const {totalPages, text} = await extractText(pdf,{mergePages: false});
    
    return {
        pages: text.map((pagetext,i)=>({pageNumber:i+1,text:pagetext})),
        pageCount: totalPages,
    };
}