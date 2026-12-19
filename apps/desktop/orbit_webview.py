import os
import sys
import time
import urllib.request
import subprocess
import webview

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
PORT = int(os.environ.get("ORBIT_PORT", "4177"))
URL = f"http://127.0.0.1:{PORT}"
ICON_PATH = os.path.join(ROOT, "apps", "dashboard", "public", "assets", "orbit.ico")


def is_server_ready(timeout=0.5):
    try:
        with urllib.request.urlopen(f"{URL}/api/settings", timeout=timeout) as resp:
            return resp.status == 200
    except Exception:
        return False


def start_backend():
    if is_server_ready():
        return None
    creationflags = subprocess.CREATE_NO_WINDOW if os.name == "nt" else 0
    env = os.environ.copy()
    env["ORBIT_PORT"] = str(PORT)
    return subprocess.Popen(
        ["node", os.path.join(ROOT, "apps", "dashboard", "server.mjs")],
        cwd=ROOT,
        env=env,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
        creationflags=creationflags,
    )


def wait_for_backend(max_wait=15.0):
    deadline = time.time() + max_wait
    while time.time() < deadline:
        if is_server_ready(timeout=0.8):
            return True
        time.sleep(0.2)
    return False


def main():
    proc = start_backend()
    if not wait_for_backend():
        if proc:
            proc.terminate()
        sys.stderr.write("Orbit backend did not start in time.\n")
        sys.exit(1)

    window = webview.create_window(
        "Orbit",
        URL,
        width=1260,
        height=800,
        min_size=(880, 600),
        background_color="#141416",
    )

    try:
        webview.start(icon=ICON_PATH if os.path.exists(ICON_PATH) else None)
    finally:
        if proc and proc.poll() is None:
            proc.terminate()
            try:
                proc.wait(timeout=3)
            except subprocess.TimeoutExpired:
                proc.kill()


if __name__ == "__main__":
    main()
