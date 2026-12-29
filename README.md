# Rahid English to Bengali dictionary

**Rahid English to Bengali dictionary** is a polished, fully offline English-to-Bengali dictionary. One shared interface is packaged as a Windows desktop app and an Android app.

![Rahid English to Bengali dictionary desktop preview](screenshots/desktop-home.png)

More screenshots are in the [`screenshots/`](screenshots/) folder: dark mode, About, and the 390 px mobile view.

## Download and install

Download the ready-to-use files from the [Releases page](https://github.com/rahid7us-creator/rahid-english-to-bengali-dictionary/releases/latest).

| File | What it is |
| --- | --- |
| `Rahid-English-Bengali-Dictionary-Setup-1.0.0.exe` | Windows 10/11 (64-bit) installer. Creates a Start-menu entry and a desktop shortcut. |
| `Rahid-English-Bengali-Dictionary-Portable-1.0.0.exe` | Windows 10/11 (64-bit) portable app. No installation needed. |
| `Rahid-English-Bengali-Dictionary-1.0.0.apk` | Signed Android app for phones and tablets (Android 8.0 or newer). |
| `SHA256SUMS.txt` | SHA-256 checksums for the three files above. |

Local builds are written to the `release/` folder (the binaries are not tracked in git).

### Install on Windows

1. Run `Rahid-English-Bengali-Dictionary-Setup-1.0.0.exe` (or the portable `.exe`).
2. Windows may show a SmartScreen warning because the build is not code-signed. Choose **More info → Run anyway**.
3. Open **Rahid English to Bengali dictionary** from the Start menu, desktop, or the portable file.

### Install on Android

1. Copy `Rahid-English-Bengali-Dictionary-1.0.0.apk` to the phone or tablet.
2. Open it. If Android asks, allow **Install unknown apps** for the file manager or browser you use.
3. Open **Rahid English to Bengali dictionary** from the app list. It needs no internet connection.

## What the app does

- **320,485 English words** available offline.
- **20,145 full entries** with Bengali meanings, English definitions, synonyms and antonyms.
- **300,340 extended glossary entries** with Bengali meanings.
- **107 hand-checked essential words** for common short words and function words such as `cat`, `eat`, `in`, `my`, `yes` and `the`.
- **Search as you type** — exact matches first, then common words, then prefix matches. Results also include words that contain your text.
- **Bengali meaning first**, followed by English definitions, synonyms and antonyms. Related-word chips jump to their own entries when available.
- **Saved words** and **Recent words**, stored on the device with `localStorage`.
- **Copy** a word with its Bengali meaning. **Listen** to the English word with the device's speech voice (when available).
- **Word of the day** and **Surprise me** for discovery.
- **Light and dark themes**.
- **Responsive layout** — three-column desktop workspace; single-column mobile layout with bottom navigation.
- **Fonts bundled offline** — Fraunces, Outfit and Hind Siliguri.
- **No account, no ads, no analytics, no internet permission on Android.**

## Dictionary data

| Part | Count | Source |
| --- | --- | --- |
| Full entries | 20,145 | [e2b_dictionary](https://github.com/towfikahmed0/e2b_dictionary) by Towfik Ahmed Razin (MIT), plus hand-checked essentials |
| Extended glossary | 300,340 | [Word Voyager English–Bengali glossary](https://www.kaggle.com/datasets/tiyasb/over-315k-english-words-with-bengali-meaning) by Tiyas Banerjee (CC BY-SA 4.0) |
| Hand-checked essentials | 107 | Rahid (MIT) |

The build script (`scripts/build_dictionary.py`) cleans both sources, removes duplicate keys, keeps reliable meanings for common short words, and adds hand-checked essentials. The single generated bundle is `src/data/dictionary.js` (about 32 MB) and it is included in this repository.

> **Note on extended entries:** The extended glossary is very broad. Entries from it show a Bengali meaning only; they do not have English definitions, synonyms or antonyms. Full entries are always shown with a “Full entry” or “Hand-checked entry” badge.

## Project layout

```
.
├─ src/                      Shared offline web UI
│  ├─ index.html
│  ├─ styles.css
│  ├─ app.js
│  ├─ assets/                Icons and bundled fonts
│  └─ data/dictionary.js     Generated dictionary bundle
├─ electron/main.cjs         Windows desktop shell
├─ android/                  Capacitor Android project
├─ build/                    Generated app icons (.png, .ico, .svg)
├─ scripts/
│  ├─ build_dictionary.py    Builds the dictionary bundle
│  ├─ make_icons.mjs         Generates Windows/Android icons and splash screens
│  ├─ create_keystore.py     Creates the local Android release key once
│  ├─ serve.mjs              Local preview server
│  ├─ check_ui.mjs           Browser checks (desktop + 390 px mobile)
│  └─ check_electron.mjs     Launches the real Electron window and checks it
├─ screenshots/              Desktop and mobile preview images
├─ release/                  Local build output (binaries excluded from git)
├─ .github/workflows/        GitHub Actions release build
├─ README.md
└─ LICENSES.md
```

## Build from source

### Requirements

- Node.js 24 or newer, npm
- Python 3.10 or newer
- JDK 21
- Android SDK with Platform 37 and Build-Tools 37.0.0
- Network access on the first build (to download Electron, Gradle and Maven dependencies)

### Commands

```bash
npm install
npm run preview           # http://127.0.0.1:4173
npm start                 # run the Electron app
npm run check:ui          # browser checks in Edge (desktop + mobile)
npm run check:electron    # launch the Electron shell and verify it
npm run dist:win          # Windows installer + portable .exe
npm run android:sync      # copy the web UI into the Android project
```

#### Optional: rebuild the dictionary data

The generated `src/data/dictionary.js` bundle is already in the repository. To rebuild it, place the two source files in `.cache/data/` (`e2b.json` from [e2b_dictionary](https://github.com/towfikahmed0/e2b_dictionary), and `kaggle/All_Eng_to_Bng.json` from the [Word Voyager glossary](https://www.kaggle.com/datasets/tiyasb/over-315k-english-words-with-bengali-meaning)), then run:

```bash
npm run build:data
```

#### Android release APK

1. Create the signing key once: `python scripts/create_keystore.py`. This creates `android/app/rahid-release.keystore` and `android/keystore.properties`. **Keep both files safe.** Android needs the same key to install future updates over this version.
2. Set Java and Android SDK paths. For example, in Git Bash:
   ```bash
   export JAVA_HOME="C:/path/to/jdk-21"
   export ANDROID_HOME="C:/path/to/android-sdk"
   export ANDROID_SDK_ROOT="$ANDROID_HOME"
   export PATH="$JAVA_HOME/bin:$ANDROID_HOME/platform-tools:$PATH"
   ```
3. Sync web assets and build:
   ```bash
   npx cap sync android
   cd android
   ./gradlew.bat assembleRelease
   ```
4. The signed APK is at `android/app/build/outputs/apk/release/app-release.apk`. Copy it to `release/Rahid-English-Bengali-Dictionary-1.0.0.apk`.

> `android/keystore.properties` and `android/app/*.keystore` are excluded from git by `.gitignore`. They are not part of this public repository. If you build updates, use your own signing key and keep it private.

#### GitHub release workflow

The workflow in `.github/workflows/release.yml` builds the Windows installer, portable app and signed APK on GitHub Actions and attaches them to the `v1.0.0` release. Run it from **Actions → Build release files → Run workflow** on `main`. It reads the Android signing data from the repository secrets `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS` and `ANDROID_KEY_PASSWORD`.

## Checks performed for version 1.0.0

- Desktop UI in Microsoft Edge at 1440 × 920: home, search, save, synonym jump, About, Saved, dark mode and no-result state.
- Mobile UI at 390 × 844 with touch emulation: home, search, word detail, back navigation, About and no-result state; no horizontal overflow.
- Real Electron window: loaded the offline dictionary, showed 320,485 words, searched `cat` and returned `বিড়াল`; no console errors.
- Android APK: signed release build verified with `apksigner` and `aapt2` (package `com.rahid.englishbengalidictionary`, version 1.0.0, label, min/target SDK, permissions and launchable activity). The APK contains the offline web bundle, fonts and launcher icons. It has no `INTERNET` permission. It was **not** installed on a physical Android device or emulator for this build.
- Windows: the packaged app in `dist/windows/win-unpacked/` was launched and searched `cat` with no console errors. The portable `.exe` was launched and opened its window. The setup `.exe` metadata and embedded app were checked; the installer was not run on the build machine.
- Published GitHub release `v1.0.0`: all three files were downloaded and matched `SHA256SUMS.txt`. The published APK signature and metadata were re-checked. The published portable `.exe` was launched and opened a window titled “Rahid English to Bengali dictionary”.

## Credits and licenses

See [LICENSES.md](LICENSES.md) for the full texts and attribution. In short:

- **App code:** MIT License, © 2026 Rahid.
- **e2b_dictionary:** MIT License, © Towfik Ahmed Razin.
- **Word Voyager English–Bengali glossary:** CC BY-SA 4.0, © Tiyas Banerjee. The combined dictionary data is shared under CC BY-SA 4.0.
- **Hand-checked essentials:** MIT License, Rahid.
- **Fonts:** Fraunces, Outfit and Hind Siliguri under the SIL Open Font License 1.1.
- **Electron / Chromium:** MIT / BSD-style licenses; Electron's license files are included in the Windows app resources by electron-builder.

---

Made with care for curious minds. একটি শব্দ, একটি সেতু।
