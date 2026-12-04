import { isAbsolute, join } from "node:path";
import { pathToFileURL } from "node:url";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import type { TestRailClient } from "../../client/api/index.js";
import { createErrorResponse, createSuccessResponse } from "./utils.js";

const id = z.number().int().positive().safe();
const binding = {
	requestId: z
		.string()
		.uuid()
		.describe(
			"Fresh generation invocation UUID; reuse only for matching evidence in this invocation",
		),
	teamKey: z.string().regex(/^[a-z][a-z0-9-]{0,40}$/),
};
const payloadInput = z.object({
	...binding,
	projectId: id,
	suiteId: id,
	sandbox: z.boolean(),
	payloads: z
		.array(z.record(z.unknown()))
		.max(50)
		.describe(
			"Exact TestRail API payloads; empty only for a sandbox schema-only check",
		),
});
const goldenInput = z.object({
	...binding,
	references: z
		.array(z.object({ caseId: id, includeTestData: z.boolean() }))
		.max(20),
	fingerprint: z
		.boolean()
		.describe(
			"False to inspect needed Golden setup; true to fingerprint fixed QA inputs without reading or hashing Golden cases",
		),
});
type Reader = {
	getCaseFields: TestRailClient["cases"]["getCaseFields"];
	getCaseTypes: TestRailClient["cases"]["getCaseTypes"];
	getCase: TestRailClient["cases"]["getOriginalCase"];
};
type Checks = {
	checkPayloads(
		input: z.infer<typeof payloadInput>,
	): Promise<Record<string, unknown>>;
	checkGolden(
		input: z.infer<typeof goldenInput>,
	): Promise<Record<string, unknown>>;
};

export async function runGenerationPayloadCheck(
	cases: TestRailClient["cases"],
	input: z.infer<typeof payloadInput>,
	root = process.env.BBW_QA_GENERATION_ROOT,
): Promise<Record<string, unknown>> {
	if (!root || !isAbsolute(root)) {
		throw new Error(
			"BBW_QA_GENERATION_ROOT must be an absolute workspace path",
		);
	}
	const module = (await import(
		pathToFileURL(
			join(
				root,
				"test-case-generation",
				"scripts",
				"testrail-generation-checks.mjs",
			),
		).href
	)) as { createTestRailGenerationChecks(reader: Reader): Checks };
	const adapter = module.createTestRailGenerationChecks({
		getCaseFields: () => cases.getCaseFields(),
		getCaseTypes: () => cases.getCaseTypes(),
		getCase: (caseId) => cases.getOriginalCase(caseId),
	});
	if (!input.sandbox && input.payloads.length === 0) {
		throw new Error("Provide at least one exact case payload");
	}
	return adapter.checkPayloads(input);
}

export function registerGenerationChecks(
	server: McpServer,
	cases: TestRailClient["cases"],
	root = process.env.BBW_QA_GENERATION_ROOT,
): void {
	if (!root) return;
	let checks: Promise<Checks> | undefined;
	async function runCheck<T>(
		input: T,
		run: (checks: Checks, input: T) => Promise<Record<string, unknown>>,
	) {
		try {
			if (!root || !isAbsolute(root))
				throw new Error(
					"BBW_QA_GENERATION_ROOT must be an absolute workspace path",
				);
			checks ??= import(
				pathToFileURL(
					join(
						root,
						"test-case-generation",
						"scripts",
						"testrail-generation-checks.mjs",
					),
				).href
			).then(
				(module: { createTestRailGenerationChecks(reader: Reader): Checks }) =>
					module.createTestRailGenerationChecks({
						getCaseFields: () => cases.getCaseFields(),
						getCaseTypes: () => cases.getCaseTypes(),
						getCase: (caseId) => cases.getOriginalCase(caseId),
					}),
			);
			const result = await run(await checks, input);
			return {
				content: [
					{
						type: "text" as const,
						text: JSON.stringify(
							createSuccessResponse(
								"Generation evidence checked (read only)",
								result,
							),
						),
					},
				],
			};
		} catch (error) {
			return {
				isError: true,
				content: [
					{
						type: "text" as const,
						text: JSON.stringify(
							createErrorResponse("Generation evidence check failed", error),
						),
					},
				],
			};
		}
	}
	server.tool(
		"checkGenerationPayloads",
		"Read scoped TestRail metadata and run the existing QA payload or sandbox schema validators inside this connector. Does not write.",
		payloadInput.shape,
		(input) =>
			runCheck(input, (adapter, args) => {
				if (!args.sandbox && args.payloads.length === 0)
					throw new Error("Provide at least one exact case payload");
				return adapter.checkPayloads(args);
			}),
	);
	server.tool(
		"checkGenerationGolden",
		"Inspect exact allowlisted Golden setup, or compute fixed QA input fingerprints with no Golden reads or content hashes. Does not write.",
		goldenInput.shape,
		(input) => runCheck(input, (adapter, args) => adapter.checkGolden(args)),
	);
}
