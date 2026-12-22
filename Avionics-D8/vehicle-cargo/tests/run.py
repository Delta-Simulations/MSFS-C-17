"""Test the final tablet controllers without aircraft packages or npm dependencies."""
from pathlib import Path
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
HAWKS = ROOT / "C17-Black-Hawks"
TABLET = ROOT / "C17-Abrams/Rigged/SimCrew/tablet.js"


def main():
    sys.path.insert(0, str(HAWKS))
    from build_ui import transform_controller

    source = transform_controller(TABLET.read_text(encoding="utf-8"))
    for suite in (Path(__file__).with_name("ground.cjs"), HAWKS / "test_hawk.cjs"):
        subprocess.run(["node", str(suite), "-"], check=True, input=source.encode("utf-8"))


if __name__ == "__main__":
    main()
