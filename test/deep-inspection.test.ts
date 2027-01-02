import { afterEach, beforeEach, expect, test, vi } from "vitest";
import consoleInspect from "../src/inspect/consoleInspect";
import builtInConsole from "../src/utils/builtInConsole";
import type ConsoleSpan from "../src/core/ConsoleSpan";

vi.mock("../src/utils/builtInConsole", () => ({
    default: { log: vi.fn(), groupCollapsed: vi.fn(), groupEnd: vi.fn() },
}));

beforeEach(() => {
    vi.stubGlobal("matchMedia", () => ({ matches: false }));
});
afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
});

test.each(["single-line", "multi-line"] as const)(
    "inspects deeply nested objects and iterables in %s mode",
    (wrap) => {
        let value: unknown = 42;
        for (let i = 0; i < 3000; i++) {
            value = i % 2 ? { next: value } : [value];
        }
        const spans = consoleInspect([value, false], {
            depth: 3000,
            indent: 0,
            wrap,
            print: false,
        });
        const text = textOf(spans);
        expect(text.match(/next/g)).toHaveLength(1500);
        expect(text).toContain("42");
        expect(text.endsWith("false")).toBe(true);
    },
);

test("inspects a wide nested list without spreading its spans as arguments", () => {
    const items = Array.from({ length: 45000 }, (_, index) => index);
    const spans = consoleInspect([{ items }]);
    const calls = vi.mocked(builtInConsole.log).mock.calls;
    expect(calls.length).toBeGreaterThan(1);
    const printed = calls.map(([format]) => format.replace(/%c/g, "")).join("");
    expect(printed.match(/\[\d+\]: /g)).toHaveLength(items.length);
    expect(printed.endsWith("[44999]: 44999")).toBe(true);
    expect(spans[spans.length - 1]).toMatchObject({
        type: "text",
        text: "44999",
    });
});

test("marks ancestor cycles but expands shared siblings separately", () => {
    const shared = { value: 42 };
    const value: Record<string, unknown> = { first: shared, second: shared };
    value.self = value;
    const spans = consoleInspect([value], {
        depth: 4,
        wrap: "multi-line",
        print: false,
    });
    const text = textOf(spans);
    expect(text).toBe(
        "first: \n    value: 42\nsecond: \n    value: 42\nself: [Circular]",
    );
});

test("keeps map keys and nested values together when expanding a group", () => {
    const item = { name: 5 };
    const value = new Map<unknown, unknown>([
        ["a", item],
        [item, new Set([2])],
    ]);
    const spans = consoleInspect([value], {
        depth: 3,
        wrap: "single-line",
        print: false,
    });
    const group = spans[0];
    if (!group || typeof group === "string" || group.type !== "group") {
        throw new Error("Expected a grouped map");
    }
    const body = textOf(group.body);
    expect(body).toBe(
        "Map[0]: 'a' => { name: 5 }\nMap[1]: { key: { name: 5 }, value: {2} Set(1) }",
    );
});

test("opens a single group when its header needs several console calls", () => {
    consoleInspect([Array(10000).fill(1)], { wrap: "single-line" });
    expect(builtInConsole.groupCollapsed).toHaveBeenCalledTimes(1);
    expect(builtInConsole.groupEnd).toHaveBeenCalledTimes(1);
    const calls = vi.mocked(builtInConsole.log).mock.calls;
    expect(
        calls.some(([format]) => format.replace(/%c/g, "").includes("(10000)")),
    ).toBe(true);
    expect(calls[calls.length - 1]![0]).toContain("[9999]");
});

function textOf(spans: ConsoleSpan[]): string {
    return spans
        .map((span) =>
            typeof span !== "string" && span.type === "text" ? span.text : "",
        )
        .join("");
}
