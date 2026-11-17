import { describe, expect, it, vi, beforeEach } from "vitest";
import { PlansClient } from "../../../src/client/api/plans.js";
import {
	TestRailPlan,
	TestRailPlanEntry,
} from "../../../src/shared/schemas/plans.js";
import { TestRailRun } from "../../../src/shared/schemas/runs.js";
import {
	TestRailClientConfig,
	BaseTestRailClient,
} from "../../../src/client/api/baseClient.js";
import { AxiosInstance } from "axios";
import {
	updatePlanSchema,
	updatePlanEntrySchema,
	updateRunInPlanEntrySchema,
	rerunPlanSchema,
} from "../../../src/shared/schemas/plans.js";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { TestRailClient } from "../../../src/client/api/index.js";
import { registerPlanTools } from "../../../src/server/api/plans.js";

describe("PlansClient", () => {
	const mockAxios = {
		get: vi.fn(),
		post: vi.fn(),
	};

	const mockConfig: TestRailClientConfig = {
		baseURL: "http://example.com",
		auth: {
			username: "test",
			password: "test",
		},
	};

	const client = new PlansClient(mockConfig);

	beforeEach(() => {
		const axiosInstance = (client as BaseTestRailClient)[
			"client"
		] as AxiosInstance;
		vi.spyOn(axiosInstance, "get").mockImplementation(mockAxios.get);
		vi.spyOn(axiosInstance, "post").mockImplementation(mockAxios.post);
	});

	it("should get all test plans for a project", async () => {
		const mockPlans: TestRailPlan[] = [
			{
				id: 1,
				name: "Test Plan 1",
				description: "Description 1",
				project_id: 1,
				entries: [],
				created_on: 1234567890,
				created_by: 1,
				is_completed: false,
				completed_on: null,
				passed_count: 0,
				blocked_count: 0,
				untested_count: 0,
				retest_count: 0,
				failed_count: 0,
				url: "http://example.com",
			},
		];

		mockAxios.get.mockResolvedValueOnce({ data: mockPlans });

		const result = await client.getPlans(1);

		expect(mockAxios.get).toHaveBeenCalledWith("/api/v2/get_plans/1", {
			params: undefined,
		});
		expect(result).toEqual(mockPlans);
	});

	it("should handle errors when getting test plans", async () => {
		const errorMessage = "API Error";
		mockAxios.get.mockRejectedValueOnce(new Error(errorMessage));

		await expect(client.getPlans(1)).rejects.toThrow(errorMessage);
	});

	it("should get one test plan with its entries and child runs", async () => {
		const mockPlan = {
			id: 1,
			name: "Test Plan 1",
			project_id: 1,
			entries: [],
		} as TestRailPlan;
		mockAxios.get.mockResolvedValueOnce({ data: mockPlan });

		const result = await client.getPlan(1);

		expect(mockAxios.get).toHaveBeenCalledWith("/api/v2/get_plan/1");
		expect(result).toEqual(mockPlan);
	});

	it("should handle errors when getting one test plan", async () => {
		const errorMessage = "API Error";
		mockAxios.get.mockRejectedValueOnce(new Error(errorMessage));

		await expect(client.getPlan(1)).rejects.toThrow(errorMessage);
	});

	it("should create a new test plan with name only", async () => {
		mockAxios.post.mockResolvedValueOnce({ data: {} });

		await client.addPlan(2, {
			name: "Test Plan",
		});

		expect(mockAxios.post).toHaveBeenCalledWith("/api/v2/add_plan/2", {
			name: "Test Plan",
		});
	});

	it("should create a test plan with all optional fields", async () => {
		mockAxios.post.mockResolvedValueOnce({ data: {} });

		await client.addPlan(2, {
			name: "Plan with Entries",
			description: "Test plan with test runs",
			milestoneId: 1,
			entries: [
				{
					suite_id: 6,
					name: "Test Run 1",
					include_all: true,
				},
			],
		});

		expect(mockAxios.post).toHaveBeenCalledWith("/api/v2/add_plan/2", {
			name: "Plan with Entries",
			description: "Test plan with test runs",
			milestone_id: 1,
			entries: [
				{
					suite_id: 6,
					name: "Test Run 1",
					include_all: true,
				},
			],
		});
	});

	it("should add a plan entry with minimal parameters", async () => {
		mockAxios.post.mockResolvedValueOnce({ data: {} });

		await client.addPlanEntry(15, {
			suiteId: 6,
		});

		expect(mockAxios.post).toHaveBeenCalledWith("/api/v2/add_plan_entry/15", {
			suite_id: 6,
		});
	});

	it("should add a plan entry with all optional parameters", async () => {
		mockAxios.post.mockResolvedValueOnce({ data: {} });

		await client.addPlanEntry(15, {
			suiteId: 6,
			name: "Specific Cases Run",
			description: "Test specific cases",
			assignedtoId: 2,
			includeAll: false,
			caseIds: [1, 2, 3],
			configIds: [1, 2],
			refs: "REQ-123",
		});

		expect(mockAxios.post).toHaveBeenCalledWith("/api/v2/add_plan_entry/15", {
			suite_id: 6,
			name: "Specific Cases Run",
			description: "Test specific cases",
			assignedto_id: 2,
			include_all: false,
			case_ids: [1, 2, 3],
			config_ids: [1, 2],
			refs: "REQ-123",
		});
	});

	it("should add a run to plan entry with minimal parameters", async () => {
		mockAxios.post.mockResolvedValueOnce({ data: {} });

		await client.addRunToPlanEntry(15, "entry-id", {
			configIds: [1],
		});

		expect(mockAxios.post).toHaveBeenCalledWith(
			"/api/v2/add_run_to_plan_entry/15/entry-id",
			{
				config_ids: [1],
			},
		);
	});

	it("should add a run to plan entry with all optional parameters", async () => {
		mockAxios.post.mockResolvedValueOnce({ data: {} });

		await client.addRunToPlanEntry(15, "entry-id", {
			configIds: [1],
			description: "Test specific cases",
			assignedtoId: 2,
			includeAll: false,
			caseIds: [1, 2, 3],
			refs: "REQ-123",
		});

		expect(mockAxios.post).toHaveBeenCalledWith(
			"/api/v2/add_run_to_plan_entry/15/entry-id",
			{
				config_ids: [1],
				description: "Test specific cases",
				assignedto_id: 2,
				include_all: false,
				case_ids: [1, 2, 3],
				refs: "REQ-123",
			},
		);
	});

	it("updates only supplied plan metadata and preserves empty strings and zero timestamps", async () => {
		mockAxios.post.mockResolvedValueOnce({ data: { id: 15 } });
		expect(
			await client.updatePlan(15, {
				name: "Renamed",
				description: "",
				milestoneId: 7,
				startOn: 0,
				dueOn: 100,
				refs: "",
			}),
		).toEqual({ id: 15 });
		expect(mockAxios.post).toHaveBeenLastCalledWith("/api/v2/update_plan/15", {
			name: "Renamed",
			description: "",
			milestone_id: 7,
			start_on: 0,
			due_on: 100,
			refs: "",
		});
		mockAxios.post.mockResolvedValueOnce({ data: {} });
		await client.updatePlan(15, { milestoneId: 8 });
		expect(mockAxios.post).toHaveBeenLastCalledWith("/api/v2/update_plan/15", {
			milestone_id: 8,
		});
	});

	it("updates an entry by its entry ID with explicit false and ordered case IDs", async () => {
		mockAxios.post.mockResolvedValueOnce({ data: { id: "entry-id" } });
		expect(
			await client.updatePlanEntry(15, "entry-id", {
				name: "Mobile",
				includeAll: false,
				caseIds: [9, 3],
				description: "",
				assignedtoId: 2,
				startOn: 0,
				dueOn: 100,
				refs: "",
			}),
		).toEqual({ id: "entry-id" });
		expect(mockAxios.post).toHaveBeenLastCalledWith(
			"/api/v2/update_plan_entry/15/entry-id",
			{
				name: "Mobile",
				include_all: false,
				case_ids: [9, 3],
				description: "",
				assignedto_id: 2,
				start_on: 0,
				due_on: 100,
				refs: "",
			},
		);
		mockAxios.post.mockResolvedValueOnce({ data: {} });
		await client.updatePlanEntry(15, "entry/id", { name: "Desktop" });
		expect(mockAxios.post).toHaveBeenLastCalledWith(
			"/api/v2/update_plan_entry/15/entry%2Fid",
			{ name: "Desktop" },
		);
	});

	it("updates a configuration-based child run through its dedicated endpoint", async () => {
		mockAxios.post.mockResolvedValueOnce({ data: { id: 31 } });
		expect(
			await client.updateRunInPlanEntry(31, {
				includeAll: false,
				caseIds: [],
				description: "",
				assignedtoId: 2,
				startOn: 0,
				dueOn: 100,
				refs: "",
			}),
		).toEqual({ id: 31 });
		expect(mockAxios.post).toHaveBeenLastCalledWith(
			"/api/v2/update_run_in_plan_entry/31",
			{
				include_all: false,
				case_ids: [],
				description: "",
				assignedto_id: 2,
				start_on: 0,
				due_on: 100,
				refs: "",
			},
		);
		mockAxios.post.mockResolvedValueOnce({ data: {} });
		await client.updateRunInPlanEntry(31, { refs: "DIG-1" });
		expect(mockAxios.post).toHaveBeenLastCalledWith(
			"/api/v2/update_run_in_plan_entry/31",
			{ refs: "DIG-1" },
		);
	});

	it("reruns a plan without inventing a status filter or copy defaults", async () => {
		mockAxios.post.mockResolvedValueOnce({ data: { id: 99 } });
		expect(await client.rerunPlan(15)).toEqual({ id: 99 });
		expect(mockAxios.post).toHaveBeenLastCalledWith(
			"/api/v2/rerun_plan/15",
			{},
		);
		mockAxios.post.mockResolvedValueOnce({ data: { id: 100 } });
		await client.rerunPlan(15, {
			name: "Next sprint",
			milestoneId: 7,
			statusIds: [5, 1],
			copyAssignees: false,
			copyAiPriority: false,
		});
		expect(mockAxios.post).toHaveBeenLastCalledWith("/api/v2/rerun_plan/15", {
			name: "Next sprint",
			milestone_id: 7,
			status_ids: [5, 1],
			copy_assignees: false,
			copy_ai_priority: false,
		});
	});

	it("rejects unsupported operation fields and invalid identifiers in new tool schemas", () => {
		expect(updatePlanSchema.safeParse({ planId: 1, entries: [] }).success).toBe(
			false,
		);
		expect(
			updatePlanEntrySchema.safeParse({
				planId: 1,
				entryId: "entry",
				name: "Mobile",
				configIds: [1],
			}).success,
		).toBe(false);
		expect(
			updatePlanEntrySchema.safeParse({
				planId: 1,
				entryId: "entry",
				name: "Mobile",
				runs: [],
			}).success,
		).toBe(false);
		expect(
			updateRunInPlanEntrySchema.safeParse({ runId: 1, name: "Unsupported" })
				.success,
		).toBe(false);
		expect(
			rerunPlanSchema.safeParse({ planId: 1, projectId: 86 }).success,
		).toBe(false);
		expect(rerunPlanSchema.safeParse({ planId: 0 }).success).toBe(false);
		expect(
			rerunPlanSchema.safeParse({ planId: 1, statusIds: [] }).success,
		).toBe(false);
		expect(
			updatePlanEntrySchema.safeParse({
				planId: 1,
				entryId: "",
				name: "Mobile",
			}).success,
		).toBe(false);
		expect(
			updateRunInPlanEntrySchema.safeParse({ runId: 1, caseIds: [-1] }).success,
		).toBe(false);
	});

	it("rejects ambiguous case selection before sending an update", async () => {
		mockAxios.post.mockClear();
		await expect(
			client.updatePlanEntry(15, "entry", {
				name: "Mobile",
				includeAll: false,
			}),
		).rejects.toThrow("requires explicit caseIds");
		await expect(
			client.updatePlanEntry(15, "entry", { name: "Mobile", caseIds: [9] }),
		).rejects.toThrow("requires explicit includeAll=false");
		await expect(
			client.updateRunInPlanEntry(31, { includeAll: true, caseIds: [9] }),
		).rejects.toThrow("requires explicit includeAll=false");
		expect(mockAxios.post).not.toHaveBeenCalled();
	});

	it("registers and executes all four new MCP tools through their schemas", async () => {
		type Handler = (
			args: Record<string, unknown>,
		) => Promise<{ content: { text: string }[]; isError?: boolean }>;
		const handlers = new Map<string, Handler>();
		const schemas = new Map<
			string,
			Record<string, { parse: (value: unknown) => unknown }>
		>();
		const server = {
			tool: (
				name: string,
				_description: string,
				schema: Record<string, { parse: (value: unknown) => unknown }>,
				handler: Handler,
			) => {
				handlers.set(name, handler);
				schemas.set(name, schema);
			},
		};
		registerPlanTools(
			server as unknown as McpServer,
			{ plans: client } as unknown as TestRailClient,
		);
		for (const [name, args, endpoint, payload] of [
			[
				"updatePlan",
				{ planId: 15, name: "Next" },
				"/api/v2/update_plan/15",
				{ name: "Next" },
			],
			[
				"updatePlanEntry",
				{
					planId: 15,
					entryId: "entry",
					name: "Mobile",
					includeAll: false,
					caseIds: [9],
				},
				"/api/v2/update_plan_entry/15/entry",
				{ name: "Mobile", include_all: false, case_ids: [9] },
			],
			[
				"updateRunInPlanEntry",
				{ runId: 31, includeAll: false, caseIds: [9] },
				"/api/v2/update_run_in_plan_entry/31",
				{ include_all: false, case_ids: [9] },
			],
			[
				"rerunPlan",
				{ planId: 15, copyAssignees: false },
				"/api/v2/rerun_plan/15",
				{ copy_assignees: false },
			],
		] as const) {
			mockAxios.post.mockResolvedValueOnce({ data: { id: 99 } });
			const response = await handlers.get(name)!({ ...args });
			expect(response.isError).not.toBe(true);
			expect(mockAxios.post).toHaveBeenLastCalledWith(endpoint, payload);
			expect(schemas.get(name)).toBeDefined();
		}
		expect(
			schemas.get("rerunPlan")!.statusIds.parse(undefined),
		).toBeUndefined();
		const invalid = await handlers.get("updatePlanEntry")!({
			planId: 15,
			entryId: "entry",
			name: "Mobile",
			runs: [],
		});
		expect(invalid.isError).toBe(true);
		mockAxios.post.mockRejectedValueOnce(new Error("Forbidden"));
		const forbidden = await handlers.get("rerunPlan")!({ planId: 15 });
		expect(forbidden.isError).toBe(true);
	});

	it("propagates errors without retrying plan mutations", async () => {
		for (const invoke of [
			() => client.updatePlan(15, { name: "Next" }),
			() => client.updatePlanEntry(15, "entry", { name: "Mobile" }),
			() =>
				client.updateRunInPlanEntry(31, { includeAll: false, caseIds: [9] }),
			() => client.rerunPlan(15),
		]) {
			mockAxios.post.mockClear();
			mockAxios.post.mockRejectedValueOnce(new Error("Forbidden"));
			await expect(invoke()).rejects.toThrow("Forbidden");
			expect(mockAxios.post).toHaveBeenCalledTimes(1);
		}
	});

	it("should close an existing test plan", async () => {
		const mockPlan = {
			id: 1,
			name: "Test Plan 1",
			is_completed: true,
		} as TestRailPlan;
		mockAxios.post.mockResolvedValueOnce({ data: mockPlan });

		const result = await client.closePlan(1);

		expect(mockAxios.post).toHaveBeenCalledWith("/api/v2/close_plan/1", {});
		expect(result).toEqual(mockPlan);
	});
});
