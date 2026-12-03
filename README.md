# CloudOps Works automerge-action

Update pull request branches and merge eligible pull requests using GitHub's
configured checks and protections. This is the CloudOps Works fork of
[pascalgn/automerge-action](https://github.com/pascalgn/automerge-action).
See the [CloudOps Works releases](https://github.com/cloudopsworks/automerge-action/releases)
for versioned action refs.

## Quick start

Add this workflow at `.github/workflows/automerge.yml`. It acts on
same-repository PRs, uses `approved` as the opt-in label, and does not check out
PR code. The action uses the GitHub Actions Node.js 24 runtime; use a supported
runner with that runtime available. No Node.js setup step is needed.

```yaml
name: Automerge
on:
  pull_request_target:
    types: [labeled, unlabeled, synchronize, opened, edited, ready_for_review, reopened, unlocked]

permissions:
  contents: write
  pull-requests: write

jobs:
  automerge:
    if: ${{ github.event.pull_request.head.repo.full_name == github.repository }}
    runs-on: ubuntu-latest
    steps:
      - id: automerge
        uses: cloudopsworks/automerge-action@v0.18.0
        env:
          GITHUB_TOKEN: ${{ secrets.GITHUB_TOKEN }}
          UPDATE_LABELS: "approved"
          MERGE_LABELS: "approved,!do-not-merge"
          MERGE_COMMIT_MESSAGE: "conventional"
```

`approved` is a label, not a review. Configure required reviews and checks on
GitHub separately. In this example, `do-not-merge` blocks the final merge but
does not block updates to the PR branch. To block both, set
`UPDATE_LABELS: "approved,!do-not-merge"` too.

## Branch updates vs. final merges

| Operation | What happens | Commit subject |
| --- | --- | --- |
| Branch update: `UPDATE_METHOD: merge` (default) | If GitHub reports the PR as `behind`, merge the base branch into the PR branch. An up-to-date PR does not get an update commit. | `chore: merge <base> into <head>`, for example `chore: merge master into release/v1.2.3`. This applies independently of `MERGE_COMMIT_MESSAGE`. |
| Final merge: `MERGE_METHOD: merge` (default) or `squash` | Merge the PR into the base branch when GitHub allows it. | With `MERGE_COMMIT_MESSAGE: conventional`, keep a conventional PR title such as `fix(api): preserve ordering` or `feat(api)!: remove fallback` unchanged. Otherwise add `chore: `, for example `chore: Workflow Upgrade to v2`. |
| Rebase | `UPDATE_METHOD: rebase` rebases and force-pushes the PR branch if it changes. `MERGE_METHOD: rebase` asks GitHub to replay PR commits onto the base. | Neither operation synthesizes a new commit subject in conventional mode. Existing commit subjects are retained, not normalized. |

The conventional mode recognizes the
[Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/) header
shape. It is not a linter and does not enforce an allowed list of types or
scopes. GitHub repository rules still apply and can impose stricter
requirements. The final-merge default remains `automatic` for compatibility.

### Upgrade an existing workflow

1. Replace the action ref with `cloudopsworks/automerge-action@v0.18.0` in
   every entry point, including any retry workflow. Use the corresponding
   full commit SHA if your organization requires immutable action pins.
2. Set `MERGE_COMMIT_MESSAGE: "conventional"` to normalize final-merge
   subjects. Leave an existing mode unchanged if you want to keep its
   final-merge formatting.
3. Keep your label, token, and merge-method configuration unless you intend
   to change those policies. Branch updates using `merge` use the new subject
   regardless of the final-merge message mode.

## Configuration

Set these options as action step environment variables. The two label
settings accept comma-separated lists: all regular labels are required, and
any label starting with `!` blocks that operation. An empty string removes
the label gate; it **does not disable** the operation.

| Option | Default | Purpose |
| --- | --- | --- |
| `UPDATE_LABELS` | `automerge` | Labels for updating the PR branch. |
| `UPDATE_METHOD` | `merge` | `merge` or `rebase`; see [Branch updates vs. final merges](#branch-updates-vs-final-merges). |
| `UPDATE_RETRIES`, `UPDATE_RETRY_SLEEP` | `1`, `5000` | Retries for an unknown state during a merge-style update and delay in milliseconds. |
| `MERGE_LABELS` | `automerge` | Labels for merging the PR into the base branch. |
| `MERGE_METHOD` | `merge` | Final strategy: `merge`, `squash`, or `rebase`. It must be enabled in the repository. |
| `MERGE_METHOD_LABELS` | unset | Override the final strategy with one matching `label=method` entry, e.g. `autosquash=squash,autorebase=rebase`. Multiple matching method labels are an error. |
| `MERGE_METHOD_LABEL_REQUIRED` | `false` | Require a method label from `MERGE_METHOD_LABELS`. |
| `MERGE_COMMIT_MESSAGE` | `automatic` | Final message mode: `automatic` (GitHub chooses), `conventional`, `pull-request-title`, `pull-request-description`, `pull-request-title-and-description`, or a literal with placeholders such as `chore: merge PR #{pullRequest.number}`. |
| `MERGE_COMMIT_MESSAGE_REGEX` | unset | For a mode using the PR body, replace the body with the trimmed first capture group when the expression matches. |
| `MERGE_REQUIRED_APPROVALS` | `0` | Additional action-level review approval count. GitHub's requirements still apply. |
| `MERGE_FILTER_AUTHOR` | unset | Only merge PRs opened by this GitHub login. |
| `MERGE_FORKS` | `true` | Set to `false` to skip final merges of fork PRs. This is not a branch update filter. |
| `BASE_BRANCHES` | all | Comma-separated, exact base-branch names eligible for the final merge. |
| `MERGE_READY_STATE` | `clean,has_hooks,unknown,unstable` | Comma-separated mergeability states for which the action may attempt a final merge. |
| `MERGE_RETRIES`, `MERGE_RETRY_SLEEP` | `6`, `5000` | Final merge retries and delay in milliseconds. |
| `MERGE_ERROR_FAIL` | `false` | Fail the step when merge retries are exhausted. A skipped PR is not a failure. |
| `MERGE_REMOVE_LABELS` | unset | Comma-separated labels to remove after a successful merge. |
| `MERGE_DELETE_BRANCH` | `false` | Attempt to delete the head branch after merging a same-repository PR. |
| `MERGE_DELETE_BRANCH_FILTER` | unset | Additional comma-separated branch names to keep when automatic deletion is enabled. |
| `PULL_REQUEST` | event-dependent | Explicitly select a PR by number or by `owner/repo/number`. Set this from a trusted source. |
| `MAX_PR_COUNT` | `10` | Number of PRs requested in each list query for events that look up PRs in bulk. |
| `LOG` | info | Use `DEBUG` for more detail or `TRACE` for full event and API detail. Treat trace logs as sensitive. |

## Events and retries

The quick start responds to PR activity. Add a trigger for completed checks if
you need another merge attempt after CI finishes; the action processes successful
`check_run`, `check_suite`, `workflow_run`, and `status` results. It also handles
`pull_request`, submitted approving `pull_request_review` events, new PR
`issue_comment` events, `push`, `workflow_dispatch`, `schedule`, and
`repository_dispatch`. See [GitHub's workflow events reference](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows)
for the event payloads.

The quick-start job checks `github.event.pull_request` and therefore skips
events without that field. Use a separate, trusted job for other payloads
instead of removing the same-repository guard from the privileged PR job.

A command such as `/retry` must be implemented by your workflow or command
handler. If it sends a `repository_dispatch` event, select the event type in
your workflow (for example, `retry-command`). Without an explicit
`PULL_REQUEST`, the action scans the most recently updated open PRs in the
repository, up to `MAX_PR_COUNT`; it does not extract a PR number from
`client_payload`. If the handler is intended to retry a single PR, pass a
trusted `PULL_REQUEST` explicitly. Label checks still apply to retries.

Use separate update and final-merge gates in bulk workflows. In particular,
do not apply an update-triggering label to fork PRs if you intend to update
only same-repository PRs. `MERGE_FORKS`, `BASE_BRANCHES` and
`MERGE_REQUIRED_APPROVALS` do not gate branch updates.

## Tokens and permissions

- Pass a token in the step's `GITHUB_TOKEN` environment variable. The quick
  start uses the built-in token with `contents: write` and
  `pull-requests: write`. The write permissions apply to the workflow token;
  if you supply a separate token, scope that token to the repositories and
  operations it needs.
- The built-in token suppresses most follow-up workflows. Some PR events
  caused by it can instead create runs that require approval. If your update
  and merge sequence needs follow-up workflows without this restriction,
  use a narrowly scoped GitHub App installation token or fine-grained
  personal access token. See [GitHub's rules for token-triggered workflows](https://docs.github.com/en/actions/concepts/security/github_token#when-github_token-triggers-workflow-runs).
- [`pull_request_target` runs with base-repository trust](https://docs.github.com/en/actions/reference/security/securely-using-pull_request_target).
  Keep that job limited to trusted actions. Do not check out or execute PR
  code in a job with write credentials or secrets. Keep required CI in a
  separate workflow, and give the automation identity no ruleset bypass unless
  explicitly intended.

## Outputs

Read these from `steps.automerge.outputs` when the action step has
`id: automerge`, as in the quick start:

| Output | Values |
| --- | --- |
| `mergeResult` | `skipped`, `not_ready`, `author_filtered`, `merge_failed`, or `merged`. |
| `pullRequestNumber` | The PR number, or `0` when no result provides one. |

For a run that processes multiple PRs, the outputs report only the first
result, not an aggregate. See the action logs for the other results.

## Development

Use Node.js 24 and Yarn Classic:

```sh
yarn install --frozen-lockfile --ignore-scripts
yarn lint
yarn test
yarn compile
```

The action executes the checked-in `dist/index.js`. Rebuild and include the
bundle when changing executable source. To troubleshoot workflow behavior,
set `LOG: "DEBUG"` on the action step and check the event, labels, mergeability,
and API result in the logs.

### Releasing this fork

Open a feature PR against `cloudopsworks/automerge-action:main`, not upstream.
Set the release version in `package.json`, rebuild `dist/`, and include both
in the PR. CI tests the PR and checks that a fresh build reproduces `dist/`.
After merging, wait for CI on that exact `main` commit to pass. A maintainer
then tags the verified commit as `vX.Y.Z` and publishes the GitHub Release in
the fork. CI does not publish the tag, and no npm publish is needed. Do not
move an existing version tag. Consumers opt in by updating their action ref.

## License

[MIT](./LICENSE)
