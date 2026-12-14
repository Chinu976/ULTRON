# ULTRON — Offline-first Android AI assistant

ULTRON is being built to run its language model locally on Android. The app does not call an AI API.

## Current implementation

- Local GGUF inference through `llama.rn` (llama.cpp).
- First-run download of Qwen2.5-0.5B-Instruct Q4_K_M (about 491 MB), staged in a temporary file and promoted only after the download completes.
- Recovery from interrupted or truncated downloads, including cleanup of stale partial files.
- Deduplicated model initialization to prevent concurrent native model loads.
- Bengali chat prompt and Android text-to-speech output.
- Push-to-talk speech input using the Android speech recognition service.
- Chat context is kept in the current app session.

## Important notes

- The model download needs internet once. After it is stored on the phone, text generation is local.
- Speech recognition is provided by Android's installed recognition service. Bengali availability and fully offline recognition depend on the phone's installed language pack/service; the app cannot guarantee offline voice input on every device.
- Text-to-speech uses the Android speech engine and Bengali voice availability depends on installed voices.
- The first native Android build is required. **Expo Go cannot load the native llama.rn or speech-recognition modules.**
- The 491 MB model is separate from the APK. Keep enough free storage for the download and temporary files.
- This 0.5B model is intentionally small. It is not as capable as a large cloud assistant and can make mistakes.

## Build

Install dependencies and generate the native Android project:

```bash
npm install
npx expo prebuild --platform android
cd android
./gradlew assembleRelease
```

The release APK is produced at:

`android/app/build/outputs/apk/release/app-release.apk`

A GitHub Actions workflow is included to build the APK on a hosted runner when code is pushed to `main` or when manually started from the Actions tab. The build workflow is configured in `.github/workflows/android-apk.yml`.

## Model source

Qwen2.5-0.5B-Instruct GGUF, Q4_K_M quantization:
https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF

Check the model card and license before redistributing the model file.


## Tests

Run the model download and recovery regression tests with:

```bash
npm test
```

The GitHub Actions workflow runs these tests before building the Android APK, on pushes to `main` and on pull requests targeting `main`.
