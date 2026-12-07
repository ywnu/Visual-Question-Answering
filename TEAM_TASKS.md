# Team tasks

## Confirmed assignments

### Aseel — Data Preparation & EDA
- Maintain the VizWiz training and validation records and shared evaluation samples.
- Map image filenames to questions and reference answers; check missing or corrupt entries.
- Keep training and validation preparation reproducible and separate to avoid data leakage.
- Document local dataset paths; do not upload image archives or private datasets.

### Jumanah — VQA Model Development
- Maintain the actual image-question-answering model implementation.
- Run model inference and provide reproducible BLIP/Qwen outputs, model settings, and runtime notes.
- Coordinate model selection and technical limitations with Deem.
- Keep model-development changes on the model branch and use reviewed pull requests.

### Deem — Model Training & Evaluation, Frontend & Accessibility, Orb V12 & Final Integration
- **Model Training & Evaluation:** maintain the answerability baseline results; review the shared 100-item BLIP/Qwen evaluation, scoring limitations, qualitative failure cases, and final evaluation write-up.
- **Frontend:** own the user-facing interface, Arabic/English behavior, Live Vision interactions, and frontend integration with the backend API.
- **Accessibility:** verify labels, keyboard navigation, focus behavior, status announcements, screen-reader behavior, reduced motion, and responsive layouts.
- **Orb V12:** own the frontend integration of the Blender V12 asset, the five UI states, transitions, audio-reactive behavior, fallback, and lifecycle checks.
- **Final Integration & Release QA:** verify that the frontend, selected model, API, voice features, and Orb work together; maintain acceptance evidence and the release checklist.
- Coordinate with Jumanah for model outputs, Hanan for backend/API behavior, and Aseel for the evaluation sample and reference data.

### Hanan — Backend & Integration
- Own the backend API, model-serving integration, request validation, error handling, and deployment configuration.
- Coordinate API contracts and end-to-end verification with Deem and Jumanah.

### Bayader — Accessibility Review Support
- Support Deem with independent accessibility review and manual checks when available.
- Report issues with clear reproduction steps; do not assume ownership of Deem's frontend or Orb deliverables.

## Working rules
- Each owner works on her feature branch.
- Use pull requests and review before merging into shared release branches.
- Agree on image/question/answer and API contracts before integration.
- Do not overwrite another owner's in-progress branch or merge without review.
- Large VizWiz images, private datasets, secrets, and trained model artifacts stay outside GitHub.
