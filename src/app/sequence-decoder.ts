import { Injectable } from "@angular/core";

export interface FigureDescriptor {
    poolId: string;
    figureId: string;
}

export interface ISequenceDecoder {
    encode(figures: FigureDescriptor[][]): string;
    decode(stream: string): FigureDescriptor[][];
}

@Injectable({
    providedIn: 'root'
})
export class SequenceDecoder implements ISequenceDecoder {
    private static _defaultPoolId = 'fs4';

    encode(figures: FigureDescriptor[][]): string {
        let poolId: string = null!;

        let result = '';
        
        for (const round of figures) {
            for (const figure of round) {
                if (poolId !== figure.poolId) {
                    poolId = figure.poolId;
                    result += `!${poolId}:`;
                }

                let figureId = figure.figureId;

                if (/^\d+$/.test(figureId)) {
                    const value = parseInt(figureId);
                    if (value > 9)
                        figureId = String.fromCharCode((value - 9) + 'a'.charCodeAt(0));
                }

                result += figureId;
            }

            result += ',';
        }

        return result.substring(0, result.length - 1);
    }

    decode(stream: string): FigureDescriptor[][] {
        const result: FigureDescriptor[][] = [];

        let sequence = <FigureDescriptor[]>[];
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
                sequence = <FigureDescriptor[]>[];
                result.push(sequence);

                continue;
            }
            else {
                // control char or unknown

                const match = /^\!([a-zA-Z0-9]+)\:/.exec(stream);
                if (match) {
                    poolId = match[1];
                    i += match[0].length - 1;
                }

                continue;
            }

            sequence.push({
                poolId: poolId,
                figureId: figureId,
            });
        }

        return result;
    }
}
