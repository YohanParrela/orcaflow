import { vi } from "vitest";
// "server-only" lança erro fora do bundler do Next; nos testes é um no-op.
vi.mock("server-only", () => ({}));
