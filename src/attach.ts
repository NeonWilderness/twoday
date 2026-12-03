/**
 * Class decorator: copies every exported function of the given topic modules onto the class prototype.
 */
export function attach(...modules: object[]) {
  return (target: Function, _context: ClassDecoratorContext) => {
    for (const m of modules) Object.assign(target.prototype, m);
  };
}
