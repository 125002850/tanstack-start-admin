// @vitest-environment node
import { globSync, readFileSync } from 'node:fs';
import ts from 'typescript';
import { expect, it } from 'vitest';

function visit(node: ts.Node, callback: (node: ts.Node) => void) {
  callback(node);
  ts.forEachChild(node, (child) => visit(child, callback));
}

it('uses query hook properties instead of unstable result objects in React dependencies', () => {
  const violations: string[] = [];
  for (const file of globSync('src/**/*.{ts,tsx}')) {
    if (file.includes('/generated/') || file.includes('.test.')) continue;
    const sourceText = readFileSync(file, 'utf8');
    if (!/use(?:Mutation|Query|InfiniteQuery)/.test(sourceText)) continue;
    const source = ts.createSourceFile(file, sourceText, ts.ScriptTarget.Latest, true);
    const bindings = new Set<string>();
    visit(source, (node) => {
      if (
        ts.isVariableDeclaration(node) &&
        ts.isIdentifier(node.name) &&
        node.initializer &&
        ts.isCallExpression(node.initializer) &&
        /^(?:useMutation|useQuery|useInfiniteQuery)$/.test(
          node.initializer.expression.getText(source)
        )
      )
        bindings.add(node.name.text);
    });
    visit(source, (node) => {
      if (
        !ts.isCallExpression(node) ||
        !/(?:^|\.)(?:useMemo|useCallback|useEffect)$/.test(node.expression.getText(source))
      )
        return;
      const dependencies = node.arguments[1];
      if (!dependencies || !ts.isArrayLiteralExpression(dependencies)) return;
      for (const dependency of dependencies.elements) {
        if (ts.isIdentifier(dependency) && bindings.has(dependency.text)) {
          const { line } = source.getLineAndCharacterOfPosition(dependency.getStart(source));
          violations.push(`${file}:${line + 1}: ${dependency.text}`);
        }
      }
    });
  }
  expect(violations).toEqual([]);
});
