import { describe, it, expect, vi, beforeEach } from "vitest";
import { DatabaseService } from "./database.service";

vi.mock("pg", () => {
  const MockPool = vi.fn().mockImplementation(() => ({
    query: vi.fn(),
    end: vi.fn().mockResolvedValue(undefined),
    on: vi.fn(),
  }));
  return { Pool: MockPool };
});

const mockConfig = {
  getOrThrow: vi
    .fn()
    .mockReturnValue("postgresql://postgres:postgres@localhost:54322/postgres"),
};

describe("DatabaseService", () => {
  let service: DatabaseService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new DatabaseService(mockConfig as never);
  });

  it("query returns rows from pool", async () => {
    const rows = [{ id: "1", name: "Test" }];
    vi.spyOn(service.pool, "query").mockResolvedValue({
      rows,
      rowCount: 1,
      command: "",
      oid: 0,
      fields: [],
    });

    const result = await service.query("SELECT * FROM test", []);

    expect(result).toEqual(rows);
  });

  it("queryOne returns first row", async () => {
    const rows = [{ id: "1" }, { id: "2" }];
    vi.spyOn(service.pool, "query").mockResolvedValue({
      rows,
      rowCount: 2,
      command: "",
      oid: 0,
      fields: [],
    });

    const result = await service.queryOne("SELECT * FROM test LIMIT 1", []);

    expect(result).toEqual({ id: "1" });
  });

  it("queryOne returns null when no rows", async () => {
    vi.spyOn(service.pool, "query").mockResolvedValue({
      rows: [],
      rowCount: 0,
      command: "",
      oid: 0,
      fields: [],
    });

    const result = await service.queryOne("SELECT * FROM test WHERE id = $1", [
      "missing",
    ]);

    expect(result).toBeNull();
  });

  it("onModuleDestroy ends the pool", async () => {
    const endSpy = vi.spyOn(service.pool, "end").mockResolvedValue();

    await service.onModuleDestroy();

    expect(endSpy).toHaveBeenCalled();
  });
});
