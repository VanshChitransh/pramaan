// Root tests = core/, data/, mcp/ only. web/ has its own vitest config (jsdom) and runs via `npm --prefix web test`.
import { configDefaults, defineConfig } from "vitest/config";
export default defineConfig({ test: { exclude: [...configDefaults.exclude, "web/**", "mcp/dist/**"] } });
