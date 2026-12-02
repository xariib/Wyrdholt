# Pixel art quality standards

The art owner reviews the benchmark at the live game scale. Use the category scores in the audit to prioritize work. Use the checks below to decide whether an individual replacement is ready.

| Gate | Review evidence |
| --- | --- |
| Native construction | Mark the authored grid, exact runtime rectangle, origin, facing and placement. Zoom with nearest-neighbour and inspect contour steps, connected accents and empty borders. Alpha is binary on sprites. |
| Silhouette | Identify all four classes and the regular, elite, boss or unique creatures in a single-color silhouette. Check the target encounter beside its common relative, at 320, 360 and 390 CSS px phone widths. |
| Material | In grayscale, make cloth broad and matte, metal bright in narrow clusters, leather rounded, silk directional and hard. Helmets and stat-independent rarity designs need a readable change in construction or contour. |
| Anatomy and fit | Identify the stance, eyes, hand, heel and near/far limbs. Verify every changed slot on bare, complete and mixed outfits. Inspect idle, all attack keys, hit, flash and the final fallen pose. |
| Animation | Anticipation cues, contact lasts its intended interval, recoil stays attached, recovery returns to guard and death grounds correctly. Repeated high-haste hits still update health on their logged events. |
| Scene | Observe plates, art, text and bars together in a phone screenshot. Check landscape crops and bright/dark comparisons. An important silhouette should read against both the local combat stage and inventory art. |
| UI | Check icon interior at its live dimensions, dark and open backdrop, current/compare cards and mixed equipment. Distinguish item silhouettes without border hue. |
| Integration | Use local packaged paths. Keep archived checksums, anchors, frame geometry, log timing, IDs, save schema and reward rules. Confirm decoded resources fit the 32 MiB combat budget and release on scene disposal. |
| Destination | Record paths, sources, provenance, decisions and exact checks. Keep review sheets and synthetic fixture captures in ignored output. |

Use the [README regression checks](../../README.md#visual-regression-checks) and [runtime contract](darkwood-production-v1/RUNTIME_CONTRACT.md). Tools in `tools/art` and `tools/visual` produce reproducible evidence. A contact sheet records every image shown, while a screenshot records a particular live layout. A browser CPU throttle comparison covers the same representative workload on one system. Emulator rendering, sustained thermal performance on physical Android, and human acceptance are separate gates.
