declare module 'sql.js' {
  export interface SqlJsStatic {
    Database: new (data?: Buffer | Uint8Array | ArrayLike<number>) => Database;
  }

  export interface Statement {
    step(): boolean;
    getAsObject(): Record<string, unknown>;
    free(): void;
  }

  export interface Database {
    run(sql: string, params?: unknown[]): void;
    prepare(sql: string, params?: unknown[]): Statement;
    export(): Uint8Array;
  }

  export interface InitSqlJsConfig {
    locateFile?: (file: string) => string;
  }

  export default function initSqlJs(config?: InitSqlJsConfig): Promise<SqlJsStatic>;
}
