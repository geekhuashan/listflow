# Design

## Context

Todoist's public product language is a quiet task workspace. The navigation is
always visible, the primary add action is easy to find, task titles lead each
row and dates, projects and labels stay secondary. The visual system uses a
warm light surface with a coral action colour and a restrained dark mode.

TodoGarden already has shared primitives, responsive shell behavior and a
single task-row implementation. Reusing those paths keeps interaction behavior
stable while the presentation changes.

## Decisions

### D1. Coral is the default product accent

TodoGarden uses a dedicated `coral` accent as its default. Emerald remains an
available appearance option for people who prefer the existing palette. The
coral values are chosen to meet the token contrast checks, so the product can
keep the Todoist-like feeling without making text or controls hard to read.

### D2. Warm canvas, continuous workspace

The light workspace uses warm off-white canvas and surfaces, with borders that
separate sections through thin lines. From desktop widths the main workspace
shares one continuous canvas with the sidebar, using only a quiet divider at
the boundary. Cards and overlays retain shadows only when they float above the
page.

### D3. Task titles lead the row

The existing row grid remains the source of truth. The visual treatment gives
the title the strongest tone, the completion control the coral state, and
metadata a smaller muted tone. Project and label colours continue to come from
stored data and the existing palette mapping.

### D4. One workspace model across widths

Desktop keeps the sidebar and content frame. Phone keeps the existing drawer,
tab bar and touch targets. Both use the same tokens and row hierarchy, with no
separate task semantics in the native shells.

### D5. Preserve integration seams

Google Calendar, REST, MCP and Assistant entry points remain on their existing
routes. This change changes their surrounding workspace treatment only where
the shared shell already controls it. Future integration work can therefore
use the same navigation and task detail panel.

## Risks and trade-offs

- A coral default changes the first impression for existing users. The previous
  accent remains selectable and synced preferences are preserved.
- The light surface has less contrast between adjacent regions than the current
  slate layout. Token contrast tests and screenshots cover both themes.
- Some screens outside the main task workspace will inherit the new tokens.
  They continue to use shared primitives, so the visual language remains
  consistent.
