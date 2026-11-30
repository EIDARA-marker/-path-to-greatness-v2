# Content Merge Audit — V2 + QuestLingo Battle Lab

Updated: 2026-11-30

## Counts observed

The audit read the JSON data files in Battle Lab `data/battle-bank/bank_01.json` through `bank_07.json`, V2 `src/data/coreVocabulary.json`, and V2 `src/data/coreGrammarTopics.json`. It did not modify either source dataset.

| Dataset | Observed count |
|---|---:|
| Battle Lab battle-bank rows | 4,813 |
| Battle Lab vocabulary-question rows | 4,381 |
| Battle Lab grammar-question rows | 432 |
| Battle Lab distinct normalized vocabulary word forms | 2,305 |
| Battle Lab distinct normalized question prompts | 4,523 |
| Battle Lab duplicate-prompt groups | 209 |
| Battle Lab grammar prompts after exact normalized deduplication | 357 |
| Battle Lab grammar topic labels | 15 |
| V2 vocabulary entries | 1,000 |
| V2 grammar topics | 141 |
| V2 grammar quiz questions | 510 |
| Exact normalized Battle Lab/V2 grammar prompt matches | 0 |
| Exact normalized Battle Lab/V2 vocabulary headword overlaps | 399 |

Normalization used for this audit: lowercase, Unicode normalization, punctuation/quote removal, and whitespace normalization. Vocabulary comparison used the Battle Lab `item_key` suffix as the candidate headword. These are audit estimates, not a final content acceptance decision.

## Recommended merge strategy

1. Keep V2's existing vocabulary records as the canonical learning-card format because they contain Uzbek translation, English definition, example sentences, CEFR level and unit metadata.
2. Do not blindly convert Battle Lab vocabulary quiz rows into learning cards. Those rows primarily contain question prompts, multiple-choice options, answers, explanations and source/book/unit metadata; they do not consistently provide the full V2 learning-card fields.
3. Preserve Battle Lab vocabulary questions as a separate candidate quiz bank only after checking source provenance and usage rights. Several rows identify book sources such as `inuse_b1`; do not import book-derived material until its license/permission is verified.
4. Deduplicate question prompts by normalized prompt plus answer/options, not by word alone. Two different exercise types for the same word can both be pedagogically useful.
5. Keep V2's 141 grammar lessons as the canonical topic catalog. Map Battle Lab's 15 grammar labels to V2 topic IDs manually, then import only original/rights-cleared questions. The 432 Battle Lab grammar rows reduce to 357 unique normalized prompts; do not assume all 357 are correct or high quality without answer-key review.
6. Keep provenance on every imported row (source repository, source file, source key, review status) so Admin can audit and remove questionable content.

## Not changed

- No vocabulary or grammar JSON was overwritten.
- No Battle Lab question bank was copied into V2.
- No source repository was modified.
- No claim is made that the datasets have been fully merged or pedagogically validated.
