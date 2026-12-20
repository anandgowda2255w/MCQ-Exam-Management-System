# Presenting the assessment system

## Two-minute demo

Prepare two browser profiles on a fresh demo database. Sign in as trainer and student. Open the README results table in a third tab.

**0:00–0:25** Open PDF question studio and choose the Japanese sample. “A teacher can check the exact page and passage behind each question. Here is the proposed answer and here are the distractors. The system keeps drafts out of the live question bank.”

**0:25–0:45** Approve one draft, then generate the same lesson again. “The repeated item gets a duplicate warning. A different weekday can change the answer even when two sentences are almost identical, so the teacher makes the decision. Admin approval is still required to publish an exam.”

**0:45–1:15** Switch to the student's seeded arithmetic exam. Open Exam help and answer several items. “This is a separate synthetic bank. The server delivers one item at a time and updates the difficulty target. Help can explain the controls. It has no model prompt that can be tricked into disclosing an answer.”

**1:15–1:40** Finish the ten choices. Select Review evidence. “The API checks for a saved submission. This arithmetic example shows the key. For questions approved from a PDF, the review also includes the page and passage.”

**1:40–2:00** Show the table. “At the same ten-item length, adaptive selection reduced ability RMSE from 0.782 to 0.666 in a simulation of 1,000 learners. I would validate calibration and fairness with an authorized pilot before drawing conclusions about real students.”

## Interview questions and answers

1. **Why start with cloze questions?** They are cheap to generate, traceable to a sentence and private. They miss higher-order reasoning, so the optional model path supports richer wording on synthetic examples.
2. **What does the second model check?** It assesses ambiguity, plausibility, answer correctness and support. A separate deterministic check verifies the quote, page and unique key occurrence. Model agreement still needs teacher review.
3. **What prevents accidental uploads?** The server identifies two built-in lessons and requires that the request contain no uploaded bytes. It restricts remote processing to those samples. Tests mock the transport and check call counts.
4. **Why keep exact matching?** It got five of six Japanese pairs right. Both neural models got three. A different day in an otherwise identical question was a common false positive.
5. **How does adaptive selection work?** A logistic model maps the ability–difficulty difference to success probability. After prioritizing new topics, the selector targets a probability near one half, where a Rasch item provides the most information.
6. **How do you handle an all-correct start?** A standard normal prior regularizes the estimate. Newton iterations are bounded and the estimated ability is clamped between −4 and 4.
7. **How did you compare the policies?** I simulated calibration separately, then reused each evaluation student's ability and item outcomes across policies. Both policies administered ten items. RMSE measures distance from known simulated ability.
8. **How do you stop a replay?** Each adaptive submission must match the current item. The update also requires the stored step and open state to match. A unique index prevents two final submissions.
9. **Why use fixed tutor responses?** The exam needs navigation help. The server can provide that without generating content. Review is gated by submission and shared-question checks.
10. **What would you validate next?** I would obtain consent for a pilot, inspect calibration by ability group, check differential item functioning across languages and ask teachers to blind-grade the distractors.

## Résumé

Built a Japanese–English assessment platform with PDF page citations, teacher approval, configurable question generation and independent model review. Implemented server-side adaptive testing with Rasch item selection and an exam-safe tutor. Reduced ability-estimation RMSE from 0.782 to 0.666 in a paired simulation of 1,000 learners at ten items per test.

日本語・英語のPDFを活用した出典付き問題作成、教員承認、試験中の解答開示を防ぐ学習支援機能を実装。ラッシュモデルによる適応型出題を導入し、仮想受験者1,000人・各10問のシミュレーションで能力推定のRMSEを0.782から0.666に低減。
