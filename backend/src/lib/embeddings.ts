import {GoogleGenAI} from "@google/genai";
import {env} from "../env";

const ai = new GoogleGenAI({
  apiKey: env.GEMINI_API_KEY,
});
const BATCH_SIZE = 100;//texts per Gemini request

//RETRIEVAL_DOCUMENT for stored chunks, RETRIEVAL_QUERY for Question(step 8)
export type EmbeddingTask = 'RETRIEVAL_DOCUMENT'|'RETRIEVAL_QUERY';

export async function embedTexts(texts:string[],taskType:EmbeddingTask): Promise<number[][]>{
    const vectors:number[][]=[];

    for(let i=0;i<texts.length;i+=BATCH_SIZE){
        const batch =texts.slice(i,i+BATCH_SIZE);
        const response = await ai.models.embedContent({
            model:env.EMBEDDING_MODEL,
            contents:batch,
            config:{taskType, outputDimensionality:env.EMBEDDING_DIMENSIONS},
        });

        const embeddings= response.embeddings??[];
        if(embeddings.length!==batch.length){
            throw new Error(`Expected ${batch.length} embeddings, got ${embeddings.length}`);
        }
        for(const e of embeddings){
            if(!e.values||e.values.length!==env.EMBEDDING_DIMENSIONS){
                throw new Error(`Embedding has wrong size: ${e.values?.length}`);
            }
            vectors.push(e.values);
        }
    }
    return vectors;
}

//pgvector expert the text format "[0.1,0.2,..]"
export function toPgVector(values:number[]):string{
    return `[${values.join(',')}]`;
}