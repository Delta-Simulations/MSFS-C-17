"""Test the final tablet controllers without aircraft packages or npm dependencies."""

import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
HAWKS = ROOT / "C17-Black-Hawks"
TABLET = ROOT / "C17-Abrams/Rigged/SimCrew/tablet.js"


def check_controller(source: str, *, m777: bool = False) -> None:
    script = source.encode("utf-8")
    subprocess.run(["node", "--check", "-"], check=True, input=script)
    subprocess.run(
        ["node", Path(__file__).with_name("ground.cjs"), "-"], check=True, input=script
    )
    args = ["--m777"] if m777 else []
    subprocess.run(
        ["node", HAWKS / "test_hawk.cjs", "-", *args], check=True, input=script
    )


def main():
    sys.path.insert(0, str(ROOT))
    sys.path.insert(0, str(HAWKS))
    from build_ui import transform_controller
    from m777 import tablet

    source = transform_controller(TABLET.read_text(encoding="utf-8"))
    check_controller(source)
    check_controller(tablet.transform_controller(source), m777=True)


if __name__ == "__main__":
    main()
