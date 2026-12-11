# ============================================================
# KnowGrid AI - DOCUMENT AI BACKEND
# ============================================================
#
# REAL-TIME TERMINAL VERSION
#
# Pipeline:
#
# Upload
#   ↓
# Image Preprocessing
#   ↓
# PPStructureV3 / OCR
#   ↓
# Text Extraction
#   ↓
# Gemini Structured Extraction
#   ↓
# JSON
#   ↓
# Document Chat
#
# ============================================================


# ============================================================
# IMPORTS
# ============================================================

import os
import json
import time
import uuid
import logging
import threading

from pathlib import Path

from dotenv import load_dotenv

from fastapi import (
    FastAPI,
    UploadFile,
    File,
    Form,
    HTTPException,
    BackgroundTasks,
)

from fastapi.middleware.cors import CORSMiddleware

from fastapi.staticfiles import StaticFiles

from fastapi.responses import FileResponse

from pydantic import BaseModel

from PIL import Image

from agno.agent import Agent

from agno.models.google import Gemini

import requests


# ============================================================
# COLORS / TERMINAL
# ============================================================

RESET = "\033[0m"

BOLD = "\033[1m"

GREEN = "\033[92m"

YELLOW = "\033[93m"

BLUE = "\033[94m"

CYAN = "\033[96m"

RED = "\033[91m"

MAGENTA = "\033[95m"

WHITE = "\033[97m"

GRAY = "\033[90m"


# ============================================================
# TERMINAL HELPERS
# ============================================================

def terminal_print(
    message="",
    color=WHITE,
    bold=False,
):
    """
    Print immediately to terminal.
    flush=True ensures realtime output.
    """

    prefix = BOLD if bold else ""

    print(
        f"{prefix}{color}{message}{RESET}",
        flush=True,
    )


def separator(
    character="─",
    length=64,
):
    terminal_print(
        character * length,
        GRAY,
    )


def section_title(
    title,
):
    terminal_print(
        "",
    )

    terminal_print(
        f"┌─ {title} " +
        "─" * max(
            1,
            58 - len(title)
        ) +
        "┐",
        CYAN,
        True,
    )


def section_end():
    terminal_print(
        "└" + "─" * 63 + "┘",
        CYAN,
        True,
    )


def stage(
    number,
    name,
    message,
    status="working",
):
    """
    Print a clean processing stage.
    """

    if status == "done":

        icon = "✓"

        color = GREEN

    elif status == "error":

        icon = "✗"

        color = RED

    else:

        icon = "●"

        color = YELLOW


    terminal_print(
        f"│ {color}{icon}{RESET} "
        f"{BOLD}{number:02d}{RESET}  "
        f"{name:<20} "
        f"{message}",
        WHITE,
    )


def detail(
    message,
):
    terminal_print(
        f"│        {CYAN}→{RESET} {message}",
        GRAY,
    )


# ============================================================
# LOGGING
# ============================================================

logging.getLogger(
    "uvicorn.access"
).setLevel(
    logging.WARNING
)


logging.getLogger(
    "httpx"
).setLevel(
    logging.WARNING
)


logging.getLogger(
    "httpcore"
).setLevel(
    logging.WARNING
)


# ============================================================
# PROJECT PATHS
# ============================================================

BASE_DIR = (
    Path(__file__)
    .resolve()
    .parent
    .parent
)


BACKEND_DIR = (
    BASE_DIR / "backend"
)


FRONTEND_DIR = (
    BASE_DIR / "frontend"
)


UPLOAD_DIR = (
    BASE_DIR / "uploads"
)


OUTPUT_DIR = (
    BASE_DIR / "output"
)

SESSION_STORE = OUTPUT_DIR / "sessions"


UPLOAD_DIR.mkdir(
    parents=True,
    exist_ok=True,
)


OUTPUT_DIR.mkdir(
    parents=True,
    exist_ok=True,
)

SESSION_STORE.mkdir(
    parents=True,
    exist_ok=True,
)


# ============================================================
# ENVIRONMENT
# ============================================================

env_file = next(
    (
        directory / ".env"
        for directory in (
            BASE_DIR,
            *BASE_DIR.parents,
        )
        if (
            directory / ".env"
        ).exists()
    ),
    None,
)


if env_file:

    load_dotenv(
        env_file
    )

else:

    terminal_print(
        "⚠ .env file was not found.",
        YELLOW,
    )


GOOGLE_API_KEY = os.getenv(
    "GOOGLE_API_KEY"
)


if not GOOGLE_API_KEY:

    raise RuntimeError(
        "GOOGLE_API_KEY is missing. "
        "Add GOOGLE_API_KEY=YOUR_KEY to .env"
    )


# ============================================================
# APPLICATION
# ============================================================

app = FastAPI(
    title="KnowGrid AI Document AI",
    version="1.0.0",
)


app.add_middleware(
    CORSMiddleware,

    allow_origins=["*"],

    allow_credentials=True,

    allow_methods=["*"],

    allow_headers=["*"],
)


# ============================================================
# STARTUP BANNER
# ============================================================

terminal_print(
    "",
)

terminal_print(
    "╔" + "═" * 62 + "╗",
    CYAN,
    True,
)

terminal_print(
    "║"
    + " " * 14
    + "🤖 KnowGrid AI DOCUMENT AI"
    + " " * 24
    + "║",
    CYAN,
    True,
)

terminal_print(
    "╚" + "═" * 62 + "╝",
    CYAN,
    True,
)


terminal_print(
    "",
)

terminal_print(
    "⚙ Initializing AI components...",
    YELLOW,
    True,
)


# ============================================================
# PPSTRUCTURE
# ============================================================

structure_pipeline = None
pipeline_lock = threading.Lock()


def get_local_pipeline():
    global structure_pipeline
    with pipeline_lock:
        if structure_pipeline is None:
            from paddleocr import PPStructureV3
            structure_pipeline = PPStructureV3(
                lang="en", use_doc_orientation_classify=False,
                use_doc_unwarping=False, use_textline_orientation=False,
                use_formula_recognition=False, engine="onnxruntime",
            )
    return structure_pipeline


def hosted_ocr(path):
    base = "https://baidu-unlimited-ocr-2.hf.space/gradio_api"
    token = os.environ["HF_TOKEN"].strip()
    with requests.Session() as client:
        client.headers.update({"Authorization": f"Bearer {token}"})
        with path.open("rb") as image:
            upload = client.post(f"{base}/upload", files={"files": (path.name, image)}, timeout=60)
        upload.raise_for_status()
        file_data = {"path": upload.json()[0], "orig_name": path.name,
                     "meta": {"_type": "gradio.FileData"}}
        job = client.post(f"{base}/call/v2/parse_page", json={"image": file_data}, timeout=60)
        job.raise_for_status()
        event_id = job.json()["event_id"]
        with client.get(f"{base}/call/parse_page/{event_id}", stream=True, timeout=180) as events:
            events.raise_for_status()
            event = ""
            for raw in events.iter_lines():
                line = raw.decode("utf-8")
                if line.startswith("event:"):
                    event = line[6:].strip()
                elif line.startswith("data:") and event == "error":
                    raise RuntimeError("Hosted OCR failed. Check Hugging Face quota and Space availability.")
                elif line.startswith("data:") and event == "complete":
                    result = json.loads(line[5:])
                    payload = result[0] if isinstance(result, list) else result
                    return payload["markdown"].strip()
    raise RuntimeError("Hosted OCR disconnected before returning text.")


# ============================================================
# GEMINI
# ============================================================

terminal_print(
    "   ↳ Initializing Gemini...",
    GRAY,
)


extraction_agent = Agent(

    model=Gemini(
        id="gemini-3.6-flash",
        api_key=GOOGLE_API_KEY,
    ),

    instructions=[

        "You are a Document Information Extraction assistant.",

        "Extract information only from the provided document.",

        "Do not invent information.",

        "If information is unavailable, use null.",

        "Return only valid JSON.",

        "Do not use Markdown code fences.",

    ],
)


chat_agent = Agent(

    model=Gemini(
        id="gemini-3.6-flash",
        api_key=GOOGLE_API_KEY,
    ),

    instructions=[

        "You are a Document AI assistant.",

        "Answer questions using only the provided document.",

        "Do not invent information.",

        "If information is unavailable, clearly say so.",

        "Give clear and concise answers.",

    ],
)


terminal_print(
    "   ✓ Gemini ready",
    GREEN,
)


terminal_print(
    "",
)

terminal_print(
    "✓ ALL AI COMPONENTS READY",
    GREEN,
    True,
)

terminal_print(
    "",
)


# ============================================================
# SESSIONS
# ============================================================

document_sessions = {}


def load_saved_sessions():

    for session_file in SESSION_STORE.glob("*.json"):
        try:
            with session_file.open("r", encoding="utf-8") as file:
                document_sessions[session_file.stem] = json.load(file)
        except (OSError, json.JSONDecodeError):
            continue


load_saved_sessions()


# ============================================================
# PROCESSING JOBS
# ============================================================

processing_jobs = {}


# ============================================================
# CHAT REQUEST
# ============================================================

class ChatRequest(BaseModel):

    session_id: str

    question: str


# ============================================================
# LIVE HEARTBEAT
# ============================================================

def start_heartbeat(
    stop_event,
    message,
):
    """
    Prints a heartbeat while a long-running
    operation such as OCR or Gemini is running.
    """

    start_time = time.time()


    while not stop_event.wait(
        2
    ):

        elapsed = int(
            time.time()
            - start_time
        )

        terminal_print(
            f"│        ⏳ {message} "
            f"{elapsed}s",
            YELLOW,
        )


# ============================================================
# UPDATE FRONTEND JOB
# ============================================================

def update_job(
    job_id,
    stage_name,
    progress,
    message,
    status="processing",
):

    processing_jobs[job_id] = {

        **processing_jobs.get(
            job_id,
            {}
        ),

        "status":
            status,

        "stage":
            stage_name,

        "progress":
            progress,

        "message":
            message,
    }


# ============================================================
# IMAGE PREPROCESSING
# ============================================================

MAX_IMAGE_SIDE = 2500


def prepare_image(
    image_path,
):

    image = Image.open(
        image_path
    )


    width, height = (
        image.size
    )


    max_dimension = max(
        width,
        height,
    )


    if max_dimension <= MAX_IMAGE_SIDE:

        return image_path


    scale = (
        MAX_IMAGE_SIDE
        /
        max_dimension
    )


    new_width = int(
        width * scale
    )


    new_height = int(
        height * scale
    )


    resized = image.resize(
        (
            new_width,
            new_height,
        )
    )


    prepared_path = (
        UPLOAD_DIR
        /
        f"{image_path.stem}_prepared"
        f"{image_path.suffix}"
    )


    resized.save(
        prepared_path
    )


    return prepared_path


# ============================================================
# OCR TEXT EXTRACTION
# ============================================================

def extract_document_text(
    structure_result,
):

    document_text_parts = []


    for page_no, res in enumerate(
        structure_result,
        start=1,
    ):

        try:

            data = res.json[
                "res"
            ]

        except Exception:

            continue


        ocr_data = data.get(
            "overall_ocr_res",
            {},
        )


        rec_texts = ocr_data.get(
            "rec_texts",
            [],
        )


        if rec_texts:

            document_text_parts.append(
                f"\n--- Page {page_no} ---\n"
            )

            document_text_parts.extend(
                rec_texts
            )


    return "\n".join(
        document_text_parts
    ).strip()


# ============================================================
# GEMINI EXTRACTION
# ============================================================

def extract_structured_information(
    document_text,
):

    prompt = f"""
Extract the important structured information
from the document below.

DOCUMENT
========

{document_text}

========

Return valid JSON using exactly this structure:

{{
    "document_type": null,
    "document_number": null,
    "person_or_company_name": null,
    "date": null,
    "address": null,
    "total_amount": null,
    "entities": {{}},
    "items": [],
    "dates": [],
    "amounts": [],
    "other_important_information": []
}}

Rules:

1. Identify the likely document type.
2. Extract important identifiers.
3. Extract names and organizations.
4. Extract dates.
5. Extract addresses.
6. Extract monetary amounts.
7. Extract items or table rows.
8. Use null when information is unavailable.
9. Do not invent information.
10. Return ONLY valid JSON.
"""


    max_retries = 3


    for attempt in range(
        1,
        max_retries + 1,
    ):

        try:

            response = (
                extraction_agent.run(
                    prompt
                )
            )


            raw_output = (
                response.content
                .strip()
            )


            if raw_output.startswith(
                "```json"
            ):

                raw_output = raw_output[
                    7:
                ]


            elif raw_output.startswith(
                "```"
            ):

                raw_output = raw_output[
                    3:
                ]


            if raw_output.endswith(
                "```"
            ):

                raw_output = raw_output[
                    :-3
                ]


            return json.loads(
                raw_output.strip()
            )


        except json.JSONDecodeError:

            raise RuntimeError(
                "Gemini returned invalid JSON."
            )


        except Exception as e:

            error_message = str(e)


            if (
                "503" in error_message
                or
                "UNAVAILABLE"
                in error_message.upper()
            ):

                if attempt < max_retries:

                    wait_time = (
                        attempt * 5
                    )


                    terminal_print(
                        f"│        ⚠ Gemini temporarily "
                        f"unavailable.",
                        YELLOW,
                    )


                    terminal_print(
                        f"│        ↳ Retrying in "
                        f"{wait_time}s...",
                        YELLOW,
                    )


                    time.sleep(
                        wait_time
                    )

                else:

                    raise RuntimeError(
                        "Gemini is temporarily "
                        "unavailable after retries."
                    )

            else:

                raise


# ============================================================
# BACKGROUND PROCESSING
# ============================================================

def process_document_background(
    job_id,
    input_path,
    original_name,
    ocr_provider="local",
):

    overall_start = time.time()


    try:

        # ====================================================
        # HEADER
        # ====================================================

        section_title(
            "DOCUMENT PROCESSING"
        )


        stage(
            1,
            "Upload",
            f"Document received: {original_name}",
            "done",
        )


        file_size_kb = (
            input_path.stat().st_size
            / 1024
        )


        detail(
            f"File size: {file_size_kb:.2f} KB"
        )


        update_job(
            job_id,
            "upload",
            5,
            "Document received.",
        )


        # ====================================================
        # PREPROCESSING
        # ====================================================

        stage(
            2,
            "Preprocessing",
            "Preparing document image...",
            "working",
        )


        update_job(
            job_id,
            "preprocessing",
            15,
            "Preparing image...",
        )


        image = Image.open(
            input_path
        )


        width, height = (
            image.size
        )


        detail(
            f"Original image: {width} × {height}"
        )


        prepared_image_path = (
            prepare_image(
                input_path
            )
        )


        prepared_image = Image.open(
            prepared_image_path
        )


        prepared_width, prepared_height = (
            prepared_image.size
        )


        detail(
            f"Prepared image: "
            f"{prepared_width} × "
            f"{prepared_height}"
        )


        update_job(
            job_id,
            "preprocessing",
            30,
            "Image preprocessing completed.",
        )


        stage(
            2,
            "Preprocessing",
            "Image ready for AI.",
            "done",
        )


        # ====================================================
        # OCR
        # ====================================================

        engine = "Baidu OCR on Hugging Face" if ocr_provider == "hosted" else "PPStructureV3"
        stage(3, "OCR", f"{engine} is reading the document...", "working")
        update_job(job_id, "ocr", 35, f"{engine} is reading the document...")

        # ----------------------------------------------------
        # Heartbeat
        # ----------------------------------------------------

        heartbeat_stop = (
            threading.Event()
        )


        heartbeat_thread = threading.Thread(

            target=start_heartbeat,

            args=(

                heartbeat_stop,

                "OCR engine working...",

            ),

            daemon=True,
        )


        ocr_start = time.time()


        heartbeat_thread.start()


        try:

            if ocr_provider == "hosted":
                document_text = hosted_ocr(prepared_image_path)
            else:
                result = get_local_pipeline().predict(
                    str(prepared_image_path), text_det_limit_side_len=960,
                    text_det_limit_type="max",
                )
                document_text = extract_document_text(result)

        finally:

            heartbeat_stop.set()

            heartbeat_thread.join(
                timeout=1
            )


        ocr_time = (
            time.time()
            - ocr_start
        )


        detail(
            f"OCR engine finished in "
            f"{ocr_time:.2f}s"
        )


        # ====================================================
        # TEXT EXTRACTION
        # ====================================================

        stage(
            4,
            "Text Extraction",
            "Extracting recognized text...",
            "working",
        )


        update_job(
            job_id,
            "text_extraction",
            60,
            "Extracting recognized text...",
        )


        if not document_text:

            raise RuntimeError(
                "No readable text was detected."
            )


        text_count = len(
            document_text
        )


        text_lines = len(
            [
                line
                for line in document_text.splitlines()
                if line.strip()
            ]
        )


        detail(
            f"Text blocks: {text_lines}"
        )


        detail(
            f"Characters extracted: {text_count:,}"
        )


        # Show a small OCR preview
        preview = (
            document_text
            .replace(
                "\n",
                " "
            )
            .strip()
        )


        if len(preview) > 120:

            preview = (
                preview[:120]
                + "..."
            )


        detail(
            f'Preview: "{preview}"'
        )


        update_job(
            job_id,
            "text_extraction",
            65,
            (
                f"{text_count:,} characters extracted."
            ),
        )


        stage(
            4,
            "Text Extraction",
            f"{text_count:,} characters extracted.",
            "done",
        )


        # ====================================================
        # GEMINI
        # ====================================================

        stage(
            5,
            "AI Extraction",
            "Gemini is understanding document...",
            "working",
        )


        update_job(
            job_id,
            "ai_extraction",
            70,
            "Gemini is understanding document...",
        )


        detail(
            "Model: gemini-3.6-flash"
        )


        detail(
            "Sending OCR text to Gemini..."
        )


        gemini_stop = (
            threading.Event()
        )


        gemini_thread = threading.Thread(

            target=start_heartbeat,

            args=(

                gemini_stop,

                "Gemini processing...",

            ),

            daemon=True,
        )


        gemini_start = time.time()


        gemini_thread.start()


        try:

            structured_data = (
                extract_structured_information(
                    document_text
                )
            )

        finally:

            gemini_stop.set()

            gemini_thread.join(
                timeout=1
            )


        gemini_time = (
            time.time()
            - gemini_start
        )


        detail(
            f"Gemini finished in "
            f"{gemini_time:.2f}s"
        )


        # ----------------------------------------------------
        # Extract useful statistics
        # ----------------------------------------------------

        top_level_fields = len(
            structured_data
        )


        detail(
            f"Structured fields returned: "
            f"{top_level_fields}"
        )


        update_job(
            job_id,
            "ai_extraction",
            90,
            "Gemini extraction completed.",
        )


        stage(
            5,
            "AI Extraction",
            "Structured information extracted.",
            "done",
        )


        # ====================================================
        # JSON
        # ====================================================

        stage(
            6,
            "JSON",
            "Saving structured output...",
            "working",
        )


        update_job(
            job_id,
            "json",
            95,
            "Saving structured JSON...",
        )


        json_path = (
            OUTPUT_DIR
            /
            f"{job_id}.json"
        )


        with open(
            json_path,
            "w",
            encoding="utf-8",
        ) as f:

            json.dump(
                structured_data,
                f,
                indent=4,
                ensure_ascii=False,
            )


        detail(
            f"Saved: {json_path.name}"
        )


        update_job(
            job_id,
            "json",
            97,
            "Structured JSON saved.",
        )


        stage(
            6,
            "JSON",
            "Structured JSON saved.",
            "done",
        )


        # ====================================================
        # SESSION
        # ====================================================

        document_sessions[job_id] = {

            "filename":
                original_name,

            "document_text":
                document_text,

            "structured_data":
                structured_data,

            "file_size":
                input_path.stat().st_size,

            "chat_history":
                [],

        }

        session_file = SESSION_STORE / f"{job_id}.json"
        with session_file.open("w", encoding="utf-8") as file:
            json.dump(
                document_sessions[job_id],
                file,
                indent=2,
                ensure_ascii=False,
            )


        # ====================================================
        # COMPLETE
        # ====================================================

        total_time = (
            time.time()
            - overall_start
        )


        processing_jobs[job_id] = {

            **processing_jobs[job_id],

            "status":
                "completed",

            "stage":
                "complete",

            "progress":
                100,

            "message":
                "Document processing completed.",

            "result": {

                "success":
                    True,

                "session_id":
                    job_id,

                "filename":
                    original_name,

                "structured_data":
                    structured_data,

                "document_text":
                    document_text,

            },

            "error":
                None,
        }


        stage(
            7,
            "Complete",
            f"Document ready. Total time: {total_time:.2f}s",
            "done",
        )


        section_end()


        terminal_print(
            "",
        )


        terminal_print(
            "🎉 PROCESSING COMPLETE",
            GREEN,
            True,
        )


        terminal_print(
            f"   📄 Document : {original_name}",
            WHITE,
        )


        terminal_print(
            f"   ⏱ Time     : {total_time:.2f}s",
            WHITE,
        )


        terminal_print(
            f"   📝 OCR     : {text_count:,} characters",
            WHITE,
        )


        terminal_print(
            f"   🤖 AI      : Gemini",
            WHITE,
        )


        terminal_print(
            f"   📦 JSON    : {json_path.name}",
            WHITE,
        )


        terminal_print(
            "",
        )


    except Exception as e:

        processing_jobs[job_id] = {

            **processing_jobs.get(
                job_id,
                {}
            ),

            "status":
                "error",

            "stage":
                "error",

            "progress":
                100,

            "message":
                "Document processing failed.",

            "result":
                None,

            "error":
                str(e),
        }


        terminal_print(
            "",
        )


        terminal_print(
            "╔" + "═" * 62 + "╗",
            RED,
            True,
        )


        terminal_print(
            "║"
            + " " * 20
            + "❌ PROCESSING ERROR"
            + " " * 22
            + "║",
            RED,
            True,
        )


        terminal_print(
            "╚" + "═" * 62 + "╝",
            RED,
            True,
        )


        terminal_print(
            f"   Error: {e}",
            RED,
        )


        terminal_print(
            "",
        )


# ============================================================
# PROCESS API
# ============================================================

@app.post(
    "/api/process"
)
async def process_document(

    background_tasks: BackgroundTasks,

    file: UploadFile = File(...),
    ocr_provider: str = Form("local"),

):

    if ocr_provider not in {"local", "hosted"}:
        raise HTTPException(400, "Unknown OCR provider.")
    if ocr_provider == "hosted" and not os.getenv("HF_TOKEN", "").strip():
        raise HTTPException(503, "Add HF_TOKEN to the project .env and restart KnowGrid AI to use hosted OCR.")

    allowed_extensions = {

        ".png",
        ".jpg",
        ".jpeg",
        ".bmp",
        ".tif",
        ".tiff",
        ".webp",

    }


    original_name = (
        file.filename
        or
        "document"
    )


    extension = (
        Path(
            original_name
        )
        .suffix
        .lower()
    )


    if extension not in allowed_extensions:

        raise HTTPException(

            status_code=400,

            detail=(
                "Unsupported file type."
            ),
        )


    job_id = str(
        uuid.uuid4()
    )


    filename = (
        f"{job_id}{extension}"
    )


    input_path = (
        UPLOAD_DIR
        /
        filename
    )


    file_bytes = (
        await file.read()
    )


    with open(
        input_path,
        "wb",
    ) as f:

        f.write(
            file_bytes
        )


    # --------------------------------------------------------
    # Initialize job
    # --------------------------------------------------------

    processing_jobs[job_id] = {

        "status":
            "queued",

        "stage":
            "upload",

        "progress":
            0,

        "message":
            "Document uploaded.",

        "result":
            None,

        "error":
            None,
    }


    # --------------------------------------------------------
    # Background processing
    # --------------------------------------------------------

    background_tasks.add_task(

        process_document_background,

        job_id,

        input_path,

        original_name,
        ocr_provider,

    )


    return {

        "success":
            True,

        "job_id":
            job_id,

        "message":
            "Document processing started.",

    }


# ============================================================
# STATUS API
# ============================================================

@app.get(
    "/api/status/{job_id}"
)
def get_processing_status(
    job_id: str,
):

    job = processing_jobs.get(
        job_id
    )


    if not job:

        raise HTTPException(

            status_code=404,

            detail=(
                "Processing job not found."
            ),
        )


    return job


@app.get("/api/session/latest")
def get_latest_session():

    session_files = sorted(
        SESSION_STORE.glob("*.json"),
        key=lambda path: path.stat().st_mtime,
        reverse=True,
    )

    if not session_files:
        raise HTTPException(
            status_code=404,
            detail="No saved document session found.",
        )

    session_id = session_files[0].stem
    session = document_sessions.get(session_id)

    if not session:
        raise HTTPException(
            status_code=404,
            detail="Saved document session is unavailable.",
        )

    return {
        "session_id": session_id,
        **session,
    }


@app.get("/api/session/{session_id}/image")
def get_session_image(session_id: str):

    session = document_sessions.get(session_id)

    if not session:
        raise HTTPException(
            status_code=404,
            detail="Document session not found.",
        )

    image_files = list(UPLOAD_DIR.glob(f"{session_id}.*"))

    if not image_files:
        raise HTTPException(
            status_code=404,
            detail="Document image not found.",
        )

    return FileResponse(image_files[0])


# ============================================================
# CHAT API
# ============================================================

@app.post(
    "/api/chat"
)
async def chat_with_document(
    request: ChatRequest,
):

    session = (
        document_sessions.get(
            request.session_id
        )
    )


    if not session:

        raise HTTPException(

            status_code=404,

            detail=(
                "Document session not found."
            ),
        )


    question = (
        request.question
        .strip()
    )


    if not question:

        raise HTTPException(

            status_code=400,

            detail=(
                "Question cannot be empty."
            ),
        )


    document_text = (
        session["document_text"]
    )


    terminal_print(
        "",
    )


    terminal_print(
        "┌─ DOCUMENT CHAT "
        + "─" * 48
        + "┐",
        MAGENTA,
        True,
    )


    terminal_print(
        f"│ 👤 USER",
        WHITE,
        True,
    )


    terminal_print(
        f"│    {question}",
        WHITE,
    )


    terminal_print(
        "│",
        WHITE,
    )


    terminal_print(
        "│ 🤖 GEMINI",
        CYAN,
        True,
    )


    chat_prompt = f"""
DOCUMENT CONTENT
================

{document_text}

USER QUESTION
=============

{question}

TASK
====

Answer the user's question using only
the document content above.

If the requested information is not available,
clearly state that it was not found in the document.

Do not make assumptions.
Do not invent information.
"""


    max_retries = 3


    for attempt in range(
        1,
        max_retries + 1,
    ):

        try:

            response = (
                chat_agent.run(
                    chat_prompt
                )
            )


            answer = (
                response.content
                .strip()
            )


            session.setdefault(
                "chat_history",
                [],
            ).append(
                {
                    "question": question,
                    "answer": answer,
                }
            )

            session_file = SESSION_STORE / f"{request.session_id}.json"
            with session_file.open("w", encoding="utf-8") as file:
                json.dump(
                    session,
                    file,
                    indent=2,
                    ensure_ascii=False,
                )


            terminal_print(
                f"│    {answer}",
                WHITE,
            )


            terminal_print(
                "└"
                + "─" * 63
                + "┘",
                MAGENTA,
                True,
            )


            return {

                "success":
                    True,

                "answer":
                    answer,

            }


        except Exception as e:

            error_message = str(e)


            if (
                "503" in error_message
                or
                "UNAVAILABLE"
                in error_message.upper()
            ):

                if attempt < max_retries:

                    wait_time = (
                        attempt * 5
                    )


                    terminal_print(
                        f"│    ⚠ Gemini unavailable. "
                        f"Retrying in {wait_time}s...",
                        YELLOW,
                    )


                    time.sleep(
                        wait_time
                    )

                else:

                    raise HTTPException(

                        status_code=503,

                        detail=(
                            "Gemini is temporarily "
                            "unavailable."
                        ),
                    )


            else:

                raise HTTPException(

                    status_code=500,

                    detail=str(e),

                )


# ============================================================
# HEALTH CHECK
# ============================================================

@app.get(
    "/api/health"
)
def health():

    return {

        "status":
            "ok",

        "service":
            "KnowGrid AI Document AI",

    }


# ============================================================
# FRONTEND
# ============================================================

app.mount(

    "/",

    StaticFiles(

        directory=FRONTEND_DIR,

        html=True,

    ),

    name="frontend",

)
