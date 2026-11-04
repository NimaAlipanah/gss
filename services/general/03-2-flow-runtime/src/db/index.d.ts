import pg from 'pg';
declare const pool: pg.Pool;
export declare function query(text: string, params?: unknown[]): Promise<pg.QueryResult<any>>;
export declare function initDB(): Promise<void>;
export { pool };
