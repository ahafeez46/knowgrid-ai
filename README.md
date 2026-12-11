# KnowGrid AI
Connect your documents. Unlock your knowledge. An AI product management portfolio by Abdul Hafeez.

Open index.html in a browser, keeping workspace.js and samples beside it. No build, account, database, package install, or key is required. To publish on GitHub Pages, put these files at the root of the knowgrid-ai repository and select that branch and root folder as the Pages source.

**Walkthrough.** Ask for the oil-filter price and inspect the line citation. Ask for November spend (SAR 12,650 initially). Simulate indexing INV-2026-1095 and ask again (SAR 24,150 with three source links). Ask whether expedited freight was approved: the supporting record is missing. Switch to procurement to inspect the agreement. Reset restores the initial records. Reload also resets the simulation.

**What actually runs.** The browser filters fixtures, performs exact lookup and arithmetic, and opens original synthetic text files. Predefined questions illustrate retrieval. The index action simulates OCR, embedding and storage. A role selector demonstrates product behavior; every fixture ships publicly to the browser. The separate local OCR application can scan individual images and extract fields using Gemini. The working local Python app is included under Practical_session_01/.

**Portfolio materials:** [Requirements and roadmap](docs/product.md), [architecture and governance](docs/architecture.md), [evaluation cases](docs/evaluation.csv). Primary measure: median time to a correct answer that a user verifies against a source. All commercial assumptions and pilot targets are hypotheses.

## Run the working application on Windows

Extract the complete ZIP. From the repository root in PowerShell:

```powershell
cd Practical_session_01
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
Copy-Item .env.example .env
notepad .env
```

Set GOOGLE_API_KEY for Gemini and HF_TOKEN if using hosted Baidu OCR. Keep .env private. Then run:

```powershell
.\.venv\Scripts\python.exe -m uvicorn main:app --app-dir projects/Doc_invoice/backend --host 127.0.0.1 --port 8000
```

Open http://127.0.0.1:8000/ and upload Input_data/sample-invoice.png. If port 8000 already serves your original copy, use port 8001 instead. The optional teaching notebook is in Note_book_jupiter; its later scaffold cells are for experimentation, so run those in a scratch copy. The local app processes one invoice at a time. The portfolio demonstrates the proposed cross-document experience with synthetic fixtures.
