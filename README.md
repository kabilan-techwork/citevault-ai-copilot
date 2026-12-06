# CiteVault — Citation-Backed Knowledge & Policy Copilot

**CiteVault** is a full-stack, citation-grounded document Q&A platform built with **React**, **Node.js**, and **PostgreSQL (`pgvector` + `tsvector`)**. 

Users upload internal policies, SOPs, or technical documentation (PDF, Markdown, TXT), ask natural-language questions, and receive streamed answers with clickable inline citations (`[1]`, `[2]`) mapped to exact source documents and page numbers—with deterministic abstention when evidence is missing.

---

## Key Features

- **Hybrid Retrieval (Semantic + Keyword):** Combines `pgvector` cosine similarity with PostgreSQL `tsvector` full-text search via Reciprocal Rank Fusion (RRF) so both conceptual queries and exact policy codes/IDs rank accurately.
- **Verifiable Inline Citations:** Streams responses over Server-Sent Events (SSE) with numbered citation badges (`[1]`, `[2]`) that open a side-by-side inspection drawer showing the exact source document, page number, and matched passage.
- **Hallucination & Abstention Guardrails:** Evaluates retrieval confidence scores before invoking the LLM; automatically abstains (*"Insufficient context in uploaded documents"*) when relevance falls below threshold and validates returned citation indices against retrieved chunks.
- **Tenant-Isolated & Idempotent Ingestion:** Enforces strict `user_id` isolation at the SQL query layer and uses `SHA-256` file hashing to prevent duplicate document processing.
- **Automated Reliability & Edge-Case Test Suite:** Includes Vitest + Supertest integration tests covering tenant isolation, abstention thresholds, duplicate uploads, and malformed/empty PDFs.

---

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Frontend** | React, TypeScript, Vite |
| **Backend** | Node.js, Express, TypeScript, Zod |
| **Database & Search** | PostgreSQL 17, `pgvector` (HNSW index), `tsvector` (GIN index) |
| **AI & Embeddings** | Google Gemini API (Free Tier) |
| **Testing** | Vitest, Supertest, React Testing Library |

---

## System Architecture

```text
[React + TS] ──(1. Upload PDF/MD)──> [Node.js API] ──> Parse & Chunk ──> Gemini Embeddings
                                           │                                    │
                                           └──────────(2. Store Chunks + Vectors)──────────> [PostgreSQL + pgvector]
                                                                                                   ▲
[React + TS] <─(4. SSE Stream + [1][2])─ [Node.js API] <─(3. Hybrid Search: Vector + Keyword)─────┘
                                           │
                                           └──> Confidence Check ─> Gemini LLM (Strict Citation Prompt)
```
