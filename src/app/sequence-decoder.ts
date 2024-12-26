import { Injectable } from "@angular/core";
import { Sequence } from "./app-state.service";
import { POOL_SYSTEM, SYSTEM_FIGURE_SPACER } from "./formation-provider.service";

export interface ISequenceDecoder {
    encode(sequences: Sequence[]): string;
    decode(stream: string): Sequence[];
}

@Injectable({
    providedIn: 'root'
})
export class SequenceDecoder implements ISequenceDecoder {
    private static _defaultPoolId = 'fs4';

    encode(sequences: Sequence[]): string {
        let poolId: string = null!;

        let result = '';

        for (const sequence of sequences) {
            for (const figure of sequence.figures) {
                let figureId;
                if (figure.pool === POOL_SYSTEM) {
                    switch (figure.figure) {
                        case SYSTEM_FIGURE_SPACER:
                            figureId = '~';
                            break;
                        default:
                            throw new Error(`Unknown figure ${figure.pool}:${figure.figure}`);
                    }
                }
                else {
                    if (poolId !== figure.pool) {
                        poolId = figure.pool;
                        result += `!${poolId}:`;
                    }

                    const parts = figure.figure.split(/(\d+)/).filter(x => !!x);
                    figureId = parts[0];

                    if (/^\d+$/.test(figureId)) {
                        const value = parseInt(figureId);
                        if (value > 9)
                            figureId = String.fromCharCode((value - 10) + 'a'.charCodeAt(0));
                    }

                    if (parts.length === 2)
                        figureId += '@' + parts[1];
                }

                result += figureId;
            }

            result += ',';
        }

        return result.substring(0, result.length - 1);
    }

    decode(stream: string): Sequence[] {
        const result: Sequence[] = [];

        let sequence: Sequence = {
            figures: [],
        };

        result.push(sequence);

        let poolId = SequenceDecoder._defaultPoolId;

        // example: !fs4:1Ag,ABCD

        /* Pool:
         * A-Z: letters
         * 0-9: numbers 0-9
         * a-z: numbers 10+
         * -_.~?()'!*:@,;: reserved
         * else: unsafe
         * 
         * Special characters:
         *  , end of sequence
         *  ~ spacer
         *  @ id extension
         */
        for (let i = 0; i < stream.length; i++) {
            const char = stream[i];
            let figureId: string;

            if ('A' <= char && char <= 'Z'
                || '0' <= char && char <= '9') {
                figureId = char;
            }
            else if ('a' <= char && char <= 'z') {
                const num = 10 + (char.charCodeAt(0) - 'a'.charCodeAt(0));
                figureId = num.toString();
            }
            else if (char === ',') {
                sequence = {
                    figures: [],
                };

                result.push(sequence);

                continue;
            }
            else if (char === '~') {
                sequence.figures.push({
                    pool: POOL_SYSTEM,
                    figure: SYSTEM_FIGURE_SPACER,
                });

                continue;
            }
            else {
                // control char or unknown

                // pool selector: !fs4:
                const rxPoolSelector = /\!([a-zA-Z0-9]+)\:/y;
                rxPoolSelector.lastIndex = i;

                const match = rxPoolSelector.exec(stream);
                if (match) {
                    poolId = match[1];
                    i = rxPoolSelector.lastIndex - 1;
                }

                continue;
            }

            {
                const rxExtensionMatcher = /@([a-zA-Z0-9])/y;
                rxExtensionMatcher.lastIndex = i + 1;

                const match = rxExtensionMatcher.exec(stream);
                if (match) {
                    figureId += match[1];
                    i = rxExtensionMatcher.lastIndex - 1;
                }
            }

            sequence.figures.push({
                pool: poolId,
                figure: figureId,
            });
        }

        return result;
    }
}
