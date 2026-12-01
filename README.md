# Flipbook Studio Frontend

Premium PDF-to-flipbook browser experience, built as a static frontend.


## Files
- `index.html` — structure and UI
- `styles.css` — responsive design and reader styles
- `app.js` — PDF.js rendering, reader controls, and Cloudflare API upload integration


## Deploy
This repository is intended for Cloudflare Pages or Workers Static Assets. Configure the API base in `app.js` if the API Worker URL changes.


## Current MVP
- PDF selection / drag-and-drop (25 MB cap)
- PDF rendering in-browser with PDF.js
- Page navigation, zoom, fullscreen, auto-flip, original-file download
- Upload request to `https://flipbook-studio-api.studio-andydecreative.workers.dev/api/upload`

The upload route currently assumes `POST /api/upload` with multipart fields `file` and `title`. Adjust this in `app.js` if your API's route or field names differ.
