export class Process {
  constructor({ app, definition }) {
    this.app = app;
    this.definition = definition;
    this.name = definition.name;
  }

  async execute(input = {}) {
    // Process is the coordination boundary for multi-entity work: it owns one transaction
    // spanning every step's Entity.execute() call, so a failure partway through rolls back
    // steps that already succeeded rather than leaving them committed.
    const repository = this.app.repository;
    const tx = await repository.beginTransaction();
    let result;
    const results = [];
    try {
      for (let index = 0; index < (this.definition.steps ?? []).length; index++) {
        const step = this.definition.steps[index];
        if (!step.invoke) throw new Error(`Process ${this.name}, step ${index + 1}: unsupported step (no "invoke")`);
        const invocation = step.invoke;
        const entityInput = invocation.entity.startsWith("$") ? invocation.entity.slice(1) : undefined;
        const entityName = entityInput ? this.definition.inputs?.[entityInput]?.entity : invocation.entity;
        const args = {};
        for (const [key, value] of Object.entries(invocation.arguments ?? {})) {
          args[key] = typeof value === "string" && value.startsWith("$") ? input[value.slice(1)] : value;
        }
        if (entityInput) args.id = input[entityInput];
        result = await this.app.getEntity(entityName).execute(invocation.operation, args, tx);
        results.push({ step: index + 1, title: step.title ?? invocation.operation, result });
      }
    } catch (error) {
      await repository.rollbackTransaction(tx);
      throw error;
    }
    await repository.commitTransaction(tx);
    return { process: this.name, outcome: this.definition.outcome, result, results };
  }
}
