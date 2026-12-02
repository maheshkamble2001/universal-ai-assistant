import { getDatabaseConnection } from "../config/databaseConnections.js";
import { registerApplicationModels } from "./registerApplicationModels.js";

/**
 * Returns the shared application model registry.
 *
 * Connections and models are initialized lazily on first use. This keeps the
 * legacy SQLite startup path intact while individual modules move to their
 * assigned PostgreSQL database. This function never runs schema sync/DDL.
 */
export function getApplicationModels() {
  const neon = getDatabaseConnection("neon");
  const prisma = getDatabaseConnection("prisma");
  const supabase = getDatabaseConnection("supabase");

  return registerApplicationModels({ neon, prisma, supabase });
}

export default getApplicationModels;
