#!/usr/bin/env python3
"""Create the local Android release signing key for Rahid English to Bengali dictionary (run once).

The keystore and its passwords stay in android/ (and are listed in .gitignore).
Keep them safe: Android needs the same key to install future updates.
"""

from __future__ import annotations

import secrets
import shutil
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
ANDROID = ROOT / "android"
KEYSTORE = ANDROID / "app" / "rahid-release.keystore"
PROPS = ANDROID / "keystore.properties"
BUNDLED_KEYTOOL = ROOT / ".cache" / "tools" / "jdk" / "jdk-21.0.13.1+2" / "bin" / "keytool.exe"


def find_keytool() -> str:
    if BUNDLED_KEYTOOL.exists():
        return str(BUNDLED_KEYTOOL)
    return shutil.which("keytool") or "keytool"


def main() -> None:
    if KEYSTORE.exists() and PROPS.exists():
        print("Keystore already exists; nothing to do.")
        return
    password = secrets.token_urlsafe(24)
    ANDROID.mkdir(parents=True, exist_ok=True)
    subprocess.run(
        [
            find_keytool(),
            "-genkeypair",
            "-noprompt",
            "-keystore",
            str(KEYSTORE),
            "-alias",
            "rahid",
            "-keyalg",
            "RSA",
            "-keysize",
            "2048",
            "-validity",
            "10000",
            "-storepass",
            password,
            "-keypass",
            password,
            "-dname",
            "CN=Rahid, OU=Dictionary, O=Rahid, L=Dhaka, ST=Dhaka, C=BD",
        ],
        check=True,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.PIPE,
    )
    PROPS.write_text(
        "storeFile=app/rahid-release.keystore\n"
        f"storePassword={password}\n"
        "keyAlias=rahid\n"
        f"keyPassword={password}\n",
        encoding="utf-8",
    )
    print("Created android/app/rahid-release.keystore and android/keystore.properties")


if __name__ == "__main__":
    main()
