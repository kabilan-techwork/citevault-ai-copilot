import type {Page} from './extract';

const CHUNK_SIZE=1000;
const OVERLAP=200;

export type Chunk={
    index:number;
    pageNumber:number|null;
    content:string;
};

    //splits each page into 1000 chars chunks curent at sentence or word
    //boundaries,chunk never cross pages , so every chunk has one page number

    export function chunkPages(pages:Page[]):Chunk[]{
        const chunks:Chunk[]=[];
        let index=0;
        for (const page of pages){
            const text =page.text.replace(/\s+/g,' ').trim();
            let start=0;

            while (start<text.length){
                let end = Math.min(start+CHUNK_SIZE,text.length);

                if(end<text.length){
                    const window = text.slice(start, end);
                    const sentenceEnd=Math.max(window.lastIndexOf('. '),window.lastIndexOf('? '),window.lastIndexOf('! '));
                    const wordEnd=window.lastIndexOf(' ');
                    if(sentenceEnd>CHUNK_SIZE/2)end=start+sentenceEnd+1;
                    else if(wordEnd>CHUNK_SIZE/2)end=start+wordEnd+1;
                }
                const content =text.slice(start,end).trim();
                if (content)chunks.push({index:index++,pageNumber:page.pageNumber,content});
                if(end>=text.length)break;

                //step back for overlap, the move forward to the next word start
                start=end-OVERLAP;
                const nextSpace = text.indexOf(' ', start);
                if(nextSpace!==-1&&nextSpace<end)start=nextSpace+1;
            }
        }
        return chunks;
    }