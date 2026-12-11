import threading
import time
import webbrowser

import uvicorn


HOST = "127.0.0.1"
PORT = 8000

URL = f"http://{HOST}:{PORT}"


def open_browser():

    time.sleep(2)

    webbrowser.open(URL)


if __name__ == "__main__":

    print()
    print("=" * 64)
    print("🚀 KnowGrid AI DOCUMENT AI")
    print("=" * 64)
    print()
    print(f"🌐 Application : {URL}")
    print(f"📚 API Docs    : {URL}/docs")
    print()
    print("Starting server...")
    print("Browser will open automatically.")
    print()
    print("Press CTRL+C to stop.")
    print()

    threading.Thread(
        target=open_browser,
        daemon=True,
    ).start()


    uvicorn.run(

        "main:app",

        host=HOST,

        port=PORT,

        reload=False,

        log_level="warning",

    )