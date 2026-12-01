# P07 Credit Risk Workbench on GitHub Pages

The public workbench lives at https://vishal2010s.github.io/credit-workbench/ after this change is merged and the existing Pages deployment succeeds.

## Files and deployment

This folder contains index.html, style.css, engine.js and app.js. The existing repository-root .nojekyll and Pages configuration serve these files directly; no build, dependencies, API keys or backend are required. Keep the four runtime files together. The portfolio stays at the repository root and its project card opens credit-workbench/.

This copy comes from the Sites source revision a62181e0687f4509ee2786bef5bb75c7645e5a0b. It uses relative assets and hash navigation so every section works within this subfolder. Future edits to the original hosted Site do not automatically update this copy.

## Move your saved work

1. Open the original workbench at https://p07-credit-workbench.vvish2010.chatgpt.site/ in the browser profile where your work is saved.
2. Select **Export audit** and save the JSON privately.
3. After deployment, open the GitHub Pages workbench.
4. Open **Decision & exception log**, find **Restore an audit JSON**, and choose your export. Confirm replacement only after reviewing the file.
5. Reattach the raw and scored CSV files as needed; they are held in session memory and are not bundled in the export.

Browser settings, notes and aggregate outputs use localStorage, scoped to the browser profile and origin. The old and new domains have separate stores. Exporting does not move or erase the original records. Import replaces the records in the destination browser. CSVs are processed locally and are not uploaded by the workbench. Do not commit audit exports, CSVs or personal case notes to this public repository.

## Public access and scope

This GitHub Pages copy is publicly accessible without the original Site's sign-in or access restrictions. It ships only the application code and empty initial state, not private browser records or source data. The existing Sites publication and its audience are unchanged.

The workbench supports CSV profiling, target/eligibility checks, underwriting notes, imported-score evaluation and project evidence. It does not train models or calculate model SHAP values directly; review its in-app explanations before interpreting outputs.

## Verify after merging

Wait for the Pages workflow to succeed. Open the workbench in a fresh tab, visit each section, select a small sample CSV and export an audit. Check the portfolio's seventh project link. If content looks stale, refresh the page.

Local checks for this migration cover the /credit-workbench/ subpath, all nine sections, asset loading, CSV selection and audit export. They do not establish correctness of a credit model or validate real source datasets.
