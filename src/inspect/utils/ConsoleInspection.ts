import { ConsoleText, consoleText } from "../../core/consoleText";
import { ConsoleObject } from "../../core/consoleObject";
import type { ConsoleInspectContext } from "../consoleInspect";

export default interface ConsoleInspection {
    type: "inline" | "block";
    spans: (ConsoleText | ConsoleObject)[];
}

// A child stays nested until the final pass, so each parent need not copy
// and re-indent the entire subtree.
export interface Inspection {
    type: "inline" | "block";
    spans: (ConsoleText | ConsoleObject | Inspection)[];
}

export type Inspector = Generator<
    { value: unknown; context: ConsoleInspectContext },
    Inspection,
    Inspection
>;

export function render(root: Inspection, indent: number): ConsoleInspection {
    const spans: ConsoleInspection["spans"] = [];
    const stack = [{ node: root, index: 0, level: 0 }];

    function newLine(level: number) {
        spans.push(consoleText("\n"));
        if (level > 0) {
            spans.push(consoleText(" ".repeat(indent).repeat(level)));
        }
    }

    while (stack.length > 0) {
        const frame = stack[stack.length - 1]!;
        if (frame.index === frame.node.spans.length) {
            stack.pop();
            continue;
        }
        const span = frame.node.spans[frame.index++]!;
        if ("spans" in span) {
            const level = frame.level + (span.type === "block" ? 1 : 0);
            if (span.type === "block") {
                newLine(level);
            }
            stack.push({ node: span, index: 0, level });
        } else if (span.type === "text" && span.text === "\n") {
            newLine(frame.level);
        } else {
            spans.push(span);
        }
    }

    return { type: root.type, spans };
}
