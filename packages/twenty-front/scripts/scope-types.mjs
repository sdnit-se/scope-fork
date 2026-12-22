import { readFileSync } from 'node:fs';

const document = JSON.parse(readFileSync(0, 'utf8'));

const declared = new Map();

const grouped = (text) => (text.includes(' | ') ? `(${text})` : text);

const object = (schema) => {
  const required = new Set(schema.required ?? []);
  const fields = Object.entries(schema.properties ?? {}).map(
    ([key, value]) =>
      `  ${key}${required.has(key) ? '' : '?'}: ${type(value)};`,
  );
  if (schema.additionalProperties === true) fields.push('  [field: string]: unknown;');

  return `{\n${fields.join('\n')}\n}`;
};

const type = (schema) => {
  if (schema.$ref !== undefined) return schema.$ref.replace('#/$defs/', '');
  if (schema.const !== undefined) return JSON.stringify(schema.const);
  if (schema.enum !== undefined)
    return schema.enum.map((value) => JSON.stringify(value)).join(' | ');
  if ((schema.anyOf ?? schema.oneOf) !== undefined)
    return (schema.anyOf ?? schema.oneOf).map(type).join(' | ');
  if (Array.isArray(schema.type))
    return schema.type.map((one) => type({ ...schema, type: one })).join(' | ');
  if (
    schema.type === 'string' ||
    schema.type === 'boolean' ||
    schema.type === 'null'
  )
    return schema.type;
  if (schema.type === 'integer' || schema.type === 'number') return 'number';
  if (schema.type === 'array') return `${grouped(type(schema.items))}[]`;
  if (schema.type === 'object' && schema.properties !== undefined)
    return object(schema);
  throw new Error(
    `scope-types cannot write a type for ${JSON.stringify(schema)}`,
  );
};

const declare = (name, schema) => {
  for (const [defined, definition] of Object.entries(schema.$defs ?? {}))
    declare(defined, definition);
  const text = `export type ${name} = ${type(schema)};`;
  if (declared.has(name) && declared.get(name) !== text)
    throw new Error(`Two different types are both called ${name}.`);
  declared.set(name, text);
};

declare('Refusal', document.refusal);

for (const operation of document.operations) {
  declare(operation.input.title, operation.input);
  declare(operation.output.title, operation.output);
}

const operations = document.operations.map(
  (operation) =>
    `  '${operation.name}': { input: ${operation.input.title}; output: ${operation.output.title} };`,
);

process.stdout.write(
  `${[...declared.values(), `export type ScopeOperations = {\n${operations.join('\n')}\n};`].join('\n\n')}\n`,
);
