import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { setupMocks, createTestClient } from './testHelper';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { registerRunTools } from '../../../src/server/api/runs.js';
import { GetRunsInput } from '../../../src/shared/schemas/runs.js';

function getRunsTool(client: ReturnType<typeof createTestClient>) {
  const tool = vi.fn();
  registerRunTools({ tool } as unknown as McpServer, client);
  const definition = tool.mock.calls.find(([name]) => name === 'getRuns');
  if (!definition) throw new Error('getRuns tool was not registered');
  return definition[3];
}

function parseRunToolResponse(response: { content: { text: string }[] }) {
  return JSON.parse(JSON.parse(response.content[0].text).text);
}

describe('Runs API', () => {
  let mockAxiosInstance: ReturnType<typeof setupMocks>;
  let client: ReturnType<typeof createTestClient>;
  
  beforeEach(() => {
    vi.clearAllMocks();
    mockAxiosInstance = setupMocks();
    client = createTestClient();
  });
  
  afterEach(() => {
    vi.resetAllMocks();
  });

  it('retrieves a specific run', async () => {
    // Mock response
    const mockRun = {
      id: 1,
      name: 'Test Run 1',
      description: 'Description for test run 1',
      suite_id: 1,
      milestone_id: 1,
      assignedto_id: 1,
      include_all: true,
      is_completed: false,
      completed_on: null,
      passed_count: 5,
      blocked_count: 0,
      untested_count: 5,
      retest_count: 0,
      failed_count: 0,
      created_on: 1609459200,
      created_by: 1,
      url: 'http://example.com/run/1'
    };
    mockAxiosInstance.get.mockResolvedValue({ data: mockRun });
    
    // Test method
    const result = await client.runs.getRun(1);
    
    // Verify axios get was called correctly
    expect(mockAxiosInstance.get).toHaveBeenCalledWith('/api/v2/get_run/1');
    
    // Verify result
    expect(result).toEqual(mockRun);
  });
  
  it('handles errors when retrieving a specific run', async () => {
    // Mock error response (404 - run not found)
    const mockError = {
      response: {
        status: 404,
        data: { error: 'Run not found' }
      }
    };
    mockAxiosInstance.get.mockRejectedValue(mockError);
    
    // Test error handling
    await expect(client.runs.getRun(999)).rejects.toThrow();
    
    // Verify axios get was called correctly
    expect(mockAxiosInstance.get).toHaveBeenCalledWith('/api/v2/get_run/999');
  });
  
  it('retrieves all runs for a project', async () => {
    // Mock response
    const mockRuns = [
      { id: 1, name: 'Test Run 1', description: 'Description for test run 1', suite_id: 1, milestone_id: 1, is_completed: false, url: 'http://example.com/run/1' },
      { id: 2, name: 'Test Run 2', description: 'Description for test run 2', suite_id: 1, milestone_id: 1, is_completed: true, url: 'http://example.com/run/2' }
    ];
    mockAxiosInstance.get.mockResolvedValue({ data: mockRuns });
    
    // Test method
    const result = await client.runs.getRuns(1);
    
    // Verify axios get was called correctly
    expect(mockAxiosInstance.get).toHaveBeenCalledWith('/api/v2/get_runs/1', expect.anything());
    
    // Verify result
    expect(result).toEqual(mockRuns);
  });
  
  it('retrieves runs with filter parameters', async () => {
    // Mock response
    const mockRuns = [
      { id: 1, name: 'Test Run 1', suite_id: 1, milestone_id: 5, is_completed: false, url: 'http://example.com/run/1' }
    ];
    mockAxiosInstance.get.mockResolvedValue({ data: mockRuns });
    
    // Test method with filters
    const filters = { milestone_id: 5, is_completed: 0 };
    const result = await client.runs.getRuns(1, filters);
    
    // Verify axios get was called correctly with query parameters
    expect(mockAxiosInstance.get).toHaveBeenCalledWith('/api/v2/get_runs/1', {
      params: filters
    });
    
    // Verify result
    expect(result).toEqual(mockRuns);
  });
  
  it('serializes every MCP run filter with API names and preserves false and zero', async () => {
    const records = [{ id: 700, project_id: 61, suite_id: 427, milestone_id: 1235, is_completed: false, plan_id: null }];
    mockAxiosInstance.get.mockResolvedValue({ data: records });
    const handler = getRunsTool(client);
    const response = await handler(GetRunsInput.parse({
      projectId: 61, createdAfter: 0, createdBefore: 2000000000, createdBy: [3, 7],
      milestoneId: 1235, suiteId: 427, isCompleted: false, includePlanRuns: false, limit: 1, offset: 0,
    }));
    const params = vi.mocked(mockAxiosInstance.get).mock.calls[0][1]?.params;
    expect(params).toEqual({ created_after: 0, created_before: 2000000000, created_by: '3,7', milestone_id: 1235, suite_id: 427, is_completed: 0, include_plan_runs: 0, limit: 1, offset: 0 });
    const actualAxios = await vi.importActual<typeof import('axios')>('axios');
    const wireUrl = new URL(actualAxios.default.getUri({ url: '/api/v2/get_runs/61', params }), 'https://testrail.invalid');
    expect(wireUrl.searchParams.get('milestone_id')).toBe('1235');
    expect(wireUrl.searchParams.get('suite_id')).toBe('427');
    expect(wireUrl.searchParams.get('created_after')).toBe('0');
    expect(wireUrl.searchParams.get('created_by')).toBe('3,7');
    expect(wireUrl.searchParams.get('is_completed')).toBe('0');
    expect(wireUrl.searchParams.get('include_plan_runs')).toBe('0');
    expect(wireUrl.searchParams.get('offset')).toBe('0');
    for (const camelCase of ['createdAfter', 'createdBefore', 'createdBy', 'milestoneId', 'suiteId', 'isCompleted', 'includePlanRuns']) {
      expect(wireUrl.searchParams.has(camelCase)).toBe(false);
    }
    expect(response.isError).not.toBe(true);
    expect(parseRunToolResponse(response).runs).toEqual(records);
    expect(mockAxiosInstance.get).toHaveBeenCalledTimes(1);
  });

  it('preserves completed plan-run pagination without following or truncating the page', async () => {
    const page = {
      offset: 0, limit: 1, size: 1,
      _links: { next: '/api/v2/get_runs/61&is_completed=1&include_plan_runs=1&limit=1&offset=1', prev: null },
      runs: [{ id: 701, project_id: 61, suite_id: 427, milestone_id: 1235, is_completed: true, plan_id: 900 }],
    };
    mockAxiosInstance.get.mockResolvedValue({ data: page });
    const response = await getRunsTool(client)(GetRunsInput.parse({ projectId: 61, suiteId: 427, milestoneId: 1235, isCompleted: true, includePlanRuns: true, limit: 1, offset: 0 }));
    expect(response.isError).not.toBe(true);
    expect(vi.mocked(mockAxiosInstance.get).mock.calls[0][1]?.params).toMatchObject({ is_completed: 1, include_plan_runs: 1 });
    expect(parseRunToolResponse(response).runs).toEqual(page);
    expect(mockAxiosInstance.get).toHaveBeenCalledTimes(1);
  });

  it.each([
    { isCompleted: false, includePlanRuns: true, completion: 0, inclusion: 1, planId: 900 },
    { isCompleted: true, includePlanRuns: false, completion: 1, inclusion: 0, planId: null },
  ])('supports explicit completion and plan population combinations: %j', async (population) => {
    mockAxiosInstance.get.mockResolvedValue({ data: [{ id: 700, project_id: 61, suite_id: 427, milestone_id: 1235, is_completed: population.isCompleted, plan_id: population.planId }] });
    const response = await getRunsTool(client)(GetRunsInput.parse({ projectId: 61, isCompleted: population.isCompleted, includePlanRuns: population.includePlanRuns }));
    expect(response.isError).not.toBe(true);
    expect(vi.mocked(mockAxiosInstance.get).mock.calls[0][1]?.params).toMatchObject({ is_completed: population.completion, include_plan_runs: population.inclusion });
  });

  it('rejects oversized legacy arrays without truncating them into a success response', async () => {
    const record = { id: 700, project_id: 61, suite_id: 427, milestone_id: 1235, is_completed: false, plan_id: null };
    mockAxiosInstance.get.mockResolvedValue({ data: [record, { ...record, id: 701 }] });
    const response = await getRunsTool(client)(GetRunsInput.parse({ projectId: 61, isCompleted: false, limit: 1 }));
    expect(response.isError).toBe(true);
    expect(parseRunToolResponse(response)).not.toHaveProperty('runs');
  });

  it('leaves omitted population controls omitted rather than silently changing API defaults', async () => {
    mockAxiosInstance.get.mockResolvedValue({ data: [] });
    const response = await getRunsTool(client)(GetRunsInput.parse({ projectId: 61 }));
    const params = vi.mocked(mockAxiosInstance.get).mock.calls[0][1]?.params;
    expect(params.is_completed).toBeUndefined();
    expect(params.include_plan_runs).toBeUndefined();
    expect(response.isError).not.toBe(true);
    expect(parseRunToolResponse(response).runs).toEqual([]);
  });

  it.each([
    { project_id: 62 }, { suite_id: 428 }, { milestone_id: 1214 }, { is_completed: true }, { plan_id: 900 }, { plan_id: undefined },
  ])('rejects an out-of-scope run response instead of reporting filtered absence: %j', async (mismatch) => {
    const record = { id: 700, project_id: 61, suite_id: 427, milestone_id: 1235, is_completed: false, plan_id: null, ...mismatch };
    mockAxiosInstance.get.mockResolvedValue({ data: [record] });
    const response = await getRunsTool(client)(GetRunsInput.parse({ projectId: 61, suiteId: 427, milestoneId: 1235, isCompleted: false, includePlanRuns: false }));
    expect(response.isError).toBe(true);
    expect(parseRunToolResponse(response)).not.toHaveProperty('runs');
    expect(mockAxiosInstance.get).toHaveBeenCalledTimes(1);
  });

  it.each([
    { offset: 1 }, { size: 2 }, { _links: { prev: null } },
  ])('rejects incomplete or mismatched pagination: %j', async (mismatch) => {
    const page = { offset: 0, limit: 2, size: 1, _links: { next: null, prev: null }, runs: [{ id: 700, project_id: 61, suite_id: 427, milestone_id: 1235, is_completed: false, plan_id: null }], ...mismatch };
    mockAxiosInstance.get.mockResolvedValue({ data: page });
    const response = await getRunsTool(client)(GetRunsInput.parse({ projectId: 61, isCompleted: false, limit: 2, offset: 0 }));
    expect(response.isError).toBe(true);
  });

  it('rejects duplicate run IDs and invalid population/page inputs', async () => {
    const record = { id: 700, project_id: 61, suite_id: 427, milestone_id: 1235, is_completed: false, plan_id: null };
    mockAxiosInstance.get.mockResolvedValue({ data: [record, record] });
    const response = await getRunsTool(client)(GetRunsInput.parse({ projectId: 61, isCompleted: false }));
    expect(response.isError).toBe(true);
    for (const invalid of [{ isCompleted: '0' }, { includePlanRuns: null }, { limit: 0 }, { limit: 251 }, { offset: -1 }, { offset: 0.5 }]) {
      expect(GetRunsInput.safeParse({ projectId: 61, ...invalid }).success).toBe(false);
    }
  });

  it('creates a new run', async () => {
    // Mock response
    const mockRun = {
      id: 3,
      name: 'New Test Run',
      description: 'Description for new test run',
      suite_id: 1,
      milestone_id: 1,
      assignedto_id: 1,
      include_all: false,
      case_ids: [1, 2, 3],
      is_completed: false,
      created_on: 1619827200,
      created_by: 1,
      url: 'http://example.com/run/3'
    };
    mockAxiosInstance.post.mockResolvedValue({ data: mockRun });
    
    // Test data
    const runData = {
      name: 'New Test Run',
      description: 'Description for new test run',
      suite_id: 1,
      milestone_id: 1,
      assignedto_id: 1,
      include_all: false,
      case_ids: [1, 2, 3]
    };
    
    // Test method
    const result = await client.runs.addRun(1, runData);
    
    // Verify axios post was called correctly
    expect(mockAxiosInstance.post).toHaveBeenCalledWith('/api/v2/add_run/1', runData);
    
    // Verify result
    expect(result).toEqual(mockRun);
  });
  
  it('updates an existing run', async () => {
    // Mock response
    const mockRun = {
      id: 1,
      name: 'Updated Test Run',
      description: 'Updated description',
      milestone_id: 2,
      include_all: true,
      is_completed: false,
      url: 'http://example.com/run/1'
    };
    mockAxiosInstance.post.mockResolvedValue({ data: mockRun });
    
    // Test data
    const runData = {
      name: 'Updated Test Run',
      description: 'Updated description',
      milestone_id: 2,
      include_all: true
    };
    
    // Test method
    const result = await client.runs.updateRun(1, runData);
    
    // Verify axios post was called correctly
    expect(mockAxiosInstance.post).toHaveBeenCalledWith('/api/v2/update_run/1', runData);
    
    // Verify result
    expect(result).toEqual(mockRun);
  });

  it('closes an existing run', async () => {
    // Mock response
    const mockRun = {
      id: 1,
      name: 'Test Run 1',
      is_completed: true,
      completed_on: 1619827200,
      url: 'http://example.com/run/1'
    };
    mockAxiosInstance.post.mockResolvedValue({ data: mockRun });

    // Test method
    const result = await client.runs.closeRun(1);

    // Verify axios post was called correctly
    expect(mockAxiosInstance.post).toHaveBeenCalledWith('/api/v2/close_run/1', {});

    // Verify result
    expect(result).toEqual(mockRun);
  });
  
}); 
