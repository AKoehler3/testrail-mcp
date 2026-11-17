import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { describe, expect, it, vi } from "vitest";
import type { TestRailClient } from "../src/client/api/index.js";
import { registerCaseTools } from "../src/server/api/cases.js";
import type { TestRailCaseField } from "../src/shared/schemas/cases.js";

type GetCaseFieldsHandler = (
  args: { systemNames?: string[]; projectId?: number },
  extra: unknown,
) => Promise<{ content: { type: string; text: string }[] }>;

function makeField(
  id: number,
  systemName: string,
  configs: TestRailCaseField["configs"],
): TestRailCaseField {
  return {
    id,
    type_id: 1,
    name: systemName,
    system_name: systemName,
    label: systemName,
    description: "",
    configs,
    display_order: id,
    include_all: false,
    template_ids: [2],
    is_active: true,
    status_id: 1,
  };
}

function makeConfig(isGlobal: boolean, projectIds: number[]) {
  return {
    id: isGlobal ? "global" : projectIds.join("-"),
    context: { is_global: isGlobal, project_ids: projectIds },
    options: {
      default_value: "",
      format: "",
      is_required: false,
      rows: "",
      items: "",
    },
  };
}

async function invokeTool(
  fields: TestRailCaseField[],
  toolName: string,
  args: { systemNames?: string[]; projectId?: number } = {},
) {
  const registeredHandlers = new Map<string, unknown>();
  const server = {
    tool: (name: string, ...toolArgs: unknown[]) => {
      registeredHandlers.set(name, toolArgs[toolArgs.length - 1]);
    },
  };
  const getCaseFields = vi.fn().mockResolvedValue(fields);
  const client = { cases: { getCaseFields } };
  registerCaseTools(
    server as unknown as McpServer,
    client as unknown as TestRailClient,
  );
  const handler = registeredHandlers.get(toolName) as GetCaseFieldsHandler;
  const response = await handler(args, {});
  return {
    getCaseFields,
    caseFields: JSON.parse(
      JSON.parse(response.content[0].text).text,
    ).caseFields as TestRailCaseField[],
  };
}

describe("case field metadata tools", () => {
  it("preserves the full catalog in the existing getCaseFields tool", async () => {
    const fields = [makeField(1, "custom_case_country", [])];
    const result = await invokeTool(fields, "getCaseFields");

    expect(result.getCaseFields).toHaveBeenCalledOnce();
    expect(result.caseFields).toEqual(fields);
  });

  it("returns exact fields with only global and selected project configs", async () => {
    const globalConfig = makeConfig(true, []);
    const projectConfig = makeConfig(false, [86, 61]);
    const unrelatedConfig = makeConfig(false, [61]);
    const fields = [
      makeField(1, "custom_case_country", [globalConfig, unrelatedConfig]),
      makeField(2, "custom_case_device", [projectConfig, unrelatedConfig]),
      makeField(3, "custom_component", [unrelatedConfig]),
      makeField(4, "unrequested_field", [globalConfig]),
    ];

    const result = await invokeTool(fields, "getCaseFieldsForProject", {
      systemNames: [
        "custom_case_country",
        "custom_case_device",
        "custom_component",
      ],
      projectId: 86,
    });

    expect(result.caseFields.map((field) => field.system_name)).toEqual([
      "custom_case_country",
      "custom_case_device",
      "custom_component",
    ]);
    expect(result.caseFields[0].configs).toEqual([globalConfig]);
    expect(result.caseFields[1].configs).toEqual([projectConfig]);
    expect(result.caseFields[2].configs).toEqual([]);
  });
});