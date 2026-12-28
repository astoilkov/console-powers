import { format } from "node:util";
import { expect, test } from "vitest";
import consoleCalls from "../src/core/consoleCalls";
import { consoleText } from "../src/core/consoleText";

test.each(["a %s b", "%C3%A9", "https://example.com/%d", "100%"])(
    "preserves literal text in a styled span: %s",
    (text) => {
        const [call] = consoleCalls(consoleText(text, { color: "red" }));
        expect(format(call.text, ...call.rest)).toBe(text);
    },
);

test("plain text does not consume later styles", () => {
    const [call] = consoleCalls(
        "%d ",
        consoleText("value", { color: "red" }),
        " %s",
    );
    expect(format(call.text, ...call.rest)).toBe("%d value %s");
});

test("plain text without formatting arguments is printed as is", () => {
    const [call] = consoleCalls("100% %s %%");
    expect(format(call.text, ...call.rest)).toBe("100% %s %%");
});
