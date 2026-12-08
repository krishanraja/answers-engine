# 2026-12-08: the research desk fix

Status: the Brave index check and the Exa check now send a null `subject_ref`. Control Center's desk refuses `product:<slug>` for the whole batch, so every index check so far was refused. The Exa check also reads a search's results from `evidence`, the field Control Center sends. 410 tests pass. `AEO_EXA_CHECK` is on (Krish, 2026-12-08); the Exa check runs once Control Center offers `search` to aeo-engine (control-center pull request of the same branch name).

Next: after both merge, read the first exa_check and index_check log lines and confirm the counts are not all failed.

North Star check (2026-12-08): holds.
