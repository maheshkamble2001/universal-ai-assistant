function plain(row) { return row?.get ? row.get({ plain: true }) : row; }

export function createWorkflowManagementService({ WorkflowDefinition, WorkflowVersion } = {}) {
  if (!WorkflowDefinition || !WorkflowVersion) throw new TypeError("Workflow models are required.");
  return Object.freeze({
    async syncRegistry(entries, actor) {
      if (!Array.isArray(entries) || entries.length > 200) {
        throw Object.assign(new Error("A registry array with at most 200 entries is required."), { statusCode: 400, code: "INVALID_WORKFLOW_REGISTRY" });
      }
      const results = [];
      for (const entry of entries) {
        const workflowKey = String(entry?.id || "").trim();
        const name = String(entry?.name || "").trim();
        if (!/^[a-z0-9][a-z0-9-]{1,119}$/.test(workflowKey) || !name) continue;
        const [workflow, created] = await WorkflowDefinition.findOrCreate({
          where: { workflow_key: workflowKey },
          defaults: {
            workflow_key: workflowKey, name,
            area: String(entry.area || "General"),
            description: String(entry.summary || ""),
            lifecycle_status: "ACTIVE",
            created_by: actor?.userId || actor?.id || null,
            created_at: new Date(), updated_at: new Date(),
          },
        });
        if (created) {
          const version = await WorkflowVersion.create({
            workflow_id: workflow.id, version_number: 1,
            definition_json: entry, change_summary: "Initial import from the Aether workflow registry.",
            status: "APPROVED", created_by: actor?.userId || actor?.id || null,
            approved_by: actor?.userId || actor?.id || null,
            created_at: new Date(), approved_at: new Date(),
          });
          await workflow.update({ active_version_id: version.id, updated_at: new Date() });
        }
        results.push({ workflowKey, created });
      }
      return { total: results.length, created: results.filter((item) => item.created).length, existing: results.filter((item) => !item.created).length };
    },
    async list() {
      const rows = await WorkflowDefinition.findAll({
        where: { lifecycle_status: "ACTIVE" },
        include: [{ model: WorkflowVersion, as: "versions", required: false }],
        order: [["area", "ASC"], ["name", "ASC"]],
      });
      return rows.map((row) => {
        const item = plain(row);
        const versions = (item.versions || []).sort((a, b) => b.version_number - a.version_number);
        return { ...item, versions };
      });
    },
    async history(workflowId) {
      const workflow = await WorkflowDefinition.findByPk(workflowId);
      if (!workflow) throw Object.assign(new Error("Workflow was not found."), { statusCode: 404, code: "WORKFLOW_NOT_FOUND" });
      const versions = await WorkflowVersion.findAll({
        where: { workflow_id: workflowId }, order: [["version_number", "DESC"]],
      });
      return { workflow: plain(workflow), versions: versions.map(plain) };
    },
    async createDraft(workflowId, payload, actor) {
      const workflow = await WorkflowDefinition.findByPk(workflowId);
      if (!workflow) throw Object.assign(new Error("Workflow was not found."), { statusCode: 404, code: "WORKFLOW_NOT_FOUND" });
      const latest = await WorkflowVersion.max("version_number", { where: { workflow_id: workflowId } }) || 0;
      return WorkflowVersion.create({
        workflow_id: workflowId,
        version_number: Number(latest) + 1,
        definition_json: payload.definition,
        change_summary: payload.changeSummary,
        status: "DRAFT",
        created_by: actor?.userId || actor?.id || null,
        created_at: new Date(),
      });
    },
    async approve(workflowId, versionId, actor) {
      return WorkflowDefinition.sequelize.transaction(async (transaction) => {
        const workflow = await WorkflowDefinition.findByPk(workflowId, { transaction, lock: transaction.LOCK.UPDATE });
        if (!workflow) throw Object.assign(new Error("Workflow was not found."), { statusCode: 404, code: "WORKFLOW_NOT_FOUND" });
        const version = await WorkflowVersion.findOne({
          where: { id: versionId, workflow_id: workflowId, status: "DRAFT" }, transaction, lock: transaction.LOCK.UPDATE,
        });
        if (!version) throw Object.assign(new Error("A draft version was not found."), { statusCode: 404, code: "WORKFLOW_DRAFT_NOT_FOUND" });
        const now = new Date();
        await version.update({ status: "APPROVED", approved_by: actor?.userId || actor?.id || null, approved_at: now }, { transaction });
        await workflow.update({ active_version_id: version.id, updated_at: now }, { transaction });
        return { workflow: plain(workflow), version: plain(version) };
      });
    },
  });
}
