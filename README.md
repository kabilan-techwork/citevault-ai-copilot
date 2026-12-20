# CiteVault — Citation-Backed HR Policy Copilot for Companies

**CiteVault** is a full-stack, multi-company document Q&A platform built with **React**, **Node.js**, and **PostgreSQL (`pgvector` + `tsvector`)**.

A company's **HR team** uploads internal policies, SOPs, and onboarding documents (PDF, Markdown, TXT). **Employees**, especially new joiners, ask questions in plain English, such as *"How many leave days can I carry forward?"*. They get streamed answers with clickable inline citations (`[1]`, `[2]`) that point to the exact source document and page number. Each company's documents are fully isolated, so employees only get answers from **their own company's** policies. When the documents don't contain the answer, CiteVault says so instead of guessing.

---

## How It Works

### Three roles

| | Super admin (site owner) | HR (company side) | Employee |
| :--- | :---: | :---: | :---: |
| Approve or reject new companies | ✅ | ❌ | ❌ |
| Request a company account and get an invite code | ❌ | ✅ | ❌ |
| Upload and delete policy documents | ❌ | ✅ | ❌ |
| See the list of the company's documents | ❌ | ✅ | ✅ (read-only) |
| Ask questions and get cited answers | ❌ | ✅ | ✅ |

The **super admin** manages *which companies* can use CiteVault, but never sees any company's documents or questions.

### Registering a company (admin approval)

Anyone can request a company account, but it only becomes active after the super admin approves it. This blocks fake companies and spam, and protects the free-tier AI and database quota.

```text
HR registers company ──> status: PENDING ──> Super admin reviews ──┬──> APPROVED ──> HR can upload documents
                         (can log in, but                          │                 and share the invite code
                          cannot upload or                         │
                          invite employees)                        └──> REJECTED ──> account cannot be used
```

### Joining a company (invite code)

1. **HR** requests a company account (company name, email, password) and becomes its first HR user. The company starts as **pending**.
2. The **super admin** approves the company.
3. CiteVault activates the company's unique **invite code** (for example `ACME-7K2P`).
4. HR shares the code with new joiners.
5. An **employee** signs up with their email, a password, and the invite code. They are placed in that company automatically, with the employee role. Codes of pending or rejected companies are refused.

### Company isolation

```text
          Company A                                   Company B
 ┌───────────────────────────┐            ┌───────────────────────────┐
 │ HR uploads A_Leave.pdf    │            │ HR uploads B_Leave.pdf    │
 │                           │            │                           │
 │ Employee asks "leave      │            │ Employee asks "leave      │
 │ policy?" → answer from    │            │ policy?" → answer from    │
 │ A_Leave.pdf only          │            │ B_Leave.pdf only          │
 └───────────────────────────┘            └───────────────────────────┘
        Every query is filtered by the user's company_id:
        Company B never sees Company A's documents, and the reverse.
```

---

## Key Features

- **Role-Based Access (Super admin / HR / Employee):** The user's role and company are carried in the JWT. Upload and delete routes are restricted to HR, employees can only browse documents and ask questions, and company approval is restricted to the super admin.
- **Admin-Approved Company Onboarding:** New companies start as `pending` and can't upload documents or onboard employees until the super admin approves them.
- **Multi-Company Isolation:** Documents, chunks, and search results are scoped by `company_id` at the SQL query layer, so one company's data never appears in another company's answers.
- **Invite-Code Onboarding:** Each company gets a unique invite code, and employees join the right company just by signing up with it.
- **Hybrid Retrieval (Semantic + Keyword):** Combines `pgvector` cosine similarity with PostgreSQL `tsvector` full-text search via Reciprocal Rank Fusion (RRF), so both conceptual queries and exact policy codes or IDs rank accurately.
- **Verifiable Inline Citations:** Streams responses over Server-Sent Events (SSE) with numbered citation badges (`[1]`, `[2]`) that open a side-by-side drawer showing the exact source document, page number, and matched passage.
- **Hallucination & Abstention Guardrails:** Checks retrieval confidence before calling the LLM. When relevance is below the threshold, it abstains (*"Insufficient context in uploaded documents"*), and it validates the returned citation numbers against the retrieved chunks.
- **Idempotent Ingestion:** `SHA-256` file hashing prevents the same document from being processed twice within a company.
- **Automated Reliability & Edge-Case Test Suite:** Vitest + Supertest integration tests cover company isolation, role permissions, invite codes, abstention thresholds, duplicate uploads, and malformed or empty PDFs.

---

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Frontend** | React, TypeScript, Vite |
| **Backend** | Node.js, Express, TypeScript, Zod |
| **Auth** | JWT (role + company claims), bcrypt |
| **Database & Search** | PostgreSQL 17, `pgvector` (HNSW index), `tsvector` (GIN index) |
| **AI & Embeddings** | Google Gemini API (Free Tier) |
| **Testing** | Vitest, Supertest, React Testing Library |

---

## System Architecture

```text
HR   [React + TS] ──(1. Upload PDF/MD)──> [Node.js API] ──> HR role check ──> Parse & Chunk ──> Gemini Embeddings
                                                │                                                    │
                                                └───────(2. Store Chunks + Vectors, tagged with company_id)──> [PostgreSQL + pgvector]
                                                                                                                  ▲
Employee [React + TS] <─(4. SSE Stream + [1][2])─ [Node.js API] <─(3. Hybrid Search: Vector + Keyword, ────────┘
                                                        │             WHERE company_id = user's company)
                                                        └──> Confidence Check ──> Gemini LLM (Strict Citation Prompt)
```

---

## Data Model

```text
companies ──< users                 (role: 'super_admin' | 'hr' | 'employee')
    │
    └──────< documents ──< chunks   (content, page_number, embedding, tsv)
```

| Table | Key columns |
| :--- | :--- |
| `companies` | `id`, `name`, `invite_code` (unique), `status` (`pending` / `approved` / `rejected`) |
| `users` | `id`, `company_id` (empty for the super admin), `email` (unique), `password_hash`, `role` |
| `documents` | `id`, `company_id`, `uploaded_by`, `filename`, `sha256` (unique per company), `page_count` |
| `chunks` | `id`, `document_id`, `company_id`, `page_number`, `content`, `embedding vector(768)`, `tsv` |
