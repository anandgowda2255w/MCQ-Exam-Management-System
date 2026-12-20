# Adaptive assessment checkpoints
1. Base f6c4c86. Four fictional bilingual two-page lessons split by document, 14 labelled duplicate pairs and file hashes locked before evaluation. Existing suites started.
2. PDF.js extracted four cloze items from each development PDF. Teacher-owned drafts are isolated until explicit approval. Original frontend 3/3 and API 10/10 passed after Mongo started.

3. Local sparse embeddings and citation checks. The optional generator and separate judge share one credential and only receive bundled lessons. Remote model calls are mocked in CI.

4. Persist one question at a time. Fixed vs adaptive simulation. Tutor uses server-side attempt state. Locked duplicate pilot: exact 10/14, sparse 8/14. Treat similarity as advisory.

5. Added interactive teacher and student workflows, seeded demo, Docker and browser verification. On 1,000 simulated learners at ten items, ability RMSE was 0.7822 fixed and 0.6658 adaptive. This is simulation only.
