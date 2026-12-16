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
  const required = ["findOwnedTask", "findOwnedCollection", "listGraph", "list", "listBlockingEdges", "create", "archive"];
  if (!repository || !required.every(key => typeof repository[key] === "function")) throw new TypeError("A complete task dependency repository is required.");
  async function assertTask(taskId, ownerUserId, expectedCollectionId = null) {
    const task = await repository.findOwnedTask({ taskId, ownerUserId });
    if (!task) problem("Task was not found.", "NOT_FOUND", 404);
    if (expectedCollectionId !== null && Number(task.collection_id) !== expectedCollectionId) problem("Task was not found in this collection.", "NOT_FOUND", 404);
    return task;
  }
  return Object.freeze({
    async graph({ scope = "ALL", collectionId = null, ownerUserId } = {}) {
      const owner = positiveId(ownerUserId, "user id");
      const normalizedScope = String(scope || "ALL").trim().toUpperCase();
      if (!["ALL", "INDEPENDENT", "COLLECTION"].includes(normalizedScope)) problem("Graph scope must be ALL, INDEPENDENT or COLLECTION.", "TASK_DEPENDENCY_GRAPH_SCOPE_INVALID");
      let collection = null, selectedCollectionId = null;
      if (normalizedScope === "COLLECTION") {
        selectedCollectionId = positiveId(collectionId, "collection id");
        collection = await repository.findOwnedCollection({ collectionId: selectedCollectionId, ownerUserId: owner });
        if (!collection) problem("Task collection was not found.", "NOT_FOUND", 404);
      }
      const result = await repository.listGraph({ ownerUserId: owner, scope: normalizedScope, collectionId: selectedCollectionId });
      const nodes = result.nodes || [], edges = result.edges || [];
      const byId = new Map(nodes.map(node => [Number(node.id), node]));
      const incoming = new Map(nodes.map(node => [Number(node.id), 0]));
      const outgoing = new Map(nodes.map(node => [Number(node.id), []]));
      for (const edge of edges) if (edge.dependency_type === "BLOCKS") {
        const prerequisite = Number(edge.depends_on_task_id), dependent = Number(edge.task_id);
        if (byId.has(prerequisite) && byId.has(dependent)) {
          outgoing.get(prerequisite).push(dependent);
          incoming.set(dependent, incoming.get(dependent) + 1);
        }
      }
      const ready = [...incoming].filter(([, count]) => count === 0).map(([id]) => id).sort((a,b)=>a-b);
      const executionOrder = [];
      while (ready.length) {
        const id = ready.shift(); executionOrder.push(byId.get(id));
        for (const dependent of outgoing.get(id) || []) {
          incoming.set(dependent, incoming.get(dependent) - 1);
          if (incoming.get(dependent) === 0) { ready.push(dependent); ready.sort((a,b)=>a-b); }
        }
      }
      const cycleTaskIds = [...incoming].filter(([, count]) => count > 0).map(([id]) => id).sort((a,b)=>a-b);
      const hasBlockingCycle = cycleTaskIds.length > 0;
      const eligibleTasks = hasBlockingCycle ? [] : executionOrder.filter(task => {
        if (!["TODO", "IN_PROGRESS"].includes(String(task.status || "").toUpperCase())) return false;
        return edges.filter(edge => Number(edge.task_id) === Number(task.id) && edge.dependency_type === "BLOCKS").every(edge => String(byId.get(Number(edge.depends_on_task_id))?.status || "").toUpperCase() === "DONE");
      });
      const nextEligibleTask = eligibleTasks[0] || null;
      return { scope: normalizedScope, collection, nodes, edges, executionOrder, eligibleTasks, nextEligibleTask, hasBlockingCycle, cycleTaskIds, truncated: Boolean(result.truncated) };
    },
    async list({ collectionId = null, taskId, ownerUserId } = {}) {
      const task = positiveId(taskId, "task id"), owner = positiveId(ownerUserId, "user id");
      const collection = collectionId == null ? null : positiveId(collectionId, "collection id");
      await assertTask(task, owner, collection);
      return repository.list({ taskId: task, ownerUserId: owner });
    },
    async create({ collectionId = null, taskId, ownerUserId, input = {} } = {}) {
      const task = positiveId(taskId, "task id"), owner = positiveId(ownerUserId, "user id");
      const collection = collectionId == null ? null : positiveId(collectionId, "collection id");
      const dependsOnTask = positiveId(input.dependsOnTaskId, "dependency task id");
      if (task === dependsOnTask) problem("A task cannot depend on itself.", "TASK_DEPENDENCY_SELF_REFERENCE");
      const sourceTask = await assertTask(task, owner, collection);
      const targetTask = await assertTask(dependsOnTask, owner);
      const type = String(input.dependencyType || "BLOCKS").trim().toUpperCase();
      if (!TYPES.has(type)) problem("Dependency type is not supported.", "TASK_DEPENDENCY_TYPE_INVALID");
      if (type === "BLOCKS") {
        const edges = await repository.listBlockingEdges({ ownerUserId: owner });
        if (createsCycle(edges, task, dependsOnTask)) problem("This blocking dependency would create a cycle.", "TASK_DEPENDENCY_CYCLE");
      }
      const edgeCollectionId = sourceTask.collection_id != null && Number(sourceTask.collection_id) === Number(targetTask.collection_id)
        ? Number(sourceTask.collection_id) : null;
      await repository.create({ collectionId: edgeCollectionId, taskId: task, dependsOnTaskId: dependsOnTask, dependencyType: type, createdByUserId: owner });
      return repository.list({ taskId: task, ownerUserId: owner });
    },
    async archive({ collectionId = null, taskId, dependencyId, ownerUserId } = {}) {
      const task = positiveId(taskId, "task id"), dependency = positiveId(dependencyId, "dependency id"), owner = positiveId(ownerUserId, "user id");
      const collection = collectionId == null ? null : positiveId(collectionId, "collection id");
      await assertTask(task, owner, collection);
      if (!await repository.archive({ taskId: task, dependencyId: dependency })) problem("Task dependency was not found.", "TASK_DEPENDENCY_NOT_FOUND", 404);
      return repository.list({ taskId: task, ownerUserId: owner });
    },
  });
}
