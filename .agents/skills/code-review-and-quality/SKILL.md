---
name: code-review-and-quality
description: Review a Wyrdholt change or pull request for actionable regressions, missing tests and release risks before merge.
---

# Review Wyrdholt changes

Read the request, applicable contracts and tests first. Compare the diff with the merge base. For local uncommitted changes include the working tree. In read-only reviews inspect the changes as data and do not execute proposed code.

- **Correctness** — Check deterministic results, offline parity, save round trips, class switching, manual zone entry and retained rewards. Trace failure cases and retries for duplicate or lost rewards.
- **Readability** — Prefer one clear owner for each rule. Look for duplicated logic and unnecessary dependencies.
- **Architecture** — Keep outcomes in game-core, commands and display in the clients. Check Emberbound identifiers, save compatibility and Android update identity.
- **Security** — Check trust boundaries, cloud authorization, secrets, workflow permissions and logs.
- **Performance** — Look for unbounded work, repeated decoding or allocations in combat, and phone layouts that obscure actions. Distinguish measured regressions from hypotheses.

Report concrete findings in severity order with changed file and line, trigger, impact and a focused test or remedy. State when there are no actionable findings and identify missing verification. Separate browser, physical-device and human evidence.

Adapted from [Addy Osmani's review skill](https://github.com/addyosmani/agent-skills/tree/6d9652ef3c1d10676d2bd61284e66c86cd3c6b41/skills/code-review-and-quality) under the [MIT license](../ADDY-OSMANI-LICENSE.txt).
