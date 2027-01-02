# Agent instructions

## DeepSeek handoffs

Whenever a response identifies work for DeepSeek, include a ready-to-paste message in that same response. This applies to reviews, re-reviews, progress updates, and final replies. Do not wait for the user to ask what to tell DeepSeek.

Use separate headings labeled **For you** and **Send to DeepSeek**. Put the review outcome, verification results, and any user decisions under **For you**. Under **Send to DeepSeek**, give DeepSeek the concrete changes to make, relevant file paths or reproductions, and the checks that will confirm the work is done. Include enough context for DeepSeek to act without reading the conversation.

If there is no work for DeepSeek, respond normally.

## Completed feature and milestone handoffs

Once a feature or milestone passes local review, its GitHub pull request is the next DeepSeek task. In the same response that reports the local review outcome, tell DeepSeek to commit the intended changes, push the feature branch to `niicholai/CampaignGuard`, and open a ready-for-review (non-draft) pull request targeting `main` from that same repository. If a PR already exists, update it and mark it ready for review. Ask DeepSeek to report the PR URL and monitor the required checks on the latest commit.

The repository workflow squash-merges eligible PRs automatically after **CampaignGuard tests and build** and **SonarCloud Code Analysis** both pass. If a check fails, leave the PR open and report the failing check and its cause. Follow the [pull request checks in README.md](README.md#pull-request-checks) and verify the merge before reporting it as complete.
