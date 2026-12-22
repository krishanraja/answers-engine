# Says why the pull request at this commit may not merge yet, one line a
# reason, from `gh api repos/<repo>/actions/runs?head_sha=<sha>&per_page=100`.
# Nothing printed means every check on the commit is finished and none failed
# (AGENTS.md, "Authority": a pull request merges itself only when no check on
# it failed or is still running; Rulings, Krish, 2026-11-18, 2026-11-24 and
# 2026-12-07). Every workflow run on the commit counts, whatever its name:
#   - one still queued or running holds the merge;
#   - one that ended in anything but success, skipped or neutral holds it;
#   - a required workflow holds it unless it ran on the pull request itself and
#     every one of its runs succeeded, so a merge never happens before the pull
#     request's own checks have started;
#   - more runs than the page holds them all, because an unread one may be red.
# Argument: --argjson required '["<workflow name>", ...]'.
# Tested by this repository's auto-merge guard test.
(.workflow_runs // []) as $runs
| ( if (.total_count // 0) > ($runs | length)
    then "\(.total_count) runs, more than this check reads"
    else empty end ),
  ( $runs[]
    | .name as $name
    | (if .status == "completed" then (.conclusion // "no conclusion") else (.status // "unknown") end) as $state
    | select(.status != "completed"
        or (if ($required | index($name)) then $state != "success"
            else (["success", "skipped", "neutral"] | index($state)) == null end))
    | "\($name) (\(.event)): \($state)" ),
  ( $required[] as $name
    | select(any($runs[]; .name == $name and .event == "pull_request") | not)
    | "\($name): not started on the pull request" )
