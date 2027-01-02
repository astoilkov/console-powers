import { consoleText } from "../../core/consoleText";
import consoleStyles from "../utils/consoleStyles";
import {
    ConsoleInspectContext,
    ConsoleInspectOptions,
} from "../consoleInspect";
import { consoleObject } from "../../core/consoleObject";
import isPrimitive from "../../utils/isPrimitive";
import { Inspection, Inspector, render } from "../utils/ConsoleInspection";
import inspectInline from "./inspectInline";
import { inspectObject } from "./inspectObject";
import spansLength from "../../utils/spansLength";

export function* inspectIterable(
    iterable: Iterable<unknown>,
    options: Required<ConsoleInspectOptions>,
    context: ConsoleInspectContext,
): Inspector {
    if (context.depth >= options.depth) {
        return {
            type: "inline",
            spans: [consoleObject(iterable)],
        };
    }

    const iterableDetails = makeIterableDetails(iterable);
    // const preferTables = true;
    // if (
    //     preferTables &&
    //     iterableDetails.array.every(
    //         (value) => isPrimitive(value) || hasOnlyPrimitives(value),
    //     )
    // ) {
    //     return {
    //         type: "block",
    //         spans: consoleTable(iterable, {
    //             print: false,
    //             theme: options.theme,
    //             wrap: context.wrap,
    //         }),
    //     };
    // }

    if (options.wrap === "single-line") {
        return yield* inspectItems(iterableDetails, options, context, true);
    }

    if (options.wrap === "multi-line") {
        return yield* inspectIterableMultiLine(
            iterableDetails,
            options,
            context,
        );
    }

    // wrap is "auto", try to fit on one line

    if (
        iterableDetails.array.every(isPrimitive) &&
        iterableDetails.extraKeys.every((key) =>
            isPrimitive(
                iterableDetails.array[
                    key as keyof typeof iterableDetails.array
                ],
            ),
        )
    ) {
        const inspection = yield* inspectItems(
            iterableDetails,
            options,
            context,
            true,
        );
        if (
            spansLength(render(inspection, options.indent).spans) <=
            context.wrap
        ) {
            return inspection;
        }
    }

    return yield* inspectIterableMultiLine(iterableDetails, options, context);
}

export function* inspectIterableMultiLine(
    details: IterableDetails,
    options: Required<ConsoleInspectOptions>,
    context: ConsoleInspectContext,
): Inspector {
    return yield* inspectItems(details, options, context, false);
}

function* inspectItems(
    { array, type, extraKeys }: IterableDetails,
    options: Required<ConsoleInspectOptions>,
    context: ConsoleInspectContext,
    inline: boolean,
): Inspector {
    const spans: Inspection["spans"] = [];
    const style = consoleStyles[options.theme];
    const separator = inline ? ", " : "\n";
    function childContext(labelLength: number): ConsoleInspectContext {
        return {
            ...context,
            depth: context.depth + 1,
            wrap: inline
                ? context.wrap
                : Math.max(
                      context.wrap - Math.max(labelLength, options.indent),
                      0,
                  ),
        };
    }

    if (inline) {
        spans.push(consoleText(type === undefined ? "[" : "{"));
    }
    const length = array.length;
    for (let i = 0; i < length; i++) {
        if (!(i in array)) {
            continue;
        }
        if (i !== 0) {
            spans.push(consoleText(separator));
        }
        const indexText = `${type ?? ""}[${i}]: `;
        if (!inline) {
            spans.push(consoleText(indexText, style.highlight));
        }
        if (type === "Map") {
            spans.push(yield* inspectEntry(array[i], options, context));
        } else {
            spans.push(
                yield {
                    value: array[i],
                    context: childContext(indexText.length),
                },
            );
        }
    }

    for (let i = 0; i < extraKeys.length; i++) {
        if (i !== 0 || array.length !== 0) {
            spans.push(consoleText(separator));
        }
        const key = extraKeys[i]!;
        spans.push(consoleText(key, inline ? style.dimmed : style.highlight));
        spans.push(consoleText(": "));
        spans.push(
            yield {
                value: array[key as keyof typeof array],
                context: childContext(key.length + 2),
            },
        );
    }
    if (inline) {
        spans.push(consoleText(type === undefined ? "]" : "}"));
        spans.push(
            consoleText(` ${type ?? ""}(${array.length})`, style.dimmed),
        );
    }
    return { type: inline ? "inline" : "block", spans };
}

function* inspectEntry(
    entry: unknown,
    options: Required<ConsoleInspectOptions>,
    context: ConsoleInspectContext,
): Inspector {
    const [key, value] = entry as [unknown, unknown];
    if (!isPrimitive(key)) {
        return yield* inspectObject({ key, value }, options, {
            ...context,
            wrap: Math.max(context.wrap - options.indent, 0),
        });
    }

    const keySpan = inspectInline(key, options.theme);
    const inspection = yield {
        value,
        context: {
            ...context,
            depth: context.depth + 1,
            wrap: Math.max(
                context.wrap -
                    Math.max(keySpan.text.length + 4, options.indent),
                0,
            ),
        },
    };
    inspection.spans.unshift(keySpan, consoleText(" => "));
    return inspection;
}

interface IterableDetails {
    array: unknown[];
    type: "Set" | "Map" | undefined;
    extraKeys: string[];
}
export function makeIterableDetails(
    iterable: Iterable<unknown>,
): IterableDetails {
    const array = Array.isArray(iterable) ? iterable : [...iterable];
    const type =
        iterable instanceof Set
            ? "Set"
            : iterable instanceof Map
              ? "Map"
              : undefined;
    const extraKeys: string[] = [];
    for (const key of Object.keys(array)) {
        const index = Number.parseInt(key, 10);
        if (Number.isNaN(index) || index < 0 || index >= array.length) {
            extraKeys.push(key);
        }
    }
    return { array, type, extraKeys };
}
