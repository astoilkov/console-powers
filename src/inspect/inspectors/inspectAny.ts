import isIterable from "../../utils/isIterable";
import isPrimitive from "../../utils/isPrimitive";
import inspectPrimitive from "./inspectPrimitive";
import { consoleText } from "../../core/consoleText";
import {
    ConsoleInspectContext,
    ConsoleInspectOptions,
} from "../consoleInspect";
import { inspectIterable } from "./inspectIterable";
import { inspectObject } from "./inspectObject";
import ConsoleInspection, {
    Inspector,
    render,
} from "../utils/ConsoleInspection";
import consoleStyles from "../utils/consoleStyles";

export default function inspectAny(
    value: unknown,
    options: Required<ConsoleInspectOptions>,
    context: ConsoleInspectContext,
): ConsoleInspection {
    return runInspector(inspectValue(value, options, context), options);
}

export function runInspector(
    root: Inspector,
    options: Required<ConsoleInspectOptions>,
): ConsoleInspection {
    // Suspend a parent while inspecting a child, without growing the JS stack.
    const stack = [root];
    let step = root.next();
    while (true) {
        if (step.done) {
            stack.pop();
            if (stack.length === 0) {
                return render(step.value, options.indent);
            }
            step = stack[stack.length - 1]!.next(step.value);
        } else {
            const { value, context } = step.value;
            const child = inspectValue(value, options, context);
            stack.push(child);
            step = child.next();
        }
    }
}

function* inspectValue(
    value: unknown,
    options: Required<ConsoleInspectOptions>,
    context: ConsoleInspectContext,
): Inspector {
    if (isPrimitive(value)) {
        return {
            type: "inline",
            spans: [
                inspectPrimitive(
                    value,
                    options.theme,
                    Math.round(context.wrap),
                ),
            ],
        };
    }
    if (typeof value !== "object" || value === null) {
        return { type: "inline", spans: [consoleText(String(value))] };
    }
    if (context.circular.has(value)) {
        return {
            type: "inline",
            spans: [
                consoleText("[Circular]", consoleStyles[options.theme].dimmed),
            ],
        };
    }

    // Only ancestors on the current branch are circular references.
    context.circular.add(value);
    const result = yield* Array.isArray(value) || isIterable(value)
        ? inspectIterable(value, options, context)
        : inspectObject(value, options, context);
    context.circular.delete(value);
    return result;
}
