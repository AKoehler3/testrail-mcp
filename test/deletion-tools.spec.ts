import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { registerMilestoneTools } from "../src/server/api/milestones.js";
import { registerPlanTools } from "../src/server/api/plans.js";
import { registerRunTools } from "../src/server/api/runs.js";
import { createTestClient, setupMocks } from "./client/api/testHelper.js";

const targets = [
	{ name: "deletePlan", field: "planId", endpoint: "delete_plan" },
	{ name: "deleteRun", field: "runId", endpoint: "delete_run" },
	{
		name: "deleteMilestone",
		field: "milestoneId",
		endpoint: "delete_milestone",
	},
];

function responseBody(result: unknown) {
	const response = z
		.object({
			content: z.array(z.object({ type: z.literal("text"), text: z.string() })),
		})
		.parse(result);
	return JSON.parse(JSON.parse(response.content[0].text).text);
}

describe("deletion tools over MCP", () => {
	let http: ReturnType<typeof setupMocks>;
	let server: McpServer;
	let client: Client;

	beforeEach(async () => {
		vi.clearAllMocks();
		http = setupMocks();
		const api = createTestClient();
		server = new McpServer({ name: "deletion-test", version: "1.0.0" });
		registerPlanTools(server, api);
		registerRunTools(server, api);
		registerMilestoneTools(server, api);
		client = new Client({ name: "deletion-test-client", version: "1.0.0" });
		const [clientTransport, serverTransport] =
			InMemoryTransport.createLinkedPair();
		await server.connect(serverTransport);
		await client.connect(clientTransport);
	});

	afterEach(async () => {
		await client.close();
		await server.close();
		vi.restoreAllMocks();
	});

	it("exposes the three deletion tools and run preview input", async () => {
		const { tools } = await client.listTools();
		for (const { name, field } of targets) {
			const tool = tools.find((entry) => entry.name === name);
			expect(tool?.inputSchema.required).toContain(field);
			expect(tool?.inputSchema.properties?.[field]).toMatchObject({
				type: "integer",
			});
		}
		expect(
			tools.find((tool) => tool.name === "deleteRun")?.inputSchema.properties
				?.soft,
		).toMatchObject({ type: "boolean" });
		expect(http.post).not.toHaveBeenCalled();
	});

	it.each(targets)(
		"$name sends one POST with an empty body and accepts an empty success response",
		async ({ name, field, endpoint }) => {
			vi.mocked(http.post).mockResolvedValueOnce({ data: "" });
			const result = await client.callTool({
				name,
				arguments: { [field]: 123 },
			});
			expect(http.post).toHaveBeenCalledExactlyOnceWith(
				`/api/v2/${endpoint}/123`,
				{},
			);
			expect(result.isError).not.toBe(true);
			expect(responseBody(result).message).toContain(
				"123 deleted successfully",
			);
			expect(http.get).not.toHaveBeenCalled();
		},
	);

	it("returns the run soft preview without reporting deletion", async () => {
		const preview = { affected_tests: 7 };
		vi.mocked(http.post).mockResolvedValueOnce({ data: preview });
		const result = await client.callTool({
			name: "deleteRun",
			arguments: { runId: 123, soft: true },
		});
		expect(http.post).toHaveBeenCalledExactlyOnceWith(
			"/api/v2/delete_run/123?soft=1",
			{},
		);
		expect(result.isError).not.toBe(true);
		expect(responseBody(result)).toEqual({
			message: "Test run 123 deletion preview; nothing deleted",
			preview,
		});
	});

	it("treats soft=false as an actual standalone-run deletion", async () => {
		vi.mocked(http.post).mockResolvedValueOnce({ data: {} });
		const result = await client.callTool({
			name: "deleteRun",
			arguments: { runId: 123, soft: false },
		});
		expect(http.post).toHaveBeenCalledExactlyOnceWith(
			"/api/v2/delete_run/123",
			{},
		);
		expect(responseBody(result).message).toBe(
			"Test run 123 deleted successfully",
		);
	});

	it.each(targets)(
		"$name rejects missing, nonpositive, fractional, unsafe and string IDs before HTTP",
		async ({ name, field }) => {
			for (const value of [
				undefined,
				null,
				0,
				-1,
				1.5,
				Number.MAX_SAFE_INTEGER + 1,
				"123",
			]) {
				const result = await client.callTool({
					name,
					arguments: value === undefined ? {} : { [field]: value },
				});
				expect(result.isError).toBe(true);
			}
			expect(http.post).not.toHaveBeenCalled();
		},
	);

	it("rejects a nonboolean run preview flag before HTTP", async () => {
		const result = await client.callTool({
			name: "deleteRun",
			arguments: { runId: 123, soft: "true" },
		});
		expect(result.isError).toBe(true);
		expect(http.post).not.toHaveBeenCalled();
	});

	it.each(targets)(
		"$name propagates API failures without retry or a success response",
		async ({ name, field, endpoint }) => {
			vi.spyOn(console, "error").mockImplementation(() => {});
			for (const status of [400, 403, 429]) {
				vi.mocked(http.post).mockClear();
				const error = Object.assign(new Error(`HTTP ${status}`), {
					response: { status, data: { error: "Deletion rejected" } },
				});
				vi.mocked(http.post).mockRejectedValueOnce(error);
				const result = await client.callTool({
					name,
					arguments: { [field]: 123 },
				});
				expect(result.isError).toBe(true);
				expect(responseBody(result).error).toContain(`HTTP ${status}`);
				expect(responseBody(result)).not.toHaveProperty("message");
				expect(http.post).toHaveBeenCalledExactlyOnceWith(
					`/api/v2/${endpoint}/123`,
					{},
				);
			}
		},
	);
});
