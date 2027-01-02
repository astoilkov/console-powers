import { consoleText } from "../../core/consoleText";
import consoleStyles from "../utils/consoleStyles";
import {
    ConsoleInspectContext,
    ConsoleInspectOptions,
} from "../consoleInspect";
import hasOnlyPrimitives from "../../utils/hasOnlyPrimitives";
import { consoleObject } from "../../core/consoleObject";
import spansLength from "../../utils/spansLength";
import isPlainObject from "is-plain-obj";
import { Inspection, Inspector, render } from "../utils/ConsoleInspection";
import keys from "../../utils/keys";

export function* inspectObject(
    object: object,
    options: Required<ConsoleInspectOptions>,
    context: ConsoleInspectContext,
): Inspector {
    if (!isPlainObject(object) || context.depth >= options.depth) {
        return {
            type: "inline",
            spans: [consoleObject(object)],
        };
    }

    if (options.wrap === "single-line") {
        return yield* inspectObjectSingleLine(object, options, context);
    }

    if (options.wrap === "multi-line") {
        return yield* inspectObjectMultiLine(object, options, context);
    }

    // wrap is "auto", try to fit on one line
    if (hasOnlyPrimitives(object)) {
        const inspection = yield* inspectObjectSingleLine(
            object,
            options,
            context,
        );
        if (
            spansLength(render(inspection, options.indent).spans) <=
            context.wrap
        ) {
            return inspection;
        }
    }

    return yield* inspectObjectMultiLine(object, options, context);
}

export function* inspectObjectSingleLine(
    object: object,
    options: Required<ConsoleInspectOptions>,
    context: ConsoleInspectContext,
): Inspector {
    const spans: Inspection["spans"] = [consoleText("{ ")];

    let index = 0;
    for (const key of keys(object, context.keys)) {
        if (index !== 0) {
            spans.push(consoleText(", "));
        }
        spans.push(consoleText(key, consoleStyles[options.theme].dimmed));
        spans.push(consoleText(": "));
        spans.push(
            yield {
                value: object[key as keyof typeof object],
                context: { ...context, depth: context.depth + 1 },
            },
        );
        index += 1;
    }

    spans.push(consoleText(" }"));

    return {
        type: "inline",
        spans: index === 0 ? [consoleText("{}")] : spans,
    };
}

export function* inspectObjectMultiLine(
    object: object,
    options: Required<ConsoleInspectOptions>,
    context: ConsoleInspectContext,
): Inspector {
    const spans: Inspection["spans"] = [];
    const sortedKeys = keys(object, context.keys);
    const maxLength = maxKeyLength(object);

    for (let i = 0; i < sortedKeys.length; i++) {
        if (i !== 0) {
            spans.push(consoleText("\n"));
        }

        const key = sortedKeys[i]!;
        spans.push(consoleText(key, consoleStyles[options.theme].highlight));
        spans.push(consoleText(": "));
        // - align object keys
        // - commented out for now, as it creates more problems than it solves
        // if (maxLength < context.wrap / 2) {
        //     spans.push(consoleText(" ".repeat(maxLength - key.length)));
        // }

        const value = object[key as keyof typeof object];
        spans.push(
            yield {
                value,
                context: {
                    ...context,
                    depth: context.depth + 1,
                    wrap: Math.max(
                        context.wrap - Math.max(maxLength + 2, options.indent),
                        0,
                    ),
                },
            },
        );
    }
    return { type: "block", spans };
}

function maxKeyLength(object: object): number {
    let max = 0;
    for (const key in object) {
        max = Math.max(max, key.length);
    }
    return max;
}

// - primitives first
// - array/object with only primitives second
// - array/object with non-primitives third
// function sortKeys(object: object): string[] {
//     return Object.keys(object).sort((a, b) => {
//         const aIsPrimitive = isPrimitive(object[a as keyof typeof object]);
//         const bIsPrimitive = isPrimitive(object[b as keyof typeof object]);
//         const aHasOnlyPrimitives = hasOnlyPrimitives(
//             object[a as keyof typeof object],
//         );
//         const bHasOnlyPrimitives = hasOnlyPrimitives(
//             object[b as keyof typeof object],
//         );
//         if (aIsPrimitive && !bIsPrimitive) {
//             return -1;
//         } else if (!aIsPrimitive && bIsPrimitive) {
//             return 1;
//         } else if (aHasOnlyPrimitives && !bHasOnlyPrimitives) {
//             return -1;
//         } else if (!aHasOnlyPrimitives && bHasOnlyPrimitives) {
//             return 1;
//         } else {
//             return 0;
//         }
//     });
// }
