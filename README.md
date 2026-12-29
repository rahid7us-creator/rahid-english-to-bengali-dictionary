# Rahid English to Bengali dictionary

**Rahid English to Bengali dictionary** is an old-style, fully offline talking English–Bengali dictionary. It looks back to the Windows 95 era of dictionary software and is made phone-first for modern large screens such as the Samsung Galaxy S26 Ultra.

The same shared interface is packaged as an Android app and a Windows desktop app.

![Rahid English to Bengali dictionary retro main menu](screenshots/desktop-home.png)

More screenshots are in the [`screenshots/`](screenshots/) folder: the black-and-green dictionary screen, quiz screens, grammar guide, word cards and mobile views.

## Download and install

Download the ready-to-use files from the [Releases page](https://github.com/rahid7us-creator/rahid-english-to-bengali-dictionary/releases/latest).

| File | What it is |
| --- | --- |
| `Rahid-English-Bengali-Dictionary-2.1.0.apk` | Signed Android app for phones and tablets (Android 8.0 or newer). Portrait layout. Recommended for the Galaxy S26 Ultra. |
| `Rahid-English-Bengali-Dictionary-Setup-2.1.0.exe` | Windows 10/11 (64-bit) installer. Creates a Start-menu entry and a desktop shortcut. |
| `Rahid-English-Bengali-Dictionary-Portable-2.1.0.exe` | Windows 10/11 (64-bit) portable app. No installation needed. |
| `SHA256SUMS.txt` | SHA-256 checksums for the three files above. |

Local builds are written to the `release/` folder (the binaries are not tracked in git).

### Install on Android (phone)

1. Copy `Rahid-English-Bengali-Dictionary-2.1.0.apk` to your phone.
2. Open the file. If Android asks, allow **Install unknown apps** for the file manager or browser you use.
3. Open **Rahid English to Bengali dictionary** from the app list. It needs no internet connection.

The app installs as version 2.1.0 (version code 3) with the same package ID and signing key as version 1.0.0, so it can update an older install.

### Install on Windows

1. Run `Rahid-English-Bengali-Dictionary-Setup-2.1.0.exe` (or the portable `.exe`).
2. Windows may show a SmartScreen warning because the build is not code-signed. Choose **More info → Run anyway**.
3. Open **Rahid English to Bengali dictionary** from the Start menu, desktop, or the portable file.

## What the app does

- **Classic Windows-style screens** — blue title bars, gray beveled buttons, blue group panels, a black dictionary screen with a neon-green word list and a white meaning paper.
- **Main Menu like the old dictionary software** — two columns, *Vocabulary* and *Dictionary*, with the old `rahid7us @ yahoo.com` footer and a `LEARN · DISCOVER · EXCEL` banner.
- **English to Bengali** — search **320,485 English words** offline. Full entries show Bengali meanings, English definitions, synonyms and antonyms. Extended entries show Bengali meanings only.
- **Bengali to English** — type a Bengali word or meaning to find English entries. This search covers the **20,145 full entries**.
- **English to English** — read English definitions, synonyms and antonyms from the full entries.
- **Saved Words** — save words with the SAVE button. Saved words stay on your device in local storage.
- **Talking dictionary** — the SOUND button speaks the English word. On Android it uses the phone’s own text-to-speech voice through a small native bridge. On Windows it uses the Electron speech voice when available.
- **COPY** — copy the word with its Bengali meaning.
- **Multimedia Vocabulary** — talking word cards for everyday and advanced words.
- **TOEFL, GRE, SAT, IELTS** — advanced word cards for exam practice (an advanced word list, not official exam papers).
- **Structural Grammar** — a quick guide with six tabs: Parts of Speech, Sentences, Articles, Tenses, Prepositions and Common Mistakes.
- **Antonyms Quiz, Synonyms Test and Vocabulary Test** — 15-question quizzes with the tall 1–15 question list, colored option bars, Results box, right/wrong record, score, next question and review of answered questions.
- **HELP and ABOUT** — old-style Help dialog and an About page with statistics, credits and licenses.
- **Phone-first layout for large screens** — designed for a tall 1440 × 3120-class display (Galaxy S26 Ultra): portrait full-screen window, safe-area padding, large touch targets, no horizontal overflow at 360 px and up, and crisp 1 px bevels that stay sharp on high-DPI screens.
- **Fast and light** — no heavy blur, no background animation and no web fonts beyond four small bundled files. Scrolling stays smooth on 120 Hz screens.
- **Fonts bundled offline** — W95FA (Windows 95-style interface letters) and Hind Siliguri (Bengali).
- **No account, no ads, no analytics, no internet permission on Android.** The Windows shell has no network features in the app itself.

## Dictionary data

| Part | Count | Source |
| --- | --- | --- |
| Full entries | 20,145 | [e2b_dictionary](https://github.com/towfikahmed0/e2b_dictionary) by Towfik Ahmed Razin (MIT), plus hand-checked essentials |
| Extended glossary | 300,340 | [Word Voyager English–Bengali glossary](https://www.kaggle.com/datasets/tiyasb/over-315k-english-words-with-bengali-meaning) by Tiyas Banerjee (CC BY-SA 4.0) |
| Hand-checked essentials | 107 | Rahid (MIT) |

The build script (`scripts/build_dictionary.py`) cleans both sources, removes duplicate keys, keeps reliable meanings for common short words, and adds hand-checked essentials. The single generated bundle is `src/data/dictionary.js` (about 32 MB) and it is included in this repository.

> **Note on extended entries:** The extended glossary is very broad. Entries from it show a Bengali meaning only; they do not have English definitions, synonyms or antonyms. The source line at the bottom of the meaning paper shows where the entry came from.

## Project layout

```
.
├─ src/                      Shared offline web UI
│  ├─ index.html
│  ├─ styles.css             Retro Windows 95-style layout and phone tuning
│  ├─ app.js                 Screens, search, quizzes, grammar, TTS helpers
│  ├─ assets/                Icons and bundled fonts
│  └─ data/dictionary.js     Generated dictionary bundle
├─ electron/main.cjs         Windows desktop shell
├─ android/                  Capacitor Android project
│  └─ app/src/main/java/com/rahid/englishbengalidictionary/MainActivity.java
├─ build/                    Generated app icons (.png, .ico, .svg)
├─ scripts/
│  ├─ build_dictionary.py    Builds the dictionary bundle
│  ├─ make_icons.mjs         Generates Windows/Android icons and splash screens
│  ├─ create_keystore.py     Creates the local Android release key once
│  ├─ serve.mjs              Local preview server
│  ├─ check_ui.mjs           Browser checks (desktop + 412 px and 360 px mobile)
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
- Python 3.10 or newer (only to rebuild dictionary data)
- JDK 21
- Android SDK with Platform 37 and Build-Tools 37.0.0
- Network access on the first build (to download Electron, Gradle and Maven dependencies)

### Commands

```bash
npm install
npm run preview           # http://127.0.0.1:4173
npm start                 # run the Electron app (960 × 860 retro desktop window)
npm run check:ui          # browser checks in Edge (desktop + phone sizes)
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
4. The signed APK is at `android/app/build/outputs/apk/release/app-release.apk`. Copy it to `release/Rahid-English-Bengali-Dictionary-2.1.0.apk`.

> `android/keystore.properties` and `android/app/*.keystore` are excluded from git by `.gitignore`. They are not part of this public repository. If you build updates, use your own signing key and keep it private.

#### Phone optimisation notes

- Android activity is locked to portrait and uses edge-to-edge layout with CSS `env(safe-area-inset-*)` padding.
- The input uses `windowSoftInputMode="adjustResize"` and sits near the top so the keyboard does not cover the word or the meaning.
- Lists and the meaning paper scroll inside fixed areas; the main controls stay within the screen on tall phones.
- Android text-to-speech is provided by a small `RahidTTS` JavaScript bridge in `MainActivity.java`; it queues a word if the phone’s TTS engine is still starting. The manifest declares the Android 11+ TTS service query.
- No INTERNET permission is requested. Everything is local and offline.

#### GitHub release workflow

The workflow in `.github/workflows/release.yml` builds the Windows installer, portable app and signed APK on GitHub Actions and attaches them to the `v2.1.0` release. Run it from **Actions → Build release files → Run workflow** on `main`. It reads the Android signing data from the repository secrets `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS` and `ANDROID_KEY_PASSWORD`.

## Changes in version 2.1.0

- The quiz start screen now matches the old style: the prompt, empty word box and empty colored option bars show before **PRESS START**.
- The question list is one tall numbered column on phones and on desktop, like the original quiz screen.
- Reviewing an answered question now shows the correct answer again.
- You can jump between questions from the numbered list and still return to the current question.
- Pressing **Enter** in the dictionary search closes the on-screen keyboard.
- Choosing a browse letter in the dictionary opens the first word of that letter.
- The dictionary window title is now simply **Dictionary**, and the menu footer is clean like the old software.
- The menu, dictionary and quiz screens are closer to your pictures: blue steel menu buttons, blue group labels, book marks beside the Bengali dictionary title, original **CONTROL** button colors and a 3-column desktop dictionary and quiz layout.

## Checks performed for version 2.1.0

- Desktop browser flow in Microsoft Edge at 1440 × 920: main menu, all four dictionary modes, browse letter, Enter key focus, saved words, vocabulary cards and category switch, grammar tabs, full 15-question runs of the antonym, synonym and vocabulary quizzes, review of answered questions, About and Help. **168 checks passed** with no console errors.
- Phone browser flow at 412 × 915 (Galaxy S26 Ultra-class viewport) with touch emulation: menu, dictionary search, Bengali example search, SAVE, COPY, SOUND, Saved Words (also after a page reload), vocabulary cards, exam vocabulary, grammar, quizzes, About and Help; no horizontal overflow and no console errors.
- Small-phone check at 360 × 800: menu, dictionary and quiz fit without horizontal overflow.
- The Android speech bridge call was tested with a stand-in bridge; the word `cat` reached the bridge. The Web Speech fallback was checked on the phone flow.
- Full 15-question quiz runs completed for all three quiz types. Every question had 4 filled and different options. English-to-Bengali search (`cat` → বিড়াল), Bengali-to-English search (`বিড়াল` → cat), English definitions and related-word jumps were verified.
- Published Android APK (from the GitHub Actions build) verified with `apksigner` and `aapt2`: package `com.rahid.englishbengalidictionary`, version 2.1.0 (code 3), portrait activity, TTS service query, valid signature with the release key, no `INTERNET` permission. It was **not** installed on a physical phone or emulator for this build, so the native text-to-speech bridge has been compile-checked but not heard on a device.
- Published Windows files: checksums verified; setup and portable file metadata show version 2.1.0 and the product name; the portable `.exe` launched and opened a responding window titled “Rahid English to Bengali dictionary”, and its bundled app files contain the v2.1.0 retro interface and fonts. The installer was not run on the build machine and the Windows files are not code-signed.
- Published GitHub release `v2.1.0`: all release files were downloaded and matched `SHA256SUMS.txt`.

## Credits and licenses

See [LICENSES.md](LICENSES.md) for the full texts and attribution. In short:

- **App code:** MIT License, © 2026 Rahid.
- **e2b_dictionary:** MIT License, © Towfik Ahmed Razin.
- **Word Voyager English–Bengali glossary:** CC BY-SA 4.0, © Tiyas Banerjee. The combined dictionary data is shared under CC BY-SA 4.0.
- **Hand-checked essentials:** MIT License, Rahid.
- **Fonts:** W95FA by Arne Ekberg (MadeByArne.com) and Hind Siliguri by the Hind Siliguri Project Authors, under the SIL Open Font License 1.1.
- **Runtime:** Electron and Capacitor under the MIT License.

Made by Rahid · rahid7us @ yahoo.com
