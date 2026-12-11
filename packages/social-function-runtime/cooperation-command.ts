export function invalid(): never {
 throw new Error('INVALID_INPUT');
}

export function keys(o: unknown, fields: string[]): Record<string,unknown> {
 if (!o || typeof o !== 'object' || Array.isArray(o) ||
     Object.keys(o).length !== fields.length || fields.some(key => !Object.hasOwn(o, key))) return invalid();
 return o as Record<string,unknown>;
}

export function id(value: unknown): string {
 if (typeof value !== 'string' || !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value)) return invalid();
 return value.toLowerCase();
}

export function integer(value: unknown, min: number, max: number): number {
 if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < min || value > max) return invalid();
 return value;
}
