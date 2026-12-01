# HTML Source Entries

The root `index.html` remains the conventional homepage entry. Other documents
are grouped here:

- `design/`: published design-guide entry markers.
- `projects/`: published project entry markers.
- `404.html`: published error-page entry marker.
- `archive/`: development-only CV, publications and spatial-study documents.

Published markers contain no page layout; edit `src/pages/` and `contents/`.
`build/html-entries.js` maps source paths independently of public URLs.
Vite serves the existing `/design.html`, `/dodgeui.html`, `/cv.html`, etc. routes
in development and emits published documents directly into `dist/`.
Archives are not production inputs. Links should use public URLs, not `/html/`.
