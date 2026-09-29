# @mdex/markdown-dsl

Shared implementation of the [MDEX Markdown DSL](../../../mde/method/markdown-dsl.md).

It is intentionally independent of Workbench. Workbench, verification, generation, and other consumers may depend on this library.

## API

```ts
import { readConcept, validateConcept } from '@mdex/markdown-dsl';
const concept = readConcept(markdown, path);
concept.type;
concept.title;
concept.section('Attributes');
concept.links();
concept.codeBlocks();
validateConcept(concept);
```

Unknown sections are preserved. The reader does not invent missing semantic content.
