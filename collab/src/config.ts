import { z } from "zod";

const schema = z.object({
  DATABASE_URL: z.string().min(1),
  PORT: z.coerce.number().int().min(1),
});

export type Config = z.infer<typeof schema>;

export function loadConfig(): Config {
  return schema.parse(process.env);
}
