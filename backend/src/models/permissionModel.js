
import { Role, Permission } from "../database/models/index.js";

/**
 * Checks whether a role has a specific permission.
 *
 * @param {number} roleId
 * @param {string} permissionName
 * @returns {Promise<object|null>}
 */
export async function hasPermission(roleId, permissionName) {
  const normalizedRoleId = Number(roleId);

  if (
    !Number.isSafeInteger(normalizedRoleId) ||
    normalizedRoleId <= 0 ||
    typeof permissionName !== "string" ||
    !permissionName.trim()
  ) {
    return null;
  }

  const role = await Role.findOne({
    attributes: ["id", "name"],
    where: {
      id: normalizedRoleId,
    },
    include: [
      {
        model: Permission,
        as: "permissions",
        attributes: ["name"],
        through: {
          attributes: [],
        },
        where: {
          name: permissionName.trim(),
        },
        required: true,
      },
    ],
  });

  if (!role || !role.permissions?.length) {
    return null;
  }

  return {
    role_name: role.name,
    permission_name: role.permissions[0].name,
  };
}

export default hasPermission;
