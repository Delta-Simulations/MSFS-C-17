declare const qr: (
  version: number,
  level: string
) => {
  addData(text: string): void;
  make(): void;
  getModuleCount(): number;
  isDark(row: number, col: number): boolean;
};
export default qr;
