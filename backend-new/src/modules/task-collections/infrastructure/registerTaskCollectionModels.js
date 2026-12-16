import { DataTypes, Sequelize } from "sequelize";

const registry = new WeakMap();

export function registerTaskCollectionModels(sequelize) {
  if (!(sequelize instanceof Sequelize)) throw new TypeError("A Supabase Sequelize connection is required.");
  const cached = registry.get(sequelize);
  if (cached) return cached;

  const TaskCollection = sequelize.models.TaskCollection || sequelize.define("TaskCollection", {
    id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
    name: { type: DataTypes.TEXT, allowNull: false },
    slug: { type: DataTypes.TEXT, allowNull: false, unique: true },
    description: { type: DataTypes.TEXT, allowNull: false, defaultValue: "" },
    owner_user_id: { type: DataTypes.BIGINT, allowNull: false },
    workspace_id: { type: DataTypes.BIGINT, allowNull: true },
    domain_key: { type: DataTypes.TEXT, allowNull: true },
    primary_management_type: { type: DataTypes.TEXT, allowNull: true },
    primary_management_record_id: { type: DataTypes.BIGINT, allowNull: true },
    visibility: { type: DataTypes.TEXT, allowNull: false, defaultValue: "PRIVATE" },
    source: { type: DataTypes.TEXT, allowNull: false, defaultValue: "MANUAL" },
    status: { type: DataTypes.TEXT, allowNull: false, defaultValue: "ACTIVE" },
    created_at: { type: DataTypes.TEXT, allowNull: false },
    updated_at: { type: DataTypes.TEXT, allowNull: false },
    archived_at: { type: DataTypes.TEXT, allowNull: true },
  }, { tableName: "task_collections", timestamps: false, freezeTableName: true });

  const TaskCategory = sequelize.models.TaskCategory || sequelize.define("TaskCategory", {
    id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
    collection_id: { type: DataTypes.BIGINT, allowNull: false },
    key: { type: DataTypes.TEXT, allowNull: false },
    name: { type: DataTypes.TEXT, allowNull: false },
    description: { type: DataTypes.TEXT, allowNull: false, defaultValue: "" },
    is_builtin: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    sort_order: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    status: { type: DataTypes.TEXT, allowNull: false, defaultValue: "ACTIVE" },
    created_at: { type: DataTypes.TEXT, allowNull: false },
    updated_at: { type: DataTypes.TEXT, allowNull: false },
    archived_at: { type: DataTypes.TEXT, allowNull: true },
  }, { tableName: "task_categories", timestamps: false, freezeTableName: true });

  const TaskType = sequelize.models.TaskType || sequelize.define("TaskType", {
    id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
    collection_id: { type: DataTypes.BIGINT, allowNull: false },
    category_id: { type: DataTypes.BIGINT, allowNull: false },
    key: { type: DataTypes.TEXT, allowNull: false },
    name: { type: DataTypes.TEXT, allowNull: false },
    description: { type: DataTypes.TEXT, allowNull: false, defaultValue: "" },
    is_builtin: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    sort_order: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    status: { type: DataTypes.TEXT, allowNull: false, defaultValue: "ACTIVE" },
    created_at: { type: DataTypes.TEXT, allowNull: false },
    updated_at: { type: DataTypes.TEXT, allowNull: false },
    archived_at: { type: DataTypes.TEXT, allowNull: true },
  }, { tableName: "task_types", timestamps: false, freezeTableName: true });


  const Task = sequelize.models.Task || sequelize.define("Task", {
    id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
    collection_id: { type: DataTypes.BIGINT, allowNull: true },
    category_id: { type: DataTypes.BIGINT, allowNull: true },
    task_type_id: { type: DataTypes.BIGINT, allowNull: true },
    parent_task_id: { type: DataTypes.BIGINT, allowNull: true },
    domain_key: { type: DataTypes.TEXT, allowNull: true },
    title: { type: DataTypes.TEXT, allowNull: false },
    description: { type: DataTypes.TEXT, allowNull: false, defaultValue: "" },
    status: { type: DataTypes.TEXT, allowNull: false, defaultValue: "TODO" },
    priority: { type: DataTypes.TEXT, allowNull: false, defaultValue: "NORMAL" },
    source: { type: DataTypes.TEXT, allowNull: false, defaultValue: "MANUAL" },
    owner_user_id: { type: DataTypes.BIGINT, allowNull: false },
    created_by_user_id: { type: DataTypes.BIGINT, allowNull: false },
    due_at: { type: DataTypes.TEXT, allowNull: true },
    completed_at: { type: DataTypes.TEXT, allowNull: true },
    created_at: { type: DataTypes.TEXT, allowNull: false },
    updated_at: { type: DataTypes.TEXT, allowNull: false },
    archived_at: { type: DataTypes.TEXT, allowNull: true },
  }, { tableName: "tasks", timestamps: false, freezeTableName: true });

  const TaskTag = sequelize.models.TaskTag || sequelize.define("TaskTag", {
    id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
    collection_id: { type: DataTypes.BIGINT, allowNull: false },
    key: { type: DataTypes.TEXT, allowNull: false },
    name: { type: DataTypes.TEXT, allowNull: false },
    color: { type: DataTypes.TEXT, allowNull: true },
    description: { type: DataTypes.TEXT, allowNull: false, defaultValue: "" },
    created_by_user_id: { type: DataTypes.BIGINT, allowNull: false },
    created_at: { type: DataTypes.TEXT, allowNull: false },
    updated_at: { type: DataTypes.TEXT, allowNull: false },
    archived_at: { type: DataTypes.TEXT, allowNull: true },
  }, { tableName: "task_tags", timestamps: false, freezeTableName: true });

  const TaskTagAssignment = sequelize.models.TaskTagAssignment || sequelize.define("TaskTagAssignment", {
    id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
    collection_id: { type: DataTypes.BIGINT, allowNull: false },
    task_id: { type: DataTypes.BIGINT, allowNull: false },
    tag_id: { type: DataTypes.BIGINT, allowNull: false },
    assigned_by_user_id: { type: DataTypes.BIGINT, allowNull: false },
    created_at: { type: DataTypes.TEXT, allowNull: false },
  }, { tableName: "task_tag_assignments", timestamps: false, freezeTableName: true });

  const TaskContext = sequelize.models.TaskContext || sequelize.define("TaskContext", {
    id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
    collection_id: { type: DataTypes.BIGINT, allowNull: true },
    task_id: { type: DataTypes.BIGINT, allowNull: false, unique: true },
    purpose: { type: DataTypes.TEXT, allowNull: false, defaultValue: "" },
    method: { type: DataTypes.TEXT, allowNull: false, defaultValue: "" },
    planned_start_at: { type: DataTypes.TEXT, allowNull: true },
    planned_end_at: { type: DataTypes.TEXT, allowNull: true },
    timezone: { type: DataTypes.TEXT, allowNull: false, defaultValue: "" },
    location_type: { type: DataTypes.TEXT, allowNull: false, defaultValue: "OTHER" },
    location_name: { type: DataTypes.TEXT, allowNull: false, defaultValue: "" },
    location_address: { type: DataTypes.TEXT, allowNull: false, defaultValue: "" },
    recurrence: { type: DataTypes.TEXT, allowNull: false, defaultValue: "NONE" },
    custom_recurrence: { type: DataTypes.TEXT, allowNull: false, defaultValue: "" },
    estimated_duration_minutes: { type: DataTypes.INTEGER, allowNull: true },
    created_at: { type: DataTypes.TEXT, allowNull: false },
    updated_at: { type: DataTypes.TEXT, allowNull: false },
  }, { tableName: "task_contexts", timestamps: false, freezeTableName: true });

  const TaskActivityLog = sequelize.models.TaskActivityLog || sequelize.define("TaskActivityLog", {
    id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
    collection_id: { type: DataTypes.BIGINT, allowNull: true },
    task_id: { type: DataTypes.BIGINT, allowNull: false },
    user_id: { type: DataTypes.BIGINT, allowNull: false },
    event_type: { type: DataTypes.TEXT, allowNull: false },
    note: { type: DataTypes.TEXT, allowNull: false, defaultValue: "" },
    location_name: { type: DataTypes.TEXT, allowNull: true },
    occurred_at: { type: DataTypes.TEXT, allowNull: false },
    created_at: { type: DataTypes.TEXT, allowNull: false },
  }, { tableName: "task_activity_logs", timestamps: false, freezeTableName: true });


  const TaskClassificationLink = sequelize.models.TaskClassificationLink || sequelize.define("TaskClassificationLink", {
    id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
    collection_id: { type: DataTypes.BIGINT, allowNull: true },
    task_id: { type: DataTypes.BIGINT, allowNull: false },
    classification_type: { type: DataTypes.TEXT, allowNull: false },
    classification_id: { type: DataTypes.BIGINT, allowNull: false },
    relationship_type: { type: DataTypes.TEXT, allowNull: false, defaultValue: "RELATED_TO" },
    source: { type: DataTypes.TEXT, allowNull: false, defaultValue: "MANUAL" },
    created_by_user_id: { type: DataTypes.BIGINT, allowNull: true },
    created_at: { type: DataTypes.TEXT, allowNull: false },
    archived_at: { type: DataTypes.TEXT, allowNull: true },
  }, { tableName: "task_classification_links", timestamps: false, freezeTableName: true });

  const TaskDependency = sequelize.models.TaskDependency || sequelize.define("TaskDependency", {
    id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
    collection_id: { type: DataTypes.BIGINT, allowNull: true },
    task_id: { type: DataTypes.BIGINT, allowNull: false },
    depends_on_task_id: { type: DataTypes.BIGINT, allowNull: false },
    dependency_type: { type: DataTypes.TEXT, allowNull: false, defaultValue: "BLOCKS" },
    created_by_user_id: { type: DataTypes.BIGINT, allowNull: true },
    created_at: { type: DataTypes.TEXT, allowNull: false },
    archived_at: { type: DataTypes.TEXT, allowNull: true },
  }, { tableName: "task_dependencies", timestamps: false, freezeTableName: true });

  const TaskAssignment = sequelize.models.TaskAssignment || sequelize.define("TaskAssignment", {
    id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
    collection_id: { type: DataTypes.BIGINT, allowNull: false },
    task_id: { type: DataTypes.BIGINT, allowNull: false },
    assignee_user_id: { type: DataTypes.BIGINT, allowNull: false },
    assignment_role: { type: DataTypes.TEXT, allowNull: false, defaultValue: "OWNER" },
    assigned_by_user_id: { type: DataTypes.BIGINT, allowNull: true },
    assigned_at: { type: DataTypes.TEXT, allowNull: false },
    accepted_at: { type: DataTypes.TEXT, allowNull: true },
    completed_at: { type: DataTypes.TEXT, allowNull: true },
    status: { type: DataTypes.TEXT, allowNull: false, defaultValue: "ACTIVE" },
    archived_at: { type: DataTypes.TEXT, allowNull: true },
  }, { tableName: "task_assignments", timestamps: false, freezeTableName: true });

  const TaskStatusHistory = sequelize.models.TaskStatusHistory || sequelize.define("TaskStatusHistory", {
    id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
    collection_id: { type: DataTypes.BIGINT, allowNull: true },
    task_id: { type: DataTypes.BIGINT, allowNull: false },
    previous_status: { type: DataTypes.TEXT, allowNull: true },
    next_status: { type: DataTypes.TEXT, allowNull: false },
    changed_by_user_id: { type: DataTypes.BIGINT, allowNull: true },
    change_source: { type: DataTypes.TEXT, allowNull: false, defaultValue: "MANUAL" },
    note: { type: DataTypes.TEXT, allowNull: false, defaultValue: "" },
    changed_at: { type: DataTypes.TEXT, allowNull: false },
  }, { tableName: "task_status_history", timestamps: false, freezeTableName: true });

  // Core Task relationships remain application-level only. Optional records
  // must never prevent independent Task CRUD.
  TaskCollection.hasMany(Task, { foreignKey: "collection_id", as: "tasks", constraints: false });
  Task.belongsTo(TaskCollection, { foreignKey: "collection_id", as: "collection", constraints: false });

  TaskCategory.hasMany(Task, { foreignKey: "category_id", as: "tasks", constraints: false });
  Task.belongsTo(TaskCategory, { foreignKey: "category_id", as: "category", constraints: false });
  TaskType.hasMany(Task, { foreignKey: "task_type_id", as: "tasks", constraints: false });
  Task.belongsTo(TaskType, { foreignKey: "task_type_id", as: "taskType", constraints: false });

  Task.hasOne(TaskContext, { foreignKey: "task_id", as: "context", constraints: false });
  TaskContext.belongsTo(Task, { foreignKey: "task_id", as: "task", constraints: false });

  Task.hasMany(TaskActivityLog, { foreignKey: "task_id", as: "activityLogs", constraints: false });
  TaskActivityLog.belongsTo(Task, { foreignKey: "task_id", as: "task", constraints: false });

  Task.hasMany(TaskClassificationLink, { foreignKey: "task_id", as: "classificationLinks", constraints: false });
  TaskClassificationLink.belongsTo(Task, { foreignKey: "task_id", as: "task", constraints: false });

  // A task may depend on other tasks; reverse association identifies tasks
  // that are waiting on this task as a prerequisite.
  Task.hasMany(TaskDependency, { foreignKey: "task_id", as: "dependencies", constraints: false });
  TaskDependency.belongsTo(Task, { foreignKey: "task_id", as: "task", constraints: false });
  Task.hasMany(TaskDependency, { foreignKey: "depends_on_task_id", as: "dependentTasks", constraints: false });
  TaskDependency.belongsTo(Task, { foreignKey: "depends_on_task_id", as: "prerequisiteTask", constraints: false });

  Task.hasMany(TaskAssignment, { foreignKey: "task_id", as: "assignments", constraints: false });
  TaskAssignment.belongsTo(Task, { foreignKey: "task_id", as: "task", constraints: false });

  Task.hasMany(TaskStatusHistory, { foreignKey: "task_id", as: "statusHistory", constraints: false });
  TaskStatusHistory.belongsTo(Task, { foreignKey: "task_id", as: "task", constraints: false });

  // Self-referencing hierarchy: parentTask / childTasks.
  Task.belongsTo(Task, { foreignKey: "parent_task_id", as: "parentTask", constraints: false });
  Task.hasMany(Task, { foreignKey: "parent_task_id", as: "childTasks", constraints: false });

  Task.hasMany(TaskTagAssignment, { foreignKey: "task_id", as: "tagAssignments", constraints: false });
  TaskTagAssignment.belongsTo(Task, { foreignKey: "task_id", as: "task", constraints: false });

  const TaskAIAutonomySetting = sequelize.models.TaskAIAutonomySetting || sequelize.define("TaskAIAutonomySetting", {
    id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
    user_id: { type: DataTypes.BIGINT, allowNull: false, unique: true },
    enabled: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    actions: { type: DataTypes.JSONB, allowNull: false, defaultValue: {} },
    created_at: { type: DataTypes.TEXT, allowNull: false },
    updated_at: { type: DataTypes.TEXT, allowNull: false },
  }, { tableName: "task_ai_autonomy_settings", timestamps: false, freezeTableName: true });

  const TaskAIAuditLog = sequelize.models.TaskAIAuditLog || sequelize.define("TaskAIAuditLog", {
    id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
    actor_user_id: { type: DataTypes.BIGINT, allowNull: false },
    collection_id: { type: DataTypes.BIGINT, allowNull: true },
    task_id: { type: DataTypes.BIGINT, allowNull: true },
    action: { type: DataTypes.TEXT, allowNull: false },
    source: { type: DataTypes.TEXT, allowNull: false },
    request_id: { type: DataTypes.TEXT, allowNull: true },
    permission: { type: DataTypes.TEXT, allowNull: true },
    outcome: { type: DataTypes.TEXT, allowNull: false },
    error_code: { type: DataTypes.TEXT, allowNull: true },
    occurred_at: { type: DataTypes.TEXT, allowNull: false },
    created_at: { type: DataTypes.TEXT, allowNull: false },
  }, { tableName: "task_ai_action_audit_logs", timestamps: false, freezeTableName: true });


  const TaskExecutionPrompt = sequelize.models.TaskExecutionPrompt || sequelize.define("TaskExecutionPrompt", {
    id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
    owner_user_id: { type: DataTypes.BIGINT, allowNull: false },
    name: { type: DataTypes.TEXT, allowNull: false },
    description: { type: DataTypes.TEXT, allowNull: false, defaultValue: "" },
    prompt_template: { type: DataTypes.TEXT, allowNull: false },
    execution_mode: { type: DataTypes.TEXT, allowNull: false, defaultValue: "EXECUTE" },
    domain_key: { type: DataTypes.TEXT, allowNull: true },
    status: { type: DataTypes.TEXT, allowNull: false, defaultValue: "ACTIVE" },
    version: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 1 },
    created_at: { type: DataTypes.TEXT, allowNull: false },
    updated_at: { type: DataTypes.TEXT, allowNull: false },
    archived_at: { type: DataTypes.TEXT, allowNull: true },
  }, { tableName: "task_execution_prompts", timestamps: false, freezeTableName: true });

  const TaskExecutionHistory = sequelize.models.TaskExecutionHistory || sequelize.define("TaskExecutionHistory", {
    id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
    owner_user_id: { type: DataTypes.BIGINT, allowNull: false },
    task_id: { type: DataTypes.BIGINT, allowNull: false },
    prompt_id: { type: DataTypes.BIGINT, allowNull: true },
    prompt_name_snapshot: { type: DataTypes.TEXT, allowNull: false },
    prompt_version: { type: DataTypes.INTEGER, allowNull: false },
    execution_mode: { type: DataTypes.TEXT, allowNull: false },
    input_snapshot: { type: DataTypes.JSONB, allowNull: false, defaultValue: {} },
    prompt_snapshot: { type: DataTypes.TEXT, allowNull: false },
    provider: { type: DataTypes.TEXT, allowNull: true },
    model: { type: DataTypes.TEXT, allowNull: true },
    usage: { type: DataTypes.JSONB, allowNull: true },
    result_text: { type: DataTypes.TEXT, allowNull: true },
    status: { type: DataTypes.TEXT, allowNull: false },
    error_code: { type: DataTypes.TEXT, allowNull: true },
    error_message: { type: DataTypes.TEXT, allowNull: true },
    request_id: { type: DataTypes.TEXT, allowNull: true },
    started_at: { type: DataTypes.TEXT, allowNull: false },
    completed_at: { type: DataTypes.TEXT, allowNull: true },
    created_at: { type: DataTypes.TEXT, allowNull: false },
  }, { tableName: "task_execution_history", timestamps: false, freezeTableName: true });

  const TaskResourceAssignment = sequelize.models.TaskResourceAssignment || sequelize.define("TaskResourceAssignment", {
    id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
    owner_user_id: { type: DataTypes.BIGINT, allowNull: false },
    task_id: { type: DataTypes.BIGINT, allowNull: false },
    resource_id: { type: DataTypes.BIGINT, allowNull: true },
    resource_type: { type: DataTypes.TEXT, allowNull: false },
    resource_key: { type: DataTypes.TEXT, allowNull: false },
    display_name: { type: DataTypes.TEXT, allowNull: false, defaultValue: "" },
    provider_slug: { type: DataTypes.TEXT, allowNull: true },
    model_key: { type: DataTypes.TEXT, allowNull: true },
    is_primary: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    configuration_json: { type: DataTypes.JSONB, allowNull: false, defaultValue: {} },
    status: { type: DataTypes.TEXT, allowNull: false, defaultValue: "ACTIVE" },
    created_at: { type: DataTypes.TEXT, allowNull: false },
    updated_at: { type: DataTypes.TEXT, allowNull: false },
    archived_at: { type: DataTypes.TEXT, allowNull: true },
  }, { tableName: "task_resource_assignments", timestamps: false, freezeTableName: true });

  const TaskResource = sequelize.models.TaskResource || sequelize.define("TaskResource", {
    id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
    owner_user_id: { type: DataTypes.BIGINT, allowNull: false },
    resource_type: { type: DataTypes.TEXT, allowNull: false },
    resource_key: { type: DataTypes.TEXT, allowNull: false },
    display_name: { type: DataTypes.TEXT, allowNull: false },
    description: { type: DataTypes.TEXT, allowNull: false, defaultValue: "" },
    capabilities_json: { type: DataTypes.JSONB, allowNull: false, defaultValue: [] },
    configuration_json: { type: DataTypes.JSONB, allowNull: false, defaultValue: {} },
    status: { type: DataTypes.TEXT, allowNull: false, defaultValue: "ACTIVE" },
    created_at: { type: DataTypes.TEXT, allowNull: false },
    updated_at: { type: DataTypes.TEXT, allowNull: false },
    archived_at: { type: DataTypes.TEXT, allowNull: true },
  }, { tableName: "task_resources", timestamps: false, freezeTableName: true });

  if (!Task.associations.resourceAssignments) Task.hasMany(TaskResourceAssignment, { foreignKey: "task_id", as: "resourceAssignments", constraints: false });
  if (!TaskResourceAssignment.associations.task) TaskResourceAssignment.belongsTo(Task, { foreignKey: "task_id", as: "task", constraints: false });
  if (!TaskResource.associations.taskAssignments) TaskResource.hasMany(TaskResourceAssignment, { foreignKey: "resource_id", as: "taskAssignments", constraints: false });
  if (!TaskResourceAssignment.associations.catalogResource) TaskResourceAssignment.belongsTo(TaskResource, { foreignKey: "resource_id", as: "catalogResource", constraints: false });

  const UserSavedFilterView = sequelize.models.UserSavedFilterView || sequelize.define("UserSavedFilterView", {
    id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
    user_id: { type: DataTypes.BIGINT, allowNull: false },
    name: { type: DataTypes.TEXT, allowNull: false },
    filters: { type: DataTypes.JSONB, allowNull: false, defaultValue: {} },
    created_at: { type: DataTypes.TEXT, allowNull: false },
    updated_at: { type: DataTypes.TEXT, allowNull: false },
  }, { tableName: "user_saved_filter_views", timestamps: false, freezeTableName: true });

  const models = Object.freeze({ TaskCollection, TaskCategory, TaskType, Task, TaskTag, TaskTagAssignment, TaskContext, TaskActivityLog, TaskClassificationLink, TaskDependency, TaskAssignment, TaskStatusHistory, TaskAIAutonomySetting, TaskAIAuditLog, TaskExecutionPrompt, TaskExecutionHistory, TaskResourceAssignment, TaskResource, UserSavedFilterView });
  registry.set(sequelize, models);
  return models;
}
