# Personal Website

A simple, modern personal website built with plain HTML and CSS.

## 1) Files in this project

- `index.html` — Main webpage content (name header, bio section, what-I-do list, contact section).
- `style.css` — Styling for layout, typography, spacing, colors, and responsiveness.
- `package.json` — Includes an easy `npm run preview` command for local preview.
- `README.md` — Project documentation and publishing steps.

## 2) How to preview it locally

### Fastest option (recommended)

1. Open a terminal in this repository.
2. Start the preview server:

   ```bash
   npm run preview
   ```

3. Open `http://localhost:8000` in your browser.
4. Press `Ctrl + C` to stop the server.

### Alternative (no npm)

```bash
python3 -m http.server 8000
```

Then open `http://localhost:8000`.

## 3) Publish with GitHub Pages (step-by-step)

1. Push your repository to GitHub.
2. Open the repository on GitHub.
3. Click **Settings**.
4. In the left sidebar, click **Pages**.
5. In **Build and deployment**:
   - Set **Source** to **Deploy from a branch**.
   - Choose your default branch (usually `main`).
   - Choose folder `/ (root)`.
6. Click **Save**.
7. Wait for GitHub Pages to deploy (about 1–2 minutes).
8. Open the site URL shown in the Pages section (usually `https://<username>.github.io/<repo-name>/`).

Every push to the selected branch will automatically publish updates.
