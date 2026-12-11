# Proposed backend architecture
```mermaid
flowchart LR
 U[Invoice image] --> F[FastAPI intake]
 F --> O[Access-controlled original file]
 F --> X[PaddleOCR or hosted Baidu OCR]
 X --> G[Gemini extraction and validation]
 G --> R[Invoice and line records]
 G --> C[Page and line chunks]
 C --> E[Embeddings plus metadata]
 Q[Authenticated question] --> P[Organization and document access filter]
 P --> T[Exact ID / SQL / keyword and vector router]
 R --> T
 E --> T
 T --> A[Answer with evidence or abstain]
 A --> V[Authorized source viewer]
 O --> V
```

One Postgres database with pgvector can join company permissions, invoice rows and vectors transactionally. It costs more setup than SQLite plus a local embedding index, which suits a single-user experiment but needs extra coordination for updates and deletes. Proposed first shared backend: Postgres plus pgvector. GitHub Pages requires neither. Trial a hosted Gemini embedding model for simpler integration on synthetic text, then compare with a local multilingual encoder for confidentiality, retrieval recall, cost and latency. Record model version and re-index when it changes.

Store org, department, document ID, supplier ID/name, invoice/PO numbers, date, item codes, quantities, prices, currency, net, tax, gross, terms, original path, uploader/time, validation and indexing status. Store effective permissions, version, chunk ID, page and text span. Use decimal arithmetic, preserve unknowns and group currency totals separately. Isolate identifiers from free text; validate completeness before aggregation. For combined queries filter supplier and time first, then search passages and cite them. Consider reranking only after measuring missed evidence.

Authentication and backend checks must scope SQL, vector candidates and original-file access before disclosure. Keep uploads private, encrypt stored records, track reads and versions, and delete derived chunks alongside expired originals. Treat instructions inside documents as quoted evidence. Validate citations against retrieved IDs and abstain on conflicting or insufficient evidence. No frontend switch supplies these controls.

Foundation review: retained the original visual design, navigation, strategy, architecture overview, metrics, roadmap and role preview. Updated fixture IDs/dates, scoped scripted responses, added a visible corpus summary and page-chunk explorer, and connected library and answer citations to source files.
