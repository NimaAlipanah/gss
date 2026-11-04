export function materialIconLigatureFromSpecKey(key: string): string {
    const t = key.trim();
    if (!t) return '';
    if (/^[a-z][a-z0-9_]*$/.test(t)) return t;
    if (/^[A-Z][A-Za-z0-9]*$/.test(t)) {
        return t
            .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
            .replace(/([A-Z]+)([A-Z][a-z])/g, '$1_$2')
            .replace(/([a-zA-Z])(\d+)/g, '$1_$2')
            .toLowerCase();
    }
    return t.toLowerCase().replace(/\s+/g, '_');
}