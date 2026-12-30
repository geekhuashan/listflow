## Context

The same mark must read at favicon size and on a phone behind a circular mask.

## Goals / Non-Goals

Keep the wordmark and coral identity. Avoid fine decorative details, proprietary icons and platform-specific raster edits.

## Decisions

Use two short horizontal paths and a third line that sweeps up into a check. The lines share a 24-unit grid. Use opaque white strokes on the launcher and a single-colour notification silhouette. The full-bleed variant keeps the artwork within the central 80% circle. Keep the desktop and mobile names unchanged.

## Risks / Trade-offs

The small sizes need visible gaps. Inspect 16, 24 and 48 px renders and check the safe zones and the regeneration stamp. Android uses a solid coral backing beneath the adaptive layer.
