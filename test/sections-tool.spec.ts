import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { describe, expect, it, vi } from "vitest";
import type { TestRailClient } from "../src/client/api/index.js";
import { registerSectionTools } from "../src/server/api/sections.js";
import { UpdateSectionInput } from "../src/shared/schemas/sections.js";

type UpdateSectionHandler = (
  args: { sectionId: number; name?: string; description?: string },
) => Promise<unknown>;

describe("updateSection tool", () => {
  it("forwards an explicitly empty description but omits an absent one", async () => {
    const handlers = new Map<string, unknown>();
    const server = {
      tool: (name: string, ...args: unknown[]) => {
        handlers.set(name, args[args.length - 1]);
      },
    };
    const updateSection = vi.fn().mockResolvedValue({ id: 96035 });
    const client = { sections: { updateSection } };
    registerSectionTools(
      server as unknown as McpServer,
      client as unknown as TestRailClient,
    );
    const handler = handlers.get("updateSection") as UpdateSectionHandler;

    await handler(UpdateSectionInput.parse({ sectionId: 96035, description: "" }));
    expect(updateSection).toHaveBeenLastCalledWith(96035, { description: "" });

    await handler(UpdateSectionInput.parse({ sectionId: 96035, name: "Section" }));
    expect(updateSection).toHaveBeenLastCalledWith(96035, { name: "Section" });
  });
});
