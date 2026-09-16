import { Injectable } from "@angular/core";
import { POOL_SYSTEM, SYSTEM_FIGURE_SPACER } from "./formation-provider.service";

export interface ExternalDefinition {
    mapAs?: string;
    uri: string;
}

export interface Figure {
    pool: string;
    figure: string;
}

export interface Sequence {
    figures: Figure[];
}

export interface SequenceData {
    sequences: Sequence[];
    definitions: ExternalDefinition[];
}

export interface ISequenceDecoder {
    encode(data: SequenceData): string;
    decode(stream: string): SequenceData;
}

const DefaultPoolId = 'fs4';

@Injectable({
    providedIn: 'root'
})
export class SequenceDecoder implements ISequenceDecoder {
    encode(data: SequenceData): string {
        let poolId: string = null!;

        let result = '';

        for (const definition of data.definitions) {
            result += '{';

            if (definition.mapAs)
                result += `${definition.mapAs}=`;

            result += definition.uri;
            result += '}';
        }

        for (const sequence of data.sequences) {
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

                    // const parts = figure.figure.split(/(\d+)/).filter(x => !!x);
                    // figureId = parts[0];

                    figureId = figure.figure;

                    if (/^\d+$/.test(figureId)) {
                        const value = parseInt(figureId);
                        if (value > 9)
                            figureId = String.fromCharCode((value - 10) + 'a'.charCodeAt(0));
                    }
                    else if (!/^[A-Z]$/.test(figureId)) {
                        figureId = `(${figureId})`;
                    }

                    // if (parts.length === 2)
                    //     figureId += '@' + parts[1];
                }

                result += figureId;
            }

            result += ',';
        }

        return result.substring(0, result.length - 1);
    }

    decode(stream: string): SequenceData {
        const rxLongIdInParentheses = /\((?<id>([^)])*)\)/y;
        const rxPoolSelector = /!([a-zA-Z0-9]+):/y;
        const rxIdExtension = /@([a-zA-Z0-9])/y;
        const rxExternalDefinition = /\{((?<mapAs>[a-zA-Z0-9]+)=)?(?<uri>[^\}]*)\}/y;

        const definitions: ExternalDefinition[] = [];
        const sequences: Sequence[] = [];

        let sequence: Sequence = {
            figures: [],
        };

        sequences.push(sequence);

        let poolId = DefaultPoolId;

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
         *  (...) multikey ID
         *  () spacer
         *  {poolId=uri} external defitnition
         */
        for (let i = 0; i < stream.length; i++) {
            const char = stream[i];
            let figureId: string;

            let match: RegExpExecArray | null;

            if ((match = execRegex(rxPoolSelector))) {  // pool selector: !fs4:
                poolId = match[1];
                continue;
            }
            else if ((match = execRegex(rxExternalDefinition))) {   // external definition: {foo=bar}
                const mapAs = match.groups!['mapAs'];
                const uri = match.groups!['uri'];

                definitions.push({
                    mapAs: mapAs,
                    uri: uri,
                });

                continue;
            }
            else if ((match = execRegex(rxLongIdInParentheses))) {
                figureId = match.groups!['id'];
                if (!figureId.length) {
                    addSpacer();
                    continue;
                }
            }
            else if ('A' <= char && char <= 'Z'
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

                sequences.push(sequence);
                continue;
            }
            else if (char === '~') {
                addSpacer();
                continue;
            }
            else {
                // control char or unknown
                continue;
            }

            {
                rxIdExtension.lastIndex = i + 1;

                const match = rxIdExtension.exec(stream);
                if (match) {
                    figureId += match[1];
                    i = rxIdExtension.lastIndex - 1;
                }
            }

            sequence.figures.push({
                pool: poolId,
                figure: figureId,
            });

            function execRegex(rx: RegExp) {
                rx.lastIndex = i;
                const match = rx.exec(stream);
                if (!match)
                    return null;

                i = rx.lastIndex - 1;
                return match;
            }

            function addSpacer() {
                sequence.figures.push({
                    pool: POOL_SYSTEM,
                    figure: SYSTEM_FIGURE_SPACER,
                });
            }
        }

        // Because the sequence is pre-pushed to result, it could happen that it is empty and should not have been pushed.
        // That happens usually on empty input string.
        if (!sequence.figures.length)
            sequences.pop();

        return {
            definitions,
            sequences,
        };
    }
}
