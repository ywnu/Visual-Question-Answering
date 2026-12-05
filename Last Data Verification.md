# Last Data Verification

## العربية

### 1. النطاق ومصادر التوثيق

يوثّق هذا التسليم العمل على بيانات VizWiz الإنجليزية، من فحص الصور والأسئلة إلى تجهيز عينة ثابتة لتقييم النماذج. نقطة البداية هي **تصنيف قابلية الإجابة**: هل يمكن الإجابة عن السؤال من الصورة؟ أما تقييم BLIP وQwen فيقارن الإجابات التي يولّدها كل نموذج بالإجابات المرجعية.

النسخة المقروءة هي الفرع `docs/aseel-week15-handoff` عند `f0834a11653c44c33d5afbccab3bb5357ea10497`، وتضم 84 ملفًا متتبّعًا. اقتصرت مراجعة هذه المسودة على قراءة الفرع. أُدرجت نتيجة التدقيق المحلي من لقطة مخرجات التشغيل، وأُبقيت روابط تقارير الفريق كما وردت في توثيق التسليم دون فتح فروعها. لم تُشغّل سكربتات أو اختبارات أثناء المراجعة. [شجرة النسخة المقروءة](https://github.com/ywnu/Visual-Question-Answering/tree/f0834a11653c44c33d5afbccab3bb5357ea10497)

| ملف التوثيق | دوره |
|---|---|
| [README.md](README.md) و[README_AR.md](README_AR.md) | نطاق العمل وأولويات المنتج بالإنجليزية والعربية، بما فيها الموقع ثنائي اللغة والصوت وإتاحة الاستخدام. |
| [README_data.md](README_data.md) | إعداد البيانات، وتجربة النموذج المرجعي، والتحليل الاستكشافي، وخطوات التجهيز والقيود المنهجية. |
| `Data Verification.md` | يجمع أدلة التجهيز، ونتيجة تدقيق الإجابات، ومصدر عينة التقييم، وحالة التكامل عند التسليم. |
| [week12/README12.md](week12/README12.md) | يشرح مرحلتي أخذ العينات، وفحوص الصور والسجلات، وملفات التقييم المحفوظة. |

### 2. من ملفات المصدر إلى التحليل الاستكشافي

تُحفظ التعليقات التوضيحية المحلية في `data/train.json` و`data/val.json`، وصور التدريب في `data/images/` وصور التحقق في `data/images_val/`. تبقى الصور والأرشيفات الخام خارج Git، بينما يتتبّع الفرع ملفات CSV وJSON مشتقة، منها بيانات مجهزة وعينات تحتوي على أسئلة وإجابات مرجعية. [قواعد التجاهل](.gitignore) · [مصدر بيانات VizWiz وشروط استخدامها](https://vizwiz.org/tasks-and-datasets/vqa/)

| الملف | وظيفته |
|---|---|
| `extract_images.py` و`extract_val.py` | يستخرج الأول صور التدريب والثاني صور التحقق من الأرشيف المحلي إلى مجلد كل تقسيم. مسارا الأرشيفين خاصان بالجهاز. |
| `check_data.py` | يعرض عدد سجلات التدريب والتحقق والاختبار، وحقول السجل الأول، ونسبة القابلية للإجابة عند وجود التصنيف. |
| `check_image_folder.py` | يقارن أسماء صور التدريب بالملفات الموجودة ويعرض أعداد الصور المطابقة والملفات الإضافية وامتداداتها. |
| `baseline_model.py` | يدرّب مصنّف TF-IDF وانحدار لوجستي بأوزان فئات متوازنة على نص السؤال. يقيس أداء التصنيف على جزء طبقي مقتطع من التدريب حجمه 20%، مستقل عن تقسيم التحقق الرسمي. |
| `data_prep_eda.py` | يحلل التدريب والتحقق الرسميين، ويشتق خصائص نصية ويكتب جداول ورسوم التحليل الاستكشافي. |
| `complete_task.py` | يشغّل `baseline_model.py` ثم `data_prep_eda.py`. ينتهي نطاقه عند هاتين المرحلتين. |
| `filestest.py` | يفحص عينتي التدريب والتحقق، ويعرض عدد السجلات ونسبة القابلية للإجابة وعدد الصور الفريدة في كل عينة، ثم يعرض حقولًا من مثال تدريبي. |
| `src/data_preparation.py` | ينظف السجلات، ويحتفظ بالإجابات المرجعية، ويفحص الصور والتداخل بين التقسيمين، ويجهز العينات والتقارير. مخرجات التجهيز وأرقام التسليم المعتمدة أدناه مأخوذة من **الأسبوع 12**. |

### 3. مخرجات النموذج المرجعي والتحليل الاستكشافي

يعرض [answerable_distribution.png](https://github.com/ywnu/Visual-Question-Answering/blob/f0834a11653c44c33d5afbccab3bb5357ea10497/outputs/answerable_distribution.png) ([المصدر](https://github.com/ywnu/Visual-Question-Answering/blob/f0834a11653c44c33d5afbccab3bb5357ea10497/baseline_model.py#L60-L75)) توزيع فئتي القابلية للإجابة في **التدريب**. ويعرض [confusion_matrix.png](https://github.com/ywnu/Visual-Question-Answering/blob/f0834a11653c44c33d5afbccab3bb5357ea10497/outputs/confusion_matrix.png) ([المصدر](https://github.com/ywnu/Visual-Question-Answering/blob/f0834a11653c44c33d5afbccab3bb5357ea10497/baseline_model.py#L104-L190)) أخطاء المصنّف وإصاباته على **الجزء المقتطع من التدريب**. أما `outputs/data_preparation_output.txt` فهو سجل تشغيل محفوظ فقط.

تضم [رسوم التحليل الاستكشافي](outputs/eda_plots/) عشرة ملفات:

| الموضوع | الملفات | الوصف |
|---|---|---|
| توازن الفئات بين التدريب والتحقق | [01_class_share_train_vs_val.png](https://github.com/ywnu/Visual-Question-Answering/blob/f0834a11653c44c33d5afbccab3bb5357ea10497/outputs/eda_plots/01_class_share_train_vs_val.png) ([المصدر](https://github.com/ywnu/Visual-Question-Answering/blob/f0834a11653c44c33d5afbccab3bb5357ea10497/data_prep_eda.py#L170-L179)) | يقارن نسبة القابل للإجابة وغير القابل للإجابة في كل تقسيم. |
| طول السؤال حسب الفئة، بالكلمات والمحارف والتوزيع الصندوقي | [02_word_count_by_class.png](https://github.com/ywnu/Visual-Question-Answering/blob/f0834a11653c44c33d5afbccab3bb5357ea10497/outputs/eda_plots/02_word_count_by_class.png) ([المصدر](https://github.com/ywnu/Visual-Question-Answering/blob/f0834a11653c44c33d5afbccab3bb5357ea10497/data_prep_eda.py#L181-L197))، [03_char_count_by_class.png](https://github.com/ywnu/Visual-Question-Answering/blob/f0834a11653c44c33d5afbccab3bb5357ea10497/outputs/eda_plots/03_char_count_by_class.png) ([المصدر](https://github.com/ywnu/Visual-Question-Answering/blob/f0834a11653c44c33d5afbccab3bb5357ea10497/data_prep_eda.py#L181-L199))، [04_word_count_boxplot.png](https://github.com/ywnu/Visual-Question-Answering/blob/f0834a11653c44c33d5afbccab3bb5357ea10497/outputs/eda_plots/04_word_count_boxplot.png) ([المصدر](https://github.com/ywnu/Visual-Question-Answering/blob/f0834a11653c44c33d5afbccab3bb5357ea10497/data_prep_eda.py#L201-L208)) | يقارن طول أسئلة التدريب بين الفئتين بالكلمات والمحارف، ويعرض المخطط الصندوقي وسيط عدد الكلمات وتوزيعه. |
| بدايات الأسئلة والكلمات المفردة وأزواج الكلمات وارتباط المفردات بالفئة | [05_first_words.png](https://github.com/ywnu/Visual-Question-Answering/blob/f0834a11653c44c33d5afbccab3bb5357ea10497/outputs/eda_plots/05_first_words.png) ([المصدر](https://github.com/ywnu/Visual-Question-Answering/blob/f0834a11653c44c33d5afbccab3bb5357ea10497/data_prep_eda.py#L210-L221))، [06_top_words_by_class.png](https://github.com/ywnu/Visual-Question-Answering/blob/f0834a11653c44c33d5afbccab3bb5357ea10497/outputs/eda_plots/06_top_words_by_class.png) ([المصدر](https://github.com/ywnu/Visual-Question-Answering/blob/f0834a11653c44c33d5afbccab3bb5357ea10497/data_prep_eda.py#L225-L242))، [06_top_bigrams_by_class.png](https://github.com/ywnu/Visual-Question-Answering/blob/f0834a11653c44c33d5afbccab3bb5357ea10497/outputs/eda_plots/06_top_bigrams_by_class.png) ([المصدر](https://github.com/ywnu/Visual-Question-Answering/blob/f0834a11653c44c33d5afbccab3bb5357ea10497/data_prep_eda.py#L225-L242))، [07_word_log_odds.png](https://github.com/ywnu/Visual-Question-Answering/blob/f0834a11653c44c33d5afbccab3bb5357ea10497/outputs/eda_plots/07_word_log_odds.png) ([المصدر](https://github.com/ywnu/Visual-Question-Answering/blob/f0834a11653c44c33d5afbccab3bb5357ea10497/data_prep_eda.py#L244-L262)) | يعرض نسب القابلية بحسب بداية السؤال، وشيوع الكلمات المفردة والمتجاورة، والكلمات الأكثر ارتباطًا بكل فئة في التدريب. |
| نسبة القابلية حسب طول السؤال، وارتباط سبع خصائص نصية بالتصنيف في التدريب | [08_answerable_rate_by_length.png](https://github.com/ywnu/Visual-Question-Answering/blob/f0834a11653c44c33d5afbccab3bb5357ea10497/outputs/eda_plots/08_answerable_rate_by_length.png) ([المصدر](https://github.com/ywnu/Visual-Question-Answering/blob/f0834a11653c44c33d5afbccab3bb5357ea10497/data_prep_eda.py#L264-L277))، [09_feature_correlation.png](https://github.com/ywnu/Visual-Question-Answering/blob/f0834a11653c44c33d5afbccab3bb5357ea10497/outputs/eda_plots/09_feature_correlation.png) ([المصدر](https://github.com/ywnu/Visual-Question-Answering/blob/f0834a11653c44c33d5afbccab3bb5357ea10497/data_prep_eda.py#L280-L286)) | يعرض نسبة القابلية للإجابة بحسب نطاق طول السؤال، وارتباط بيرسون لسبع خصائص نصية بالتصنيف في التدريب فقط. |

تضم [جداول التحليل الاستكشافي](outputs/prepared/) أربعة ملفات. `train.csv` يحوي صفوف التدريب وخصائص السؤال ومؤشر وجود الصورة، و`val.csv` يحوي الحقول المقابلة للتحقق. يلخّص `class_balance.csv` أعداد الفئتين ونسبهما، ويقارن `split_comparison.csv` خصائص التقسيمين. تخدم هذه الجداول تحليل السؤال والتصنيف. ولتتبّع الإجابات المرجعية أو مصدر عينة التقييم، تُستخدم ملفات `week12/` التالية.

### 4. تجهيز الأسبوع 12 وعينة التقييم الثابتة

يسجّل تقرير الأسبوع 12 **20,523 سجل تدريب و4,319 سجل تحقق** بعد التجهيز. أُخذت عينة طبقية من **500 سجل لكل تقسيم** بالبذرة `42`. ثم اختيرت **100 حالة من كامل سجلات التحقق المجهزة البالغ عددها 4,319** بعد فحص الصور. عينة التحقق ذات الـ500 سجل مخرج منفصل. تضم عينة التقييم الثابتة **68 حالة قابلة للإجابة و32 غير قابلة**. [تقرير السلامة](week12/reports/integrity_report.json) · [دليل أخذ العينات](week12/README12.md)

| العنصر داخل `week12/` | دوره |
|---|---|
| `data_preparation.py` | ينظف السجلات، ويحتفظ بالإجابات المرجعية، ويفحص الصور، ويكتب البيانات المجهزة والعينات الطبقية والتقارير والرسوم. |
| `chick_samplesjson.py` | يقرأ ملفي العينتين ويطبع عدد سجلات كل منهما. يحتوي مسارًا محليًا ثابتًا. |
| `prepare_eval_sample.py` | يقرأ ملف التحقق المجهز الكامل، ويتحقق من الحقول والتصنيفات وقوائم الإجابات وإمكانية فتح الصور، ثم يسحب 100 حالة طبقيًا ويفحص تكرار زوج الصورة والسؤال. |
| `audit_answer_counts.py` | يفحص التعليقات التوضيحية للتدريب ويعرض فهارس السجلات وأسماء الصور وأعداد الإجابات ذات الصلة بالتدقيق. نتيجة التشغيل المحلي موثّقة أدناه. |
| [`prepared/`](week12/prepared/) | `train_prepared.csv` و`train_prepared.json` للتدريب، و`val_prepared.csv` و`val_prepared.json` للتحقق. تتضمن السجلات الإجابات المرجعية. |
| [`samples/`](week12/samples/) | `train_sample.json` و`val_sample.json` هما عينتا الـ500 سجل. |
| [`reports/`](week12/reports/) | `integrity_report.json` لأعداد السجلات وفحوص الصور والتداخل، و`split_comparison.csv` لمقارنة التقسيمين، و`image_stats.csv` لخصائص الصور وحالة قراءتها. |
| [`plots/`](week12/plots/) | 13 رسمًا تغطي اتفاق المجيبين وثقتهم وأنواع الإجابات وشيوعها، وحجم الصور وسطوعها وحدتها، ومفردات الأسئلة وخصائصها. رسم [questions_feature_correlation.png](https://github.com/ywnu/Visual-Question-Answering/blob/f0834a11653c44c33d5afbccab3bb5357ea10497/week12/plots/questions_feature_correlation.png) ([دمج التقسيمين](https://github.com/ywnu/Visual-Question-Answering/blob/f0834a11653c44c33d5afbccab3bb5357ea10497/week12/data_preparation.py#L665-L669) · [تمرير السجلات لدالة الأسئلة](https://github.com/ywnu/Visual-Question-Answering/blob/f0834a11653c44c33d5afbccab3bb5357ea10497/week12/data_preparation.py#L439-L447) · [تعريف الخواص وحساب الارتباط](https://github.com/ywnu/Visual-Question-Answering/blob/f0834a11653c44c33d5afbccab3bb5357ea10497/week12/data_preparation.py#L521-L530)) يحسب ارتباط بيرسون لخمس خصائص من التدريب والتحقق مجتمعين؛ أما [09_feature_correlation.png](https://github.com/ywnu/Visual-Question-Answering/blob/f0834a11653c44c33d5afbccab3bb5357ea10497/outputs/eda_plots/09_feature_correlation.png) ([تعريف الخصائص](https://github.com/ywnu/Visual-Question-Answering/blob/f0834a11653c44c33d5afbccab3bb5357ea10497/data_prep_eda.py#L118-L119) · [المدخل والحساب](https://github.com/ywnu/Visual-Question-Answering/blob/f0834a11653c44c33d5afbccab3bb5357ea10497/data_prep_eda.py#L280-L286)) فيحسبه لسبع خصائص من التدريب وحده. |
| [`evaluation/`](week12/evaluation/) | نسختا عينة التقييم الثابتة. يحفظ JSON الإجابات المرجعية في قوائم، ويحفظها CSV كنص JSON داخل الخلية. [CSV الثابت](week12/evaluation/evaluation_sample_100_checked.csv) · [JSON الثابت](week12/evaluation/evaluation_sample_100_checked.json) |
| سجلات التشغيل | `data_peroaration output.txt` سجل التجهيز، و`prepare_eval_sample output.txt` سجل إعداد عينة التقييم. |

يوثّق تقرير تقييم النماذج نتائج BLIP وQwen على الحالات المئة باستخدام **التطابق النصي التام بعد التطبيع**. هذا المقياس خاص بالتقييم المنشور، ولا يمثّل دقة VizWiz الرسمية. [تقرير تقييم النماذج المنشور](https://github.com/ywnu/Visual-Question-Answering/blob/feature/evaluation/experiments/WEEK12_EVALUATION_REPORT.md)

### 5. نتيجة تدقيق الإجابات

بحسب لقطة مخرجات التشغيل المحلي لأداة `audit_answer_counts.py`، شمل التدقيق **20,523 سجل تدريب**. بعد استبعاد نص الإجابة الفارغ وفق قاعدة الأسبوع 12، وُجدت حالتان تحتوي كل منهما على تسع إجابات غير فارغة. اكتمل التدقيق دون تغيير البيانات أو عينة التقييم الثابتة.

| فهرس السجل | الصورة | الإجابات غير الفارغة |
|---:|---|---:|
| 20211 | `VizWiz_train_00023642.jpg` | 9 |
| 20251 | `VizWiz_train_00023682.jpg` | 9 |

### 6. عقد التكامل وحالة الموقع

بحسب توثيق التكامل، تستقبل خدمة BLIP الصورة والسؤال في حقلي `image` و`question` بصيغة multipart عبر `POST /ask`، وتعيد JSON يتضمن `answer`. يعرض `GET /health` حالة الخدمة، ومنها `model_loaded`. كان `/api/answer` و`/api/health` اسمين مقترحين في التخطيط. الخدمة نفسها خارج فرع البيانات.

في تجربة محلية سابقة موثّقة، رُفعت صورة وطُرح سؤال مكتوب بالإنجليزية، ثم ظهرت الإجابة `laptop` وشُغّلت صوتيًا. تعذّر التعرّف على الكلام في بيئة تلك التجربة. ما زال التكامل النهائي بالعربية والإنجليزية بحاجة إلى تحقق، بما يشمل إدخال الصوت وقراءة الإجابة، وإذن الميكروفون، وHTTPS، ودعم قارئ الشاشة، ورسائل الفشل المفهومة. ومعاينة الكاميرا والتقاط إطار منها وظيفة اختيارية بعد اكتمال مساري النص والصوت. [سجل تجربة التكامل المشار إليه في التسليم](https://github.com/ywnu/Visual-Question-Answering/blob/feature/evaluation/experiments/WEEK13_INTEGRATION_CHECKS.md)

### 7. قائمة التحقق قبل الدمج

- [ ] يؤكد فريق البيانات أعداد التدريب والتحقق ومصدر عينة المئة من كامل التحقق المجهز.
- [x] وُثّقت نتيجة التدقيق المحلي وحالتا الإجابات التسع. بقيت البيانات وعينة المئة كما هما.
- [ ] يراجع الفريق شروط إعادة توزيع ملفات CSV وJSON المشتقة والمتتبّعة.
- [ ] يتطلب أي دمج إلى `feature/data` مراجعة وموافقة. ويتطلب الدمج إلى `main` مراجعة مستقلة.

---

## English

### 1. Scope and documentation

This handoff covers the work on English VizWiz data, from checking image–question records to preparing a fixed model-evaluation sample. The baseline asks a binary question: can the question be answered from the image? The separate BLIP and Qwen evaluation compares generated answers with reference answers.

The reviewed branch was `docs/aseel-week15-handoff` at `f0834a11653c44c33d5afbccab3bb5357ea10497`, with 84 tracked files. This draft used a read-only review of that branch. The answer-count findings come from a screenshot of the local run. Cross-branch report links are reproduced from the handoff without opening those branches. No scripts or tests were run during this review. [Reviewed tree](https://github.com/ywnu/Visual-Question-Answering/tree/f0834a11653c44c33d5afbccab3bb5357ea10497)

| Document | Purpose |
|---|---|
| [README.md](README.md) and [README_AR.md](README_AR.md) | Define the data work scope and the product priorities in English and Arabic, including the bilingual website, speech and accessibility. |
| [README_data.md](README_data.md) | Describes data setup, the baseline experiment, exploratory analysis, preparation steps and methodological limitations. |
| `Data Verification.md` | Brings together the preparation evidence, answer-count audit, evaluation-sample provenance and integration status. |
| [week12/README12.md](week12/README12.md) | Describes the two sampling stages, image and record checks, and saved evaluation files. |

### 2. From source files to exploratory analysis

Local annotations belong in `data/train.json` and `data/val.json`. Training images belong in `data/images/` and validation images in `data/images_val/`. Raw photos and archives remain outside Git. The branch tracks derived CSV and JSON files, including prepared records and samples containing questions and reference answers. [Ignore rules](.gitignore) · [VizWiz dataset and terms](https://vizwiz.org/tasks-and-datasets/vqa/)

| File | Purpose |
|---|---|
| `extract_images.py` and `extract_val.py` | Extract the local training and validation archives into their respective image folders. The archive paths are machine-specific. |
| `check_data.py` | Prints train, validation and test record counts, the first record’s fields, and the answerable share where labels exist. |
| `check_image_folder.py` | Compares training image names with files on disk and reports matches, extra files and extensions. |
| `baseline_model.py` | Fits TF-IDF and class-balanced logistic regression on question text. It evaluates answerability classification on a stratified 20% training holdout, separate from official validation. |
| `data_prep_eda.py` | Analyzes the official train and validation splits, derives text features, and writes exploratory tables and plots. |
| `complete_task.py` | Runs `baseline_model.py`, followed by `data_prep_eda.py`. Its scope ends with these two stages. |
| `filestest.py` | Inspects the training and validation samples, reports record counts, answerable proportions and unique-image counts, then displays fields from one training example. |
| `src/data_preparation.py` | Cleans records, retains reference answers, checks images and split overlap, and prepares samples and reports. **Week 12** is the source for the preparation artifacts and handoff figures below. |

### 3. Baseline and exploratory outputs

[answerable_distribution.png](https://github.com/ywnu/Visual-Question-Answering/blob/f0834a11653c44c33d5afbccab3bb5357ea10497/outputs/answerable_distribution.png) ([source](https://github.com/ywnu/Visual-Question-Answering/blob/f0834a11653c44c33d5afbccab3bb5357ea10497/baseline_model.py#L60-L75)) shows the **training class distribution**. [confusion_matrix.png](https://github.com/ywnu/Visual-Question-Answering/blob/f0834a11653c44c33d5afbccab3bb5357ea10497/outputs/confusion_matrix.png) ([source](https://github.com/ywnu/Visual-Question-Answering/blob/f0834a11653c44c33d5afbccab3bb5357ea10497/baseline_model.py#L104-L190)) shows correct and incorrect baseline predictions on the **training holdout**. `outputs/data_preparation_output.txt` is a saved run log only.

The [exploratory plots](outputs/eda_plots/) comprise ten files:

| Subject | Files | Description |
|---|---|---|
| Class balance across training and validation | [01_class_share_train_vs_val.png](https://github.com/ywnu/Visual-Question-Answering/blob/f0834a11653c44c33d5afbccab3bb5357ea10497/outputs/eda_plots/01_class_share_train_vs_val.png) ([source](https://github.com/ywnu/Visual-Question-Answering/blob/f0834a11653c44c33d5afbccab3bb5357ea10497/data_prep_eda.py#L170-L179)) | Compares the shares of answerable and unanswerable questions in each split. |
| Question length by class, in words, characters and a box plot | [02_word_count_by_class.png](https://github.com/ywnu/Visual-Question-Answering/blob/f0834a11653c44c33d5afbccab3bb5357ea10497/outputs/eda_plots/02_word_count_by_class.png) ([source](https://github.com/ywnu/Visual-Question-Answering/blob/f0834a11653c44c33d5afbccab3bb5357ea10497/data_prep_eda.py#L181-L197)), [03_char_count_by_class.png](https://github.com/ywnu/Visual-Question-Answering/blob/f0834a11653c44c33d5afbccab3bb5357ea10497/outputs/eda_plots/03_char_count_by_class.png) ([source](https://github.com/ywnu/Visual-Question-Answering/blob/f0834a11653c44c33d5afbccab3bb5357ea10497/data_prep_eda.py#L181-L199)), [04_word_count_boxplot.png](https://github.com/ywnu/Visual-Question-Answering/blob/f0834a11653c44c33d5afbccab3bb5357ea10497/outputs/eda_plots/04_word_count_boxplot.png) ([source](https://github.com/ywnu/Visual-Question-Answering/blob/f0834a11653c44c33d5afbccab3bb5357ea10497/data_prep_eda.py#L201-L208)) | Compares training question length by class in words and characters. The box plot shows the median and spread of word counts. |
| Question openings, individual words, word pairs and class-associated vocabulary | [05_first_words.png](https://github.com/ywnu/Visual-Question-Answering/blob/f0834a11653c44c33d5afbccab3bb5357ea10497/outputs/eda_plots/05_first_words.png) ([source](https://github.com/ywnu/Visual-Question-Answering/blob/f0834a11653c44c33d5afbccab3bb5357ea10497/data_prep_eda.py#L210-L221)), [06_top_words_by_class.png](https://github.com/ywnu/Visual-Question-Answering/blob/f0834a11653c44c33d5afbccab3bb5357ea10497/outputs/eda_plots/06_top_words_by_class.png) ([source](https://github.com/ywnu/Visual-Question-Answering/blob/f0834a11653c44c33d5afbccab3bb5357ea10497/data_prep_eda.py#L225-L242)), [06_top_bigrams_by_class.png](https://github.com/ywnu/Visual-Question-Answering/blob/f0834a11653c44c33d5afbccab3bb5357ea10497/outputs/eda_plots/06_top_bigrams_by_class.png) ([source](https://github.com/ywnu/Visual-Question-Answering/blob/f0834a11653c44c33d5afbccab3bb5357ea10497/data_prep_eda.py#L225-L242)), [07_word_log_odds.png](https://github.com/ywnu/Visual-Question-Answering/blob/f0834a11653c44c33d5afbccab3bb5357ea10497/outputs/eda_plots/07_word_log_odds.png) ([source](https://github.com/ywnu/Visual-Question-Answering/blob/f0834a11653c44c33d5afbccab3bb5357ea10497/data_prep_eda.py#L244-L262)) | Shows answerability by opening word, common words and word pairs, and the vocabulary most associated with each training class. |
| Answerability by question length and correlations for seven training-set text features | [08_answerable_rate_by_length.png](https://github.com/ywnu/Visual-Question-Answering/blob/f0834a11653c44c33d5afbccab3bb5357ea10497/outputs/eda_plots/08_answerable_rate_by_length.png) ([source](https://github.com/ywnu/Visual-Question-Answering/blob/f0834a11653c44c33d5afbccab3bb5357ea10497/data_prep_eda.py#L264-L277)), [09_feature_correlation.png](https://github.com/ywnu/Visual-Question-Answering/blob/f0834a11653c44c33d5afbccab3bb5357ea10497/outputs/eda_plots/09_feature_correlation.png) ([source](https://github.com/ywnu/Visual-Question-Answering/blob/f0834a11653c44c33d5afbccab3bb5357ea10497/data_prep_eda.py#L280-L286)) | Shows answerability by question-length range and Pearson correlations for seven text features in the training split only. |

The [exploratory tables](outputs/prepared/) comprise four files. `train.csv` contains training rows, question features and an image-existence indicator. `val.csv` contains the corresponding validation fields. `class_balance.csv` summarizes class counts and shares. `split_comparison.csv` compares split characteristics. These tables support analysis of question text and labels. For reference answers and evaluation-sample provenance, use the Week 12 artifacts below.

### 4. Week 12 preparation and fixed evaluation sample

The Week 12 report records **20,523 training records and 4,319 validation records** after preparation. Stratified sampling with seed `42` produced **500 records per split**. After image validation, the evaluation script selected **100 cases directly from all 4,319 prepared validation records**. The 500-record validation sample is a separate output. The fixed evaluation set contains **68 answerable and 32 unanswerable cases**. [Integrity report](week12/reports/integrity_report.json) · [Sampling guide](week12/README12.md)

| Item under `week12/` | Purpose |
|---|---|
| `data_preparation.py` | Cleans records, retains reference answers, checks images, and writes prepared datasets, stratified samples, reports and plots. |
| `chick_samplesjson.py` | Reads the two sample files and prints their record counts. It contains a machine-specific path. |
| `prepare_eval_sample.py` | Reads the full prepared validation file, checks required fields, labels, reference lists and image readability, draws 100 stratified cases, and checks for duplicate image–question pairs. |
| `audit_answer_counts.py` | Inspects training annotations and reports record indices, image filenames and answer counts relevant to the audit. The local run is documented below. |
| [`prepared/`](week12/prepared/) | `train_prepared.csv` and `train_prepared.json` hold training records. `val_prepared.csv` and `val_prepared.json` hold validation records. These records retain reference answers. |
| [`samples/`](week12/samples/) | `train_sample.json` and `val_sample.json` are the two 500-record samples. |
| [`reports/`](week12/reports/) | `integrity_report.json` records counts, image checks and split overlap. `split_comparison.csv` compares the splits. `image_stats.csv` records image properties and readability. |
| [`plots/`](week12/plots/) | Thirteen plots cover annotator agreement and confidence, answer types and frequency, image size, brightness and sharpness, and question vocabulary and features. [questions_feature_correlation.png](https://github.com/ywnu/Visual-Question-Answering/blob/f0834a11653c44c33d5afbccab3bb5357ea10497/week12/plots/questions_feature_correlation.png) ([Split concatenation](https://github.com/ywnu/Visual-Question-Answering/blob/f0834a11653c44c33d5afbccab3bb5357ea10497/week12/data_preparation.py#L665-L669) · [Handoff to question analysis](https://github.com/ywnu/Visual-Question-Answering/blob/f0834a11653c44c33d5afbccab3bb5357ea10497/week12/data_preparation.py#L439-L447) · [Feature definitions and correlation](https://github.com/ywnu/Visual-Question-Answering/blob/f0834a11653c44c33d5afbccab3bb5357ea10497/week12/data_preparation.py#L521-L530)) computes Pearson correlations for five features from training and validation pooled together; [09_feature_correlation.png](https://github.com/ywnu/Visual-Question-Answering/blob/f0834a11653c44c33d5afbccab3bb5357ea10497/outputs/eda_plots/09_feature_correlation.png) ([Feature list](https://github.com/ywnu/Visual-Question-Answering/blob/f0834a11653c44c33d5afbccab3bb5357ea10497/data_prep_eda.py#L118-L119) · [Input and calculation](https://github.com/ywnu/Visual-Question-Answering/blob/f0834a11653c44c33d5afbccab3bb5357ea10497/data_prep_eda.py#L280-L286)) uses seven features from training alone. |
| [`evaluation/`](week12/evaluation/) | The two fixed evaluation files. JSON preserves reference answers as lists. CSV stores each list as JSON text in a cell. [Fixed CSV](week12/evaluation/evaluation_sample_100_checked.csv) · [Fixed JSON](week12/evaluation/evaluation_sample_100_checked.json) |
| Run logs | `data_peroaration output.txt` records preparation. `prepare_eval_sample output.txt` records evaluation-sample generation. |

The published model evaluation report evaluates BLIP and Qwen on the 100 cases using **normalized exact match**. That metric is specific to the reported evaluation and does not represent official VizWiz VQA accuracy. [Published evaluation report](https://github.com/ywnu/Visual-Question-Answering/blob/feature/evaluation/experiments/WEEK12_EVALUATION_REPORT.md)

### 5. Answer-count audit result

A screenshot of the local `audit_answer_counts.py` run records **20,523 training records** inspected. Under the Week 12 rule that excludes blank answer text, two records contained nine non-empty answers each. The audit completed without changing the data or the fixed evaluation sample.

| Record index | Image | Non-empty answers |
|---:|---|---:|
| 20211 | `VizWiz_train_00023642.jpg` | 9 |
| 20251 | `VizWiz_train_00023682.jpg` | 9 |

### 6. Integration contract and website status

According to the integration documentation, the BLIP service receives multipart `image` and `question` fields at `POST /ask` and returns JSON containing `answer`. `GET /health` reports service status, including `model_loaded`. `/api/answer` and `/api/health` were historical planning names. The service itself resides outside this data branch.

In a previously documented local test, the frontend accepted an image and a typed English question, displayed the answer `laptop`, and played it aloud. Speech recognition failed in that environment. Final Arabic and English integration still requires verification, including speech input and playback, microphone consent, HTTPS, screen-reader support and clear failure messages. Camera preview and frame capture are optional after the text and voice flows work. [Integration test record cited in the handoff](https://github.com/ywnu/Visual-Question-Answering/blob/feature/evaluation/experiments/WEEK13_INTEGRATION_CHECKS.md)

### 7. Pre-merge checklist

- [ ] The data team confirms the preparation counts and the full prepared validation split as the source of the fixed 100 cases.
- [x] The completed local audit and both nine-answer records are documented. The data and fixed sample remain unchanged.
- [ ] The team reviews redistribution terms for the tracked derived CSV and JSON files.
- [ ] Any merge into `feature/data` requires review and approval. A merge into `main` requires an independent review.
