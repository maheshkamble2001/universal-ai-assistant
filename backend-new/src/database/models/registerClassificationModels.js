import { DataTypes, Sequelize } from "sequelize";

export const CLASSIFICATION_TYPES = Object.freeze([
  {
    "key": "professions",
    "modelName": "ClassificationProfession",
    "tableName": "classification_professions"
  },
  {
    "key": "roles",
    "modelName": "ClassificationRole",
    "tableName": "classification_roles"
  },
  {
    "key": "designations",
    "modelName": "ClassificationDesignation",
    "tableName": "classification_designations"
  },
  {
    "key": "skills",
    "modelName": "ClassificationSkill",
    "tableName": "classification_skills"
  },
  {
    "key": "expertise",
    "modelName": "ClassificationExpertise",
    "tableName": "classification_expertise"
  },
  {
    "key": "categories",
    "modelName": "ClassificationCategory",
    "tableName": "classification_categories"
  },
  {
    "key": "responsibilities",
    "modelName": "ClassificationResponsibility",
    "tableName": "classification_responsibilities"
  },
  {
    "key": "departments",
    "modelName": "ClassificationDepartment",
    "tableName": "classification_departments"
  },
  {
    "key": "businesses",
    "modelName": "ClassificationBusiness",
    "tableName": "classification_businesses"
  },
  {
    "key": "industries",
    "modelName": "ClassificationIndustry",
    "tableName": "classification_industries"
  },
  {
    "key": "requirements",
    "modelName": "ClassificationRequirement",
    "tableName": "classification_requirements"
  },
  {
    "key": "goals",
    "modelName": "ClassificationGoal",
    "tableName": "classification_goals"
  },
  {
    "key": "objectives",
    "modelName": "ClassificationObjective",
    "tableName": "classification_objectives"
  },
  {
    "key": "projects",
    "modelName": "ClassificationProject",
    "tableName": "classification_projects"
  },
  {
    "key": "clients",
    "modelName": "ClassificationClient",
    "tableName": "classification_clients"
  },
  {
    "key": "processes",
    "modelName": "ClassificationProcess",
    "tableName": "classification_processes"
  },
  {
    "key": "workflows",
    "modelName": "ClassificationWorkflow",
    "tableName": "classification_workflows"
  },
  {
    "key": "locations",
    "modelName": "ClassificationLocation",
    "tableName": "classification_locations"
  },
  {
    "key": "resources",
    "modelName": "ClassificationResource",
    "tableName": "classification_resources"
  },
  {
    "key": "tools",
    "modelName": "ClassificationTool",
    "tableName": "classification_tools"
  }
]);

const registeredClassificationModels = new WeakMap();

function assertConnection(connection) {
  if (!(connection instanceof Sequelize)) throw new TypeError("A Sequelize Supabase connection is required.");
}

function defineRecordModel(connection, definition) {
  const model = connection.define(definition.modelName, {
    id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
    name: { type: DataTypes.TEXT, allowNull: false },
    slug: { type: DataTypes.TEXT, allowNull: false },
    code: { type: DataTypes.TEXT, allowNull: true },
    description: { type: DataTypes.TEXT, allowNull: false, defaultValue: "" },
    parent_id: { type: DataTypes.BIGINT, allowNull: true },
    visibility_scope: { type: DataTypes.TEXT, allowNull: false, defaultValue: "PERSONAL" },
    owner_user_id: { type: DataTypes.BIGINT, allowNull: true },
    workspace_id: { type: DataTypes.BIGINT, allowNull: true },
    source: { type: DataTypes.TEXT, allowNull: false, defaultValue: "MANUAL" },
    created_by: { type: DataTypes.BIGINT, allowNull: true },
    updated_by: { type: DataTypes.BIGINT, allowNull: true },
    status: { type: DataTypes.TEXT, allowNull: false, defaultValue: "ACTIVE" },
    attributes_json: { type: DataTypes.JSONB, allowNull: false, defaultValue: {} },
    created_at: { type: DataTypes.TEXT, allowNull: false },
    updated_at: { type: DataTypes.TEXT, allowNull: false },
    archived_at: { type: DataTypes.TEXT, allowNull: true },
  }, { tableName: definition.tableName, timestamps: false, freezeTableName: true });

  model.hasMany(model, { foreignKey: "parent_id", as: "children", constraints: false });
  model.belongsTo(model, { foreignKey: "parent_id", as: "parent", constraints: false });
  return model;
}

export function registerClassificationModels(supabase) {
  assertConnection(supabase);
  const existing = registeredClassificationModels.get(supabase);
  if (existing) return existing;
  const records = Object.fromEntries(CLASSIFICATION_TYPES.map((definition) => [
    definition.key,
    defineRecordModel(supabase, definition),
  ]));

  const ClassificationRelationship = supabase.define("ClassificationRelationship", {
    id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
    source_type: { type: DataTypes.TEXT, allowNull: false },
    source_id: { type: DataTypes.BIGINT, allowNull: false },
    target_type: { type: DataTypes.TEXT, allowNull: false },
    target_id: { type: DataTypes.BIGINT, allowNull: false },
    relationship_type: { type: DataTypes.TEXT, allowNull: false },
    source_origin: { type: DataTypes.TEXT, allowNull: false, defaultValue: "MANUAL" },
    created_by: { type: DataTypes.BIGINT, allowNull: true },
    created_at: { type: DataTypes.TEXT, allowNull: false },
  }, { tableName: "classification_relationships", timestamps: false, freezeTableName: true });

  const ClassificationAlias = supabase.define("ClassificationAlias", {
    id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
    classification_type: { type: DataTypes.TEXT, allowNull: false },
    classification_id: { type: DataTypes.BIGINT, allowNull: false },
    alias: { type: DataTypes.TEXT, allowNull: false },
    language_code: { type: DataTypes.TEXT, allowNull: false, defaultValue: "en" },
    source: { type: DataTypes.TEXT, allowNull: false, defaultValue: "MANUAL" },
    created_by: { type: DataTypes.BIGINT, allowNull: true },
    created_at: { type: DataTypes.TEXT, allowNull: false },
  }, { tableName: "classification_aliases", timestamps: false, freezeTableName: true });

  const ClassificationGenerationRun = supabase.define("ClassificationGenerationRun", {
    id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
    classification_type: { type: DataTypes.TEXT, allowNull: false },
    generation_mode: { type: DataTypes.TEXT, allowNull: false },
    status: { type: DataTypes.TEXT, allowNull: false, defaultValue: "PENDING" },
    requested_by: { type: DataTypes.BIGINT, allowNull: true },
    input_json: { type: DataTypes.JSONB, allowNull: false, defaultValue: {} },
    result_summary_json: { type: DataTypes.JSONB, allowNull: false, defaultValue: {} },
    created_count: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    skipped_count: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    failed_count: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    error_message: { type: DataTypes.TEXT, allowNull: true },
    started_at: { type: DataTypes.TEXT, allowNull: true },
    completed_at: { type: DataTypes.TEXT, allowNull: true },
    created_at: { type: DataTypes.TEXT, allowNull: false },
  }, { tableName: "classification_generation_runs", timestamps: false, freezeTableName: true });

  const ClassificationTypeRegistry = supabase.define("ClassificationTypeRegistry", {
    id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
    type_key: { type: DataTypes.TEXT, allowNull: false },
    display_name: { type: DataTypes.TEXT, allowNull: false },
    description: { type: DataTypes.TEXT, allowNull: false, defaultValue: "" },
    dimension_key: { type: DataTypes.TEXT, allowNull: false },
    dimension_name: { type: DataTypes.TEXT, allowNull: false },
    purpose: { type: DataTypes.TEXT, allowNull: false, defaultValue: "" },
    parent_type_key: { type: DataTypes.TEXT, allowNull: true },
    value_model: { type: DataTypes.TEXT, allowNull: false, defaultValue: "ENTITY" },
    supports_hierarchy: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    supports_relationships: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    visibility_scope: { type: DataTypes.TEXT, allowNull: false, defaultValue: "SYSTEM" },
    owner_user_id: { type: DataTypes.BIGINT, allowNull: true },
    workspace_id: { type: DataTypes.BIGINT, allowNull: true },
    source: { type: DataTypes.TEXT, allowNull: false, defaultValue: "SYSTEM" },
    status: { type: DataTypes.TEXT, allowNull: false, defaultValue: "ACTIVE" },
    metadata_json: { type: DataTypes.JSONB, allowNull: false, defaultValue: {} },
    created_by: { type: DataTypes.BIGINT, allowNull: true },
    updated_by: { type: DataTypes.BIGINT, allowNull: true },
    created_at: { type: DataTypes.DATE, allowNull: false },
    updated_at: { type: DataTypes.DATE, allowNull: false },
    archived_at: { type: DataTypes.DATE, allowNull: true },
  }, { tableName: "classification_type_registry", timestamps: false, freezeTableName: true });

  const ClassificationTypeCandidate = supabase.define("ClassificationTypeCandidate", {
    id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
    candidate_name: { type: DataTypes.TEXT, allowNull: false },
    candidate_key: { type: DataTypes.TEXT, allowNull: false },
    description: { type: DataTypes.TEXT, allowNull: false, defaultValue: "" },
    proposed_dimension_key: { type: DataTypes.TEXT, allowNull: true },
    proposed_dimension_name: { type: DataTypes.TEXT, allowNull: true },
    candidate_kind: { type: DataTypes.TEXT, allowNull: false, defaultValue: "TYPE" },
    purpose: { type: DataTypes.TEXT, allowNull: false, defaultValue: "" },
    source: { type: DataTypes.TEXT, allowNull: false, defaultValue: "MANUAL" },
    source_reference: { type: DataTypes.TEXT, allowNull: true },
    review_status: { type: DataTypes.TEXT, allowNull: false, defaultValue: "PENDING" },
    possible_duplicate_of: { type: DataTypes.BIGINT, allowNull: true },
    overlap_notes: { type: DataTypes.TEXT, allowNull: false, defaultValue: "" },
    proposed_type_key: { type: DataTypes.TEXT, allowNull: true },
    submitted_by: { type: DataTypes.BIGINT, allowNull: true },
    reviewed_by: { type: DataTypes.BIGINT, allowNull: true },
    review_notes: { type: DataTypes.TEXT, allowNull: false, defaultValue: "" },
    metadata_json: { type: DataTypes.JSONB, allowNull: false, defaultValue: {} },
    created_at: { type: DataTypes.DATE, allowNull: false },
    updated_at: { type: DataTypes.DATE, allowNull: false },
    reviewed_at: { type: DataTypes.DATE, allowNull: true },
  }, { tableName: "classification_type_candidates", timestamps: false, freezeTableName: true });

  const ClassificationTypeValue = supabase.define("ClassificationTypeValue", {
    id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
    type_key: { type: DataTypes.TEXT, allowNull: false },
    name: { type: DataTypes.TEXT, allowNull: false },
    slug: { type: DataTypes.TEXT, allowNull: false },
    code: { type: DataTypes.TEXT, allowNull: true },
    description: { type: DataTypes.TEXT, allowNull: false, defaultValue: "" },
    parent_id: { type: DataTypes.BIGINT, allowNull: true },
    visibility_scope: { type: DataTypes.TEXT, allowNull: false, defaultValue: "PERSONAL" },
    owner_user_id: { type: DataTypes.BIGINT, allowNull: true },
    workspace_id: { type: DataTypes.BIGINT, allowNull: true },
    source: { type: DataTypes.TEXT, allowNull: false, defaultValue: "MANUAL" },
    created_by: { type: DataTypes.BIGINT, allowNull: true },
    updated_by: { type: DataTypes.BIGINT, allowNull: true },
    status: { type: DataTypes.TEXT, allowNull: false, defaultValue: "ACTIVE" },
    attributes_json: { type: DataTypes.JSONB, allowNull: false, defaultValue: {} },
    created_at: { type: DataTypes.DATE, allowNull: false },
    updated_at: { type: DataTypes.DATE, allowNull: false },
    archived_at: { type: DataTypes.DATE, allowNull: true },
  }, { tableName: "classification_type_values", timestamps: false, freezeTableName: true });

  const ClassificationManagementRegistry = supabase.define("ClassificationManagementRegistry", {
    id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
    management_key: { type: DataTypes.TEXT, allowNull: false, unique: true },
    type_key: { type: DataTypes.TEXT, allowNull: false },
    display_name: { type: DataTypes.TEXT, allowNull: false },
    definition: { type: DataTypes.TEXT, allowNull: false },
    purpose: { type: DataTypes.TEXT, allowNull: false },
    scope_json: { type: DataTypes.JSONB, allowNull: false, defaultValue: {} },
    attributes_json: { type: DataTypes.JSONB, allowNull: false, defaultValue: [] },
    relationships_json: { type: DataTypes.JSONB, allowNull: false, defaultValue: [] },
    generation_rules_json: { type: DataTypes.JSONB, allowNull: false, defaultValue: {} },
    validation_rules_json: { type: DataTypes.JSONB, allowNull: false, defaultValue: {} },
    ai_instructions: { type: DataTypes.TEXT, allowNull: false },
    source: { type: DataTypes.TEXT, allowNull: false, defaultValue: "AI" },
    status: { type: DataTypes.TEXT, allowNull: false, defaultValue: "DRAFT" },
    metadata_json: { type: DataTypes.JSONB, allowNull: false, defaultValue: {} },
    created_by: { type: DataTypes.BIGINT, allowNull: true },
    updated_by: { type: DataTypes.BIGINT, allowNull: true },
    created_at: { type: DataTypes.DATE, allowNull: false },
    updated_at: { type: DataTypes.DATE, allowNull: false },
    archived_at: { type: DataTypes.DATE, allowNull: true },
  }, { tableName: "classification_management_registry", timestamps: false, freezeTableName: true });

  const models = Object.freeze({
    ...records,
    typeRegistry: ClassificationTypeRegistry,
    managementRegistry: ClassificationManagementRegistry,
    typeCandidates: ClassificationTypeCandidate,
    typeValues: ClassificationTypeValue,
    relationships: ClassificationRelationship,
    aliases: ClassificationAlias,
    generationRuns: ClassificationGenerationRun,
  });
  registeredClassificationModels.set(supabase, models);
  return models;
}

export default registerClassificationModels;
