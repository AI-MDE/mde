/**
 * Base contract for MDEX runtime features.
 *
 * A feature may extend the application model at design/install time and
 * participate in the semantic runtime lifecycle. Feature-owned model elements
 * are materialized in the application model and carry source + purpose metadata.
 */
export class Feature {
  name: string;
  constructor(name) {
    this.name = name;
  }

  /**
   * Return model contributions for an entity.
   * @param {object} _entity
   * @param {object} _config
   * @returns {{attributes?: Record<string, object>, operations?: Record<string, object>, relationships?: Record<string, object>}}
   */
  contributions(_entity, _config = {}) {
    return {};
  }

  /**
   * Runtime lifecycle hooks. Subclasses override only what they need.
   */
  beforeCreate(_context) {}
  beforeUpdate(_context) {}
  beforeDelete(_context) {}
  beforeTransition(_context) {}
  afterCreate(_context) {}
  afterUpdate(_context) {}
  afterDelete(_context) {}
  afterTransition(_context) {}
}
