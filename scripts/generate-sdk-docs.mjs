#!/usr/bin/env node
/**
 * Generate Mintlify MDX reference pages for `@fwdi/sdk` directly from TypeScript AST & resolved types.
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "..");

function parseArgs(argv) {
  let outDir = null;
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === "--out" && argv[i + 1]) {
      outDir = path.resolve(argv[i + 1]);
      i += 1;
    }
  }
  if (!outDir) {
    console.error("Usage: node scripts/generate-sdk-docs.mjs --out <dir>");
    process.exit(2);
  }
  return { outDir };
}

function escapeMdx(text) {
  const parts = String(text ?? "").split(/(`[^`]*`)/g);
  return parts
    .map((part, idx) =>
      idx % 2 === 1
        ? part
        : part
            .replaceAll("<", "&lt;")
            .replaceAll(">", "&gt;")
            .replaceAll("{", "&#123;")
            .replaceAll("}", "&#125;"),
    )
    .join("");
}

function formatCallSignature(checker, name, sig) {
  const params = sig
    .getParameters()
    .map((p) => {
      const decl = p.valueDeclaration;
      const optional = decl && ts.isParameter(decl) && Boolean(decl.questionToken) ? "?" : "";
      const pType = checker.typeToString(
        checker.getTypeOfSymbolAtLocation(p, decl ?? sig.declaration),
        undefined,
        ts.TypeFormatFlags.NoTruncation,
      );
      return `${p.getName()}${optional}: ${pType}`;
    })
    .join(", ");
  const retType = checker.typeToString(
    sig.getReturnType(),
    undefined,
    ts.TypeFormatFlags.NoTruncation,
  );
  return `${name}(${params}): ${retType}`;
}

function collectNamespaceMethods(checker, type, prefix, out, depth = 0) {
  if (depth > 3) return;
  for (const prop of type.getProperties()) {
    const propName = prop.getName();
    if (propName.startsWith("_")) continue;
    const decl = prop.valueDeclaration ?? prop.declarations?.[0];
    if (!decl) continue;
    const modifiers = ts.canHaveModifiers(decl) ? ts.getModifiers(decl) : undefined;
    if (
      modifiers?.some(
        (m) => m.kind === ts.SyntaxKind.PrivateKeyword || m.kind === ts.SyntaxKind.ProtectedKeyword,
      )
    ) {
      continue;
    }
    const propType = checker.getTypeOfSymbolAtLocation(prop, decl);
    const sigs = propType.getCallSignatures();
    const fullPath = `${prefix}.${propName}`;
    if (sigs.length > 0) {
      const doc = ts.displayPartsToString(prop.getDocumentationComment(checker)).trim();
      out.push({
        path: fullPath,
        signature: formatCallSignature(checker, fullPath, sigs[0]),
        doc,
      });
    } else if (propType.getProperties().length > 0 && !(propType.flags & ts.TypeFlags.Primitive)) {
      collectNamespaceMethods(checker, propType, fullPath, out, depth + 1);
    }
  }
}

function main() {
  const { outDir } = parseArgs(process.argv.slice(2));
  const pkg = JSON.parse(fs.readFileSync(path.join(repoRoot, "package.json"), "utf8"));
  const version = pkg.version;

  const configPath = path.join(repoRoot, "tsconfig.json");
  const configFile = ts.readConfigFile(configPath, ts.sys.readFile);
  const parsed = ts.parseJsonConfigFileContent(configFile.config, ts.sys, repoRoot);
  const program = ts.createProgram(parsed.fileNames, parsed.options);
  const checker = program.getTypeChecker();

  const indexSf = program.getSourceFile(path.join(repoRoot, "src", "index.ts"));
  if (!indexSf) throw new Error("Unable to load src/index.ts");
  const indexSym = checker.getSymbolAtLocation(indexSf);
  const exports = indexSym ? checker.getExportsOfModule(indexSym) : [];

  const clientSf = program.getSourceFile(path.join(repoRoot, "src", "client.ts"));
  let namespaces = [];
  const infraProps = new Set([
    "baseUrl",
    "gridBaseUrl",
    "authUrl",
    "orgId",
    "targetRegion",
    "apiTransport",
    "gridTransport",
    "authTransport",
  ]);

  if (clientSf) {
    ts.forEachChild(clientSf, (node) => {
      if (ts.isClassDeclaration(node) && node.name?.text === "ForwardClient") {
        const clsType = checker.getTypeAtLocation(node);
        for (const prop of clsType.getProperties()) {
          const name = prop.getName();
          if (infraProps.has(name)) continue;
          const decl = prop.valueDeclaration ?? prop.declarations?.[0];
          if (!decl) continue;
          const modifiers = ts.canHaveModifiers(decl) ? ts.getModifiers(decl) : undefined;
          if (modifiers?.some((m) => m.kind === ts.SyntaxKind.PrivateKeyword)) continue;
          const propType = checker.getTypeOfSymbolAtLocation(prop, decl);
          const methods = [];
          if (propType.getCallSignatures().length > 0) {
            methods.push({
              path: `client.${name}`,
              signature: formatCallSignature(checker, `client.${name}`, propType.getCallSignatures()[0]),
              doc: ts.displayPartsToString(prop.getDocumentationComment(checker)).trim(),
            });
          } else {
            collectNamespaceMethods(checker, propType, `client.${name}`, methods, 0);
          }
          if (methods.length > 0) {
            namespaces.push({ name, methods });
          }
        }
      }
    });
  }

  const totalMethods = namespaces.reduce((acc, ns) => acc + ns.methods.length, 0);

  fs.mkdirSync(outDir, { recursive: true });

  // 1. overview.mdx
  const overview = [
    "---",
    'title: "TypeScript SDK Overview"',
    `description: "Zero-dependency TypeScript SDK (@fwdi/sdk v${version}) for Node 20+, Bun, Deno, Cloudflare Workers, and browsers."`,
    "---",
    "",
    `\`@fwdi/sdk\` (\`v${version}\`) is a zero-runtime-dependency TypeScript client targeting Forward Public API v1 across \`api.fwdi.ai\`, \`bff.fwdi.ai\`, and \`auth.fwdi.ai\`.`,
    "",
    "## Install",
    "",
    "```bash",
    `npm install --save-exact @fwdi/sdk@${version}`,
    "```",
    "",
    "## Quickstart",
    "",
    "```ts",
    'import { ForwardClient } from "@fwdi/sdk";',
    "",
    "const client = new ForwardClient({",
    "  clientId: process.env.FWDI_CLIENT_ID,",
    "  clientSecret: process.env.FWDI_CLIENT_SECRET,",
    "});",
    "",
    "const models = await client.inference.models.list();",
    "const deployments = await client.deployments.list({ limit: 10 });",
    "console.log(models.data.length, deployments.deployments.length);",
    "```",
    "",
    `## Namespaces (${namespaces.length} namespaces, ${totalMethods} operations)`,
    "",
    "| Namespace | Operations |",
    "| :--- | :--- |",
    ...namespaces.map(
      (ns) =>
        `| [\`client.${ns.name}\`](/sdk/typescript/client#${ns.name.toLowerCase()}) | ${ns.methods
          .map((m) => `\`${m.path.replace(`client.${ns.name}.`, "")}\``)
          .join(", ")} |`,
    ),
    "",
    "## Reference Pages",
    "",
    '<CardGroup cols={3}>',
    '  <Card title="ForwardClient" icon="code" href="/sdk/typescript/client">',
    `    All ${namespaces.length} namespaces and ${totalMethods} typed methods.`,
    "  </Card>",
    '  <Card title="Auth, Transport & Errors" icon="shield-halved" href="/sdk/typescript/auth-and-errors">',
    "    ServiceAccountTokenProvider, OIDC exchange, retries, and ForwardApiError.",
    "  </Card>",
    '  <Card title="Exported Types" icon="brackets-curly" href="/sdk/typescript/types">',
    "    Complete request and response interfaces exported from @fwdi/sdk.",
    "  </Card>",
    "</CardGroup>",
    "",
  ].join("\n");
  fs.writeFileSync(path.join(outDir, "overview.mdx"), overview, "utf8");

  // 2. client.mdx
  const clientLines = [
    "---",
    'title: "ForwardClient (TypeScript)"',
    `description: "Auto-generated namespace and method reference for @fwdi/sdk ForwardClient (v${version})."`,
    "---",
    "",
    `Generated directly from \`src/client.ts\` (\`@fwdi/sdk@${version}\`) via the TypeScript Compiler API.`,
    "",
    "## Constructor Options (`ForwardClientOptions`)",
    "",
    "Pass `apiKey`, or `clientId` + `clientSecret`, or `clientId` + `oidcProvider` (`\"github_actions\"` or `\"kubernetes\"`). Unspecified values fall back to `FWDI_*` environment variables when running on Node/Bun/Deno.",
    "",
  ];
  for (const ns of namespaces) {
    clientLines.push(`## \`client.${ns.name}\``);
    clientLines.push("");
    for (const m of ns.methods) {
      clientLines.push(`### \`${m.path}\``);
      clientLines.push("");
      clientLines.push("```ts");
      clientLines.push(m.signature);
      clientLines.push("```");
      if (m.doc) {
        clientLines.push("");
        clientLines.push(escapeMdx(m.doc));
      }
      clientLines.push("");
    }
  }
  fs.writeFileSync(path.join(outDir, "client.mdx"), clientLines.join("\n"), "utf8");

  // 3. auth-and-errors.mdx
  const authExports = [];
  const typeExports = [];
  for (const sym of exports) {
    const resolved = sym.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(sym) : sym;
    const decl = resolved.valueDeclaration ?? resolved.declarations?.[0];
    if (!decl) continue;
    const srcFile = path.basename(decl.getSourceFile().fileName);
    const kind = ts.isInterfaceDeclaration(decl)
      ? "interface"
      : ts.isTypeAliasDeclaration(decl)
        ? "type"
        : ts.isClassDeclaration(decl)
          ? "class"
          : ts.isFunctionDeclaration(decl)
            ? "function"
            : ts.isEnumDeclaration(decl)
              ? "enum"
              : "const";
    const doc = ts.displayPartsToString(resolved.getDocumentationComment(checker)).trim();
    const entry = { name: sym.getName(), kind, srcFile, doc };
    if (srcFile === "types.ts" || srcFile === "types.gen.ts") {
      typeExports.push(entry);
    } else {
      authExports.push(entry);
    }
  }

  const authLines = [
    "---",
    'title: "Auth, Transport & Errors (TypeScript)"',
    `description: "Authentication providers, HTTP transport, error classes, and CLI exit codes in @fwdi/sdk v${version}."`,
    "---",
    "",
    `Generated directly from \`src/auth.ts\`, \`src/transport.ts\`, and \`src/errors.ts\` (\`@fwdi/sdk@${version}\`).`,
    "",
    "## Exported Runtime Symbols & Options",
    "",
    "| Symbol | Kind | Module | Notes |",
    "| :--- | :--- | :--- | :--- |",
    ...authExports.map(
      (e) =>
        `| \`${e.name}\` | \`${e.kind}\` | \`${e.srcFile}\` | ${escapeMdx(e.doc || "Public SDK export").replaceAll("|", "\\|")} |`,
    ),
    "",
    "## Error Handling Example",
    "",
    "```ts",
    'import { ForwardApiError, ForwardClient } from "@fwdi/sdk";',
    "",
    "const client = new ForwardClient({ apiKey: process.env.FWDI_API_KEY });",
    "try {",
    "  await client.deployments.list({ limit: 5 });",
    "} catch (err) {",
    "  if (err instanceof ForwardApiError) {",
    "    console.error(err.statusCode, err.code, err.requestId, err.missingScope);",
    "  }",
    "}",
    "```",
    "",
  ];
  fs.writeFileSync(path.join(outDir, "auth-and-errors.mdx"), authLines.join("\n"), "utf8");

  // 4. types.mdx
  const typesLines = [
    "---",
    'title: "Type Reference (TypeScript)"',
    `description: "All ${typeExports.length} request, response, and pagination types exported by @fwdi/sdk v${version}."`,
    "---",
    "",
    `Generated directly from \`src/types.ts\` and \`src/generated/types.gen.ts\` (\`@fwdi/sdk@${version}\`). Import any type directly from \`@fwdi/sdk\`.`,
    "",
    "| Type | Kind |",
    "| :--- | :--- |",
    ...typeExports.map((e) => `| \`${e.name}\` | \`${e.kind}\` |`),
    "",
  ];
  fs.writeFileSync(path.join(outDir, "types.mdx"), typesLines.join("\n"), "utf8");

  console.log(
    `wrote 4 TypeScript SDK MDX files (${namespaces.length} namespaces, ${totalMethods} methods, ${typeExports.length} types) to ${outDir}`,
  );
}

main();
