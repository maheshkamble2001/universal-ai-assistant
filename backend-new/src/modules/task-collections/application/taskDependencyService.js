function problem(message, code, statusCode = 400) { throw Object.assign(new Error(message), { code, statusCode }); }
function positiveId(value, label) { const parsed = Number(value); if (!Number.isSafeInteger(parsed) || parsed < 1) problem(`A valid ${label} is required.`, "VALIDATION_ERROR"); return parsed; }
const TYPES = new Set(["BLOCKS", "RELATES_TO", "DUPLICATES"]);
function createsCycle(edges, taskId, dependsOnTaskId) {
  const graph = new Map();
  for (const edge of edges) {
    const from = Number(edge.task_id), to = Number(edge.depends_on_task_id);
    if (!graph.has(from)) graph.set(from, []);
    graph.get(from).push(to);
  }
  const stack = [dependsOnTaskId], visited = new Set();
  while (stack.length) {
    const current = stack.pop();
    if (current === taskId) return true;
    if (visited.has(current)) continue;
    visited.add(current);
    stack.push(...(graph.get(current) || []));
  }
  return false;
}
export function createTaskDependencyService({ repository } = {}) {
  const required = ["findOwnedCollection", "findOwnedTask", "list", "listBlockingEdges", "create", "archive"];
  if (!repository || !required.every(key => typeof repository[key] === "function")) throw new TypeError("A complete task dependency repository is required.");
  async function assertTask(collectionId, taskId, ownerUserId) {
    if (!await repository.findOwnedCollection({ collectionId, ownerUserId })) problem("Task collection was not found.", "NOT_FOUND", 404);
    if (!await repository.findOwnedTask({ collectionId, taskId, ownerUserId })) problem("Task was not found in this collection.", "NOT_FOUND", 404);
  }
  return Object.freeze({
    async list({ collectionId, taskId, ownerUserId } = {}) {
      const collection = positiveId(collectionId, "collection id"), task = positiveId(taskId, "task id"), owner = positiveId(ownerUserId, "user id");
      await assertTask(collection, task, owner);
      return repository.list({ collectionId: collection, taskId: task });
    },
    async create({ collectionId, taskId, ownerUserId, input = {} } = {}) {
      const collection = positiveId(collectionId, "collection id"), task = positiveId(taskId, "task id"), owner = positiveId(ownerUserId, "user id");
      const dependsOnTask = positiveId(input.dependsOnTaskId, "dependency task id");
      if (task === dependsOnTask) problem("A task cannot depend on itself.", "TASK_DEPENDENCY_SELF_REFERENCE");
      await assertTask(collection, task, owner);
      if (!await repository.findOwnedTask({ collectionId: collection, taskId: dependsOnTask, ownerUserId: owner })) problem("Dependency target must be an active task in this collection.", "TASK_DEPENDENCY_TARGET_NOT_FOUND", 404);
      const type = String(input.dependencyType || "BLOCKS").trim().toUpperCase();
      if (!TYPES.has(type)) problem("Dependency type is not supported.", "TASK_DEPENDENCY_TYPE_INVALID");
      if (type === "BLOCKS") {
        const edges = await repository.listBlockingEdges({ collectionId: collection });
        if (createsCycle(edges, task, dependsOnTask)) problem("This blocking dependency would create a cycle.", "TASK_DEPENDENCY_CYCLE");
      }
      await repository.create({ collectionId: collection, taskId: task, dependsOnTaskId: dependsOnTask, dependencyType: type, createdByUserId: owner });
      return repository.list({ collectionId: collection, taskId: task });
    },
    async archive({ collectionId, taskId, dependencyId, ownerUserId } = {}) {
      const collection = positiveId(collectionId, "collection id"), task = positiveId(taskId, "task id"), dependency = positiveId(dependencyId, "dependency id"), owner = positiveId(ownerUserId, "user id");
      await assertTask(collection, task, owner);
      if (!await repository.archive({ collectionId: collection, taskId: task, dependencyId: dependency })) problem("Task dependency was not found.", "TASK_DEPENDENCY_NOT_FOUND", 404);
      return repository.list({ collectionId: collection, taskId: task });
    },
  });
}
