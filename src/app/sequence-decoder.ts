import { Injectable } from "@angular/core";
import { Figure, Sequence } from "./app-state.service";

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
                if (poolId !== figure.pool) {
                    poolId = figure.pool;
                    result += `!${poolId}:`;
                }

                let figureId = figure.figure;

                if (/^\d+$/.test(figureId)) {
                    const value = parseInt(figureId);
                    if (value > 9)
                        figureId = String.fromCharCode((value - 10) + 'a'.charCodeAt(0));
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

            sequence.figures.push({
                pool: poolId,
                figure: figureId,
            });
        }

        return result;
    }
}
