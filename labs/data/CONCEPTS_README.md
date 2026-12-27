# Concept dataset for the Console track (C3, C4, C5)

Upload **all files in `kb_concepts/`** (12 files) to one S3 prefix. Each `.txt` has a `.metadata.json` next to it.
The extra files exist to make one concept visible; ask the question and watch what changes.

| # | Concept | Files involved | Ask this (KB test panel) | What you should see | The knob / exam answer |
|---|---------|----------------|--------------------------|---------------------|------------------------|
| 1 | Context metadata filter | hr_leave_policy (2026, current) vs hr_leave_policy_2024_ARCHIVED | How many annual leave days does a new employee get? | Without a filter, chunks from **both** years come back (20 days and 18 days). The answer may mix them up. | Filter `status = current` or `year = 2026` |
| 2 | Faithful but wrong | same two files | same question, filter `year = 2024` | A fluent answer of **18 days**: faithful to the chunk, but **incorrect** today. | Evaluation: faithfulness high, correctness low → fix the data or filter, not the prompt |
| 3 | Hierarchical chunking | employee_handbook_remote_work (7.3 and 7.5) | When does the home-office allowance expire? | 7.5 says "**It** … expires 31 December" and never names the allowance; the allowance is defined in 7.3. A small chunk alone is ambiguous; the parent chunk holds both sections. | Hierarchical (search the child, return the parent) or bigger chunks with overlap |
| 4 | Keyword vs meaning (hybrid) | sweep_x2_product_faq | SB-22 | A bare part code has little "meaning". Semantic search may rank it low; hybrid (keyword + vector) finds it. | Hybrid search (OpenSearch), or a reranker |
| 5 | Query decomposition | hr_leave_policy + travel_expense_policy | How many leave days do new staff get and what is the hotel cap in London? | Without decomposition, often only one half is answered. With it, chunks from both files are used. | Query decomposition (break down queries) |
| 6 | Not in the KB → refusal | none | Who is the CEO of Zenko Labs? | A good RAG answer says it can't find this. A bad prompt makes the model guess. | Prompt template rule "say Not in policy"; refusal metric; contextual grounding |
| 7 | Department isolation | all | What is the hotel cap in Tokyo? with filter `department = hr` | No answer, because finance docs are filtered out. | Per-tenant or per-role filters; a wrong filter = silent empty results |
| 8 | Guardrail on RAG | sweep_x2_product_faq | Is the Sweep X2 better than Acmeclean? | Blocked by the Lab 7b guardrail (denied topic or word). | Guardrail in the generation configuration |

The evaluation file `eval/rag_concepts.jsonl` asks the same kinds of questions, so the C5 report card shows which metric each concept moves.
