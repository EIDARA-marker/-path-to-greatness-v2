# Path to Greatness V2 + QuestLingo Battle Lab Integration Decisions

## Base and visual system
- Path to Greatness V2 is the foundation.
- Retain its agreed four design files/design system as the visual basis; do not replace the design wholesale.
- Use Battle Lab's navigation/button placement and interaction layout patterns.
- Create a unified dashboard based on both apps.

## Shared systems to consolidate (do not duplicate)
- Authentication: compare both implementations, consolidate the best.
- Profile: combine the best profile features.
- XP, progress, rank, and rewards: one shared data model and progression system.
- AI Tutor: combine the best AI capabilities and keep secrets server-side.

## Learning
- Vocabulary: merge vocabularies from both projects, deduplicate, and enrich as needed.
- Grammar: merge both topic catalogs, deduplicate, and fill gaps.
- Reading, Speaking, Writing: use Battle Lab's interface/layout and connect to consolidated learning progress.
- DTM: retain Battle Lab's DTM features.
- Shop: retain and integrate; connect wallet/coins, inventory, purchases, and rewards when implemented.

## Battle and review
- Retain Battle Lab's battle modes, room flow, matchmaking, rating/ranks, tournaments, and battle UI.
- Review/retention: Battle Lab is the primary basis, not V2's review system. Incorporate useful V2 content/data, then add a stronger spaced-review scheduler and due queue.

## Messenger
- Redesign/extend the chat to be Telegram-like in structure and familiar messaging features: chat list, search, conversation view, profile/avatar, unread indicators, message timestamps, attachments/media where feasible, replies, reactions, message status, and responsive layout. Do not copy Telegram branding/assets.

## Admin
- Use Battle Lab's admin panel as the base and extend it for centralized management of vocab, grammar, reading, speaking, writing, battle question banks, DTM, users/roles, AI limits, shop/rewards, review settings, and platform stats.

## Integration safeguards
- Work in this integration branch; do not change main until review and verification.
- Exclude .env files and secrets from all integration commits. Preserve .env.example only if it contains no secrets.
- Audit the repos for exposed secrets; rotate any discovered keys and avoid echoing secret values.
- Deduplicate components, dependencies, and content; check compatibility before moving code.
- Run build, lint, and tests where available; record unresolved issues honestly.
- Make the final Path to Greatness repo private after integration; verify visibility if the available GitHub action permits it.
