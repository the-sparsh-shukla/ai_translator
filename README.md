# Translator App

Pinnacle Labs AI Internship 2026 — Project 2

This is a small, client-side translator built with plain HTML, CSS, and JavaScript. It translates text between 35+ languages through free public translation APIs (MyMemory, with Google Translate's free endpoint as an automatic fallback) — no API key, no backend, everything happens in the browser.

**Live demo:** https://the-sparsh-shukla.github.io/ai_translator/ — free to use, no API key or sign-up needed.

---

## Features

- Translate between 35+ languages
- Auto language detection
- Swap source and target language
- Translation history (last 10 entries, click to reload)
- Copy translations to the clipboard
- Text-to-speech for input and output (browser Web Speech API)
- Example phrases to try
- Character counter (up to 3000 characters)
- `Ctrl+Enter` shortcut to submit

---

## Tech

- HTML, CSS, JavaScript — no build step required
- MyMemory API for translation (free, no key), Google Translate endpoint as fallback
- Browser Web Speech API for TTS
- Google Fonts (Inter)

---

## Run locally

Open `index.html` in a browser — no server required.

To clone the repo:

```bash
git clone https://github.com/the-sparsh-shukla/ai_translator.git
cd ai_translator
# then open index.html in your browser
```

Or serve the folder locally:

```bash
python -m http.server 3000
```

---

## No API key needed

Translation uses the free MyMemory API directly from the browser, with the Google Translate web endpoint as an automatic fallback if MyMemory fails or its quota finishes. Auto Detect uses each service's own language detection, and long texts are split into smaller requests automatically.

Free-tier notes: MyMemory allows only a limited daily quota for anonymous use, and the Google endpoint is unofficial, so it can occasionally rate-limit. If both services fail, the app shows an error message instead of hanging.

This project is fully client-side — there is no backend.

## File structure

```
ai_translator/
├── index.html      # main UI
├── src/
│   ├── app.js      # logic: API calls, history, TTS, swap, etc.
│   └── style.css   # styles
└── README.md
```

---

## Planned improvements

- PDF / file translation
- Image translation (OCR + translate)
- Persist history across reloads
- Pronunciation hints for difficult languages
- Dark mode

---

## Notes / What I learned

- Calling free translation APIs directly from the browser (CORS-friendly endpoints, chunking long text)
- Building graceful fallbacks and error states when a free service is busy
- Using the Web Speech API for in-browser TTS
- Handling edge cases when swapping languages with auto-detect enabled

---

Made by Sparsh Shukla · GitHub: the-sparsh-shukla · Pinnacle Labs AI Internship 2026

