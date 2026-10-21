import "server-only";
import { z } from "zod";

const databaseName = z.string().regex(/^[a-zA-Z0-9_-]+$/);
const schema = z.object({
  BANDHANHQ_ENV: z.enum(["development", "test", "production"]),
  MONGODB_URI: z.string().min(1).refine((value) => /^mongodb(?:\+srv)?:\/\//.test(value)),
  MONGODB_DEV_DATABASE: databaseName,
  MONGODB_TEST_DATABASE: databaseName,
});

export type DatabaseConfig = {
  environment: "development" | "test";
  uri: string;
  database: string;
};

export function parseDatabaseConfig(env: Record<string, string | undefined>): DatabaseConfig {
  const result = schema.safeParse(env);
  if (!result.success) {
    // Zod diagnostics may include submitted values. Expose names only.
    const names = [...new Set(result.error.issues.map((issue) => issue.path[0]))];
    throw new Error(`Invalid database configuration. Check: ${names.join(", ")}.`);
  }
  const values = result.data;
  // Explicit portfolio-demo exception approved by the owner. Never infer this
  // from a build or silently repoint automated tests at the shared database.
  const vercelDevelopmentDemo = values.BANDHANHQ_ENV === "development"
    && env.VERCEL === "1" && env.BANDHANHQ_VERCEL_DEV_DATABASE === "true";
  if (values.BANDHANHQ_ENV === "production" || (env.NODE_ENV === "production" && !vercelDevelopmentDemo)) {
    throw new Error("This development database foundation is not configured for production.");
  }
  if (values.MONGODB_DEV_DATABASE === values.MONGODB_TEST_DATABASE) {
    throw new Error("Development and automated-test databases must be different.");
  }
  if (env.NODE_ENV === "test" && values.BANDHANHQ_ENV !== "test") {
    throw new Error("Automated tests must explicitly select BANDHANHQ_ENV=test.");
  }
  return {
    environment: values.BANDHANHQ_ENV,
    uri: values.MONGODB_URI,
    database: values.BANDHANHQ_ENV === "test" ? values.MONGODB_TEST_DATABASE : values.MONGODB_DEV_DATABASE,
  };
}

export function getDatabaseConfig(): DatabaseConfig {
  return parseDatabaseConfig(process.env);
}
