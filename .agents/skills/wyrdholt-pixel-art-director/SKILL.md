---
name: wyrdholt-pixel-art-director
description: Design, edit, integrate, and visually verify Wyrdholt Idle pixel art. Use for class bodies and portraits, equipment and rarity icons, monsters and unique encounters, animation, environments, combat VFX, and pixel art UI. Also use when reviewing asset quality, building sprite sheets, or repairing attachment and rendering faults.
---

# Wyrdholt Pixel Art Director

Open [art direction](../../../docs/art/ART_DIRECTION.md), [quality standards](../../../docs/art/QUALITY_STANDARDS.md), and [art progress](../../../docs/art/ART_PROGRESS.md). Check the corresponding [inventory](../../../docs/art/ASSET_INVENTORY.json) entry before making a new sprite or modifying an atlas. Use the [review workflow](references/review.md) for asset or animation changes.

- Work on the art branch and keep work from unrelated branches separate. Select the live consumer before editing. The repository packages illustrations, compiled atlases, procedural fallbacks, and historical source art together.
- Treat the [Darkwood runtime contract](../../../docs/art/darkwood-production-v1/RUNTIME_CONTRACT.md) and current [hero](../../../docs/design/REFINED_PIXEL_CHARACTERS.md) and [enemy](../../../docs/design/REFINED_PIXEL_ENEMIES.md) integrations as a set. Read the actual frame rectangles, anchors, resolution and motion keys for the asset. Contact, recovery and FX never decide outcomes.
- Judge the art at player size first. Use silhouette and grayscale passes to check stance, hierarchy, materials and rarity. Inspect the native pixels with nearest-neighbour zoom to correct clusters, alpha fringe, anatomy or disconnected ornaments.
- Compose equipment independently. Compare the naked body, each slot in isolation, the full set, and mixed sets through idle, anticipation, contact, follow-through, hit and death. Worn art and icons use the same material and shape vocabulary.
- Start a batch with a representative scene and establish identical before/after evidence. The owner reviews the benchmark before mass replacement. Keep evidence in ignored output directories and update the audit, inventory and progress record.
- Use project-configured providers when their account connection and cost are verified. Request approval before a paid job. Native drawing and local processing remain valid when providers are unavailable.
