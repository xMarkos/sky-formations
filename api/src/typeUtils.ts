
export function coerceArray<T>(input: T[] | null) {
    return Array.isArray(input) ? input : [];
}

export function coerce<T extends {}>(input: T | null): T {
    return input instanceof Object ? <T>input : <T>{};
}

export function map<T extends {}>(input: T | null, mappingFn: (value: T) => T): T {
    return mappingFn(coerce<T>(input));
}

export function mapArray<T extends {}>(input: T[] | null, mappingFn: (value: T) => T): T[] {
    return coerceArray(input).map(x => map(x, mappingFn));
}

export function mapper<TTarget, TSource>(input: TSource): TTarget {
    const result: TTarget = <TTarget>{};

    // @ts-ignore
    for (const key of Object.keys(input)) {
        if (instanceOf<TTarget>(input, key)) {
            // @ts-ignore
            result[key] = input[key];
        }
    }

    return result;
};

function instanceOf<T>(input: any, key: string): input is T {
    return key in input;
}
