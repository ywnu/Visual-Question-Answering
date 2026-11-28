# Aseel — Data Preparation & EDA

## Your responsibilities
Prepare train/validation image-question-answer examples, check images, and extend—not repeat—the existing EDA.

## Required data / dependencies
train.json, val.json, training and validation images; local configurable paths. No image uploads to GitHub.

## Expected deliverables
src/data_preparation.py; reproducible samples, data integrity counts, reference answers retained.

## Shared scope and priorities
**P0 — Mandatory: Bilingual VQA website.** A user uploads a photo, asks in Arabic or English, and receives a genuine model-generated text answer in the conversation. The website must function end to end.

**P1 — Mandatory: Voice interaction.** Users can ask by voice (speech-to-text) and listen to the AI answer (text-to-speech), in Arabic and English. Choose/test a speech stack early: browser Web Speech support is variable, so an alternative provider or service may be necessary. Verify mic consent, accessibility, secure hosting (HTTPS), and meaningful failure states.

**P2 — Optional, only after P0/P1 work: Live camera.** Camera preview with frame capture during questioning is the first optional implementation; continuous real-time video understanding is a harder extension. Do not block mandatory deliverables on P2.

**Actual backend contract (as of 28 November 2026):** `POST /ask` receives multipart fields `image` + `question`, and returns JSON including `answer`; `GET /health` includes `model_loaded` and service status. The earlier `/api/answer` and `/api/health` were planning-only routes. Hanan's BLIP backend is implemented, but final integrated Arabic/English and speech behavior remain unverified. See [Data Verification](Data%20Verification.md) for the fixed 100-case sample and handoff.

**Collaboration:** feature branches + reviewed PRs into `main`; preserve existing `main.py` (question-only answerability baseline). No datasets/images, weights, secrets, or virtual environments in Git. Train/validation images and annotations come from https://vizwiz.org/tasks-and-datasets/vqa/ under its terms. The separate frontend/backend branches previously passed one **local English BLIP image → typed question → answer → audible playback** test; speech recognition failed in that environment and final integrated bilingual acceptance remains pending. This branch itself contains the data-processing work, not the website.
