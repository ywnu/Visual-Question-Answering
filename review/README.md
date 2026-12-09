# VizWiz VQA — Data preparation and evaluation samples

Aseel's work on `feature/data` prepares English VizWiz image–question records for a binary task: can the question be answered from the photo? The branch contains a question-only baseline, exploratory analysis, prepared splits and a checked evaluation sample. The sample is ready for model evaluation. No generative VQA score is reported.

## Data and setup

Obtain the annotations and photos under the [VizWiz VQA terms](https://vizwiz.org/tasks-and-datasets/vqa/). Place `train.json` and `val.json` in `data/`, training photos in `data/images/`, and validation photos in `data/images_val/`. Each labeled record includes an image filename, question, reference answers, answer type and binary label (1 = answerable). The test annotations lack labels. Use the official training and validation splits for preparation.

From the repository root, install the dependencies:

```bash
python -m pip install pandas numpy matplotlib scikit-learn pillow
```

## 1. Establish the baseline

`python baseline_model.py` fits TF-IDF and class-balanced logistic regression using question text. The reported accuracy was 0.678 and macro-F1 was 0.63 on a stratified 20% holdout of the training annotations (4,105 questions, seed 42). Always predicting “answerable” scores about 73% there. These metrics measure binary classification on that holdout. They do not measure generated-answer quality or performance on the official validation split.

## 2. Explore questions, then prepare the full records

`python data_prep_eda.py` compares the official splits. Its training-only correlation plot, `outputs/eda_plots/09_feature_correlation.png`, covers seven text features. Character count had the largest reported absolute Pearson correlation (about −0.14). Longer questions were less often answerable. The optional wrapper `complete_task.py` runs the baseline and this first analysis only.

For the original preparation workflow, run:

```bash
python src/data_preparation.py
```

The script cleans required fields, invalid labels and duplicate or conflicting image–question pairs. It retains original answers and normalized references, checks image readability and split overlap, and writes prepared CSV/JSON files, samples, reports and plots under `outputs/data_preparation/`. Use `--data-dir`, `--train-images`, `--val-images` and `--output-dir` to override paths. The Week 12 revision is `week12/data_preparation.py`. Both versions default to the same output directory. Use separate output directories when comparing runs.

| Recorded result | Train | Validation |
|---|---:|---:|
| Retained records | 20,523 | 4,319 |
| Answerable | 14,991 (73.0%) | 2,934 (67.9%) |
| Mean words per question | 6.67 | 7.17 |
| Missing or unreadable images | 0 | 0 |
| Records without answers | 0 | 0 |
| Records with an unexpected answer count, original / Week 12 | 0 / 2 | 0 / 0 |

Both reports record zero shared images and zero shared image–question pairs across splits. The cause of the two training exceptions in the Week 12 report is unresolved. The preparation plot `plots/questions_feature_correlation.png` pools both splits and uses five features, excluding character count and average word length. Image sharpness and brightness distributions also differed by class. Thumbnail sharpness is a proxy, and these observations do not establish predictive superiority. Keep answer-derived fields, including reference answers, answer type, agreement and annotator confidence, out of answerability model inputs.

## 3. Prepare the Week 12 evaluation sample

Preparation produces two stratified samples of 500 using seed 42. The separate evaluation script reads the **full** `outputs/data_preparation/prepared/val_prepared.json` and images from `data/images_val/`. With those inputs in place, run from the repository root:

```bash
python week12/prepare_eval_sample.py
```

The script checks required fields, labels and reference lists, opens the images, samples by class and checks duplicate image–question pairs. The recorded run accepted all 4,319 validation records.

| Saved sample | Answerable | Unanswerable | Total |
|---|---:|---:|---:|
| Training | 365 | 135 | 500 |
| Validation | 340 | 160 | 500 |
| Evaluation from full validation | 68 | 32 | 100 |

The evaluation script writes `evaluation_sample_100_checked.json` and its CSV counterpart to `outputs/evaluation/`. The committed copies are in `week12/evaluation/`. JSON preserves reference answers as lists. CSV stores them as JSON strings. The helper `week12/chick_samplesjson.py` only counts the two 500-record files and contains a machine-specific path. The root image-folder helper is named `check_image_folder.py`. Image validation here means the files could be read. It does not establish that someone assessed their content.

## 4. Repository contents and reproducibility

The project policy keeps raw datasets, photos, weights, secrets and environments out of Git. The reviewed branch nevertheless tracks derived records, samples, plots and reports under `outputs/` and `week12/`. Some reports contain local paths. The current ignore rules cover `data/` but do not exclude those output trees. Check the dataset terms before redistributing derived records.

This review checked the branch tree, script paths, saved reports and sample counts at [commit 50798b2](https://github.com/ywnu/Visual-Question-Answering/tree/50798b242a46a113bef22c5ad886c650349aefa3). The documented commands were checked against source. The pipeline, model and image checks were not rerun for this draft.

## 5. Planned bilingual product

The planned website accepts a photo and an Arabic or English question and returns a model-generated answer in the conversation. The proposed API accepts multipart `image` and `question` fields at `POST /api/answer`, returning `{"answer":"..."}` or `{"error":"..."}`. The proposed `GET /api/health` returns `{"status":"ok"}`.

Bilingual speech input and spoken answers are required. Test Arabic and English speech support early, provide a fallback if browser support is insufficient, request microphone consent, use HTTPS, and provide screen-reader support and clear error states. Camera preview and frame capture are optional after the website and voice flows work. Continuous video understanding is a later extension. The branch contains no working website, speech service or hosted API. The team's integration plan uses feature branches and reviewed pull requests.
