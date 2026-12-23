(() => {
  'use strict';

  const MAX_STEPS = 12000;
  const MAX_OUTPUT = 12000;
  const MAX_LOOP = 2000;

  class PythonError extends Error {
    constructor(name, message, line) {
      super(`${name}: ${message}${line ? ` (line ${line})` : ''}`);
      this.name = name;
    }
  }

  function tokenize(source, line) {
    const tokens = [];
    let i = 0;
    while (i < source.length) {
      if (/\s/.test(source[i])) { i++; continue; }
      const start = i;
      let fstring = false;
      if ((source[i] === 'f' || source[i] === 'F') && (source[i + 1] === '"' || source[i + 1] === "'")) {
        fstring = true;
        i++;
      }
      if (source[i] === '"' || source[i] === "'") {
        const quote = source[i++];
        let value = '';
        let closed = false;
        while (i < source.length) {
          const char = source[i++];
          if (char === quote) { closed = true; break; }
          if (char === '\\') {
            if (i >= source.length) break;
            const escaped = source[i++];
            const escapes = { n: '\n', r: '\r', t: '\t', '\\': '\\', '"': '"', "'": "'" };
            value += Object.prototype.hasOwnProperty.call(escapes, escaped) ? escapes[escaped] : escaped;
          } else value += char;
        }
        if (!closed) throw new PythonError('SyntaxError', 'unterminated string literal', line);
        tokens.push({ type: 'string', value, fstring, line });
        continue;
      }
      if (fstring) i = start;
      const number = source.slice(i).match(/^(?:\d+\.\d*|\.\d+|\d+)(?:[eE][+-]?\d+)?/);
      if (number) {
        i += number[0].length;
        tokens.push({ type: 'number', value: Number(number[0]), line });
        continue;
      }
      const name = source.slice(i).match(/^[A-Za-z_]\w*/);
      if (name) {
        i += name[0].length;
        tokens.push({ type: 'name', value: name[0], line });
        continue;
      }
      const op = ['**', '//', '==', '!=', '<=', '>=', '+=', '-=', '*=', '/='].find(candidate => source.startsWith(candidate, i));
      if (op) {
        i += op.length;
        tokens.push({ type: 'op', value: op, line });
        continue;
      }
      if ('+-*/%<>()[]{}.,:='.includes(source[i])) {
        tokens.push({ type: 'op', value: source[i++], line });
        continue;
      }
      throw new PythonError('SyntaxError', `unexpected character ${JSON.stringify(source[i])}`, line);
    }
    tokens.push({ type: 'eof', value: '', line });
    return tokens;
  }

  const PRECEDENCE = { or: 1, and: 2, '==': 3, '!=': 3, '<': 3, '<=': 3, '>': 3, '>=': 3, in: 3, '+': 4, '-': 4, '*': 5, '/': 5, '//': 5, '%': 5, '**': 6 };

  class ExpressionParser {
    constructor(tokens, env, runtime) {
      this.tokens = tokens;
      this.pos = 0;
      this.env = env;
      this.runtime = runtime;
    }
    peek() { return this.tokens[this.pos]; }
    take(value) {
      const token = this.peek();
      if (value !== undefined && token.value !== value) return null;
      this.pos++;
      return token;
    }
    require(value) {
      const token = this.take(value);
      if (!token) throw new PythonError('SyntaxError', `expected '${value}'`, this.peek().line);
      return token;
    }
    parse() {
      if (this.peek().type === 'eof') throw new PythonError('SyntaxError', 'expected an expression', this.peek().line);
      const value = this.expression(0);
      if (this.peek().type !== 'eof') throw new PythonError('SyntaxError', `unexpected token '${this.peek().value}'`, this.peek().line);
      return value;
    }
    expression(min) {
      let left = this.prefix();
      while (true) {
        const token = this.peek();
        const operator = token.type === 'name' && ['and', 'or', 'in'].includes(token.value) ? token.value : token.value;
        const precedence = PRECEDENCE[operator];
        if (!precedence || precedence < min) break;
        this.pos++;
        const right = this.expression(precedence + (operator === '**' ? 0 : 1));
        left = this.runtime.binary(operator, left, right, token.line);
      }
      return left;
    }
    prefix() {
      const token = this.take();
      if (token.type === 'number' || token.type === 'string') {
        let value = token.value;
        if (token.fstring) value = this.runtime.formatString(value, this.env, token.line);
        return this.postfix(value);
      }
      if (token.type === 'name') {
        if (token.value === 'True') return true;
        if (token.value === 'False') return false;
        if (token.value === 'None') return null;
        if (token.value === 'not') return !this.runtime.truth(this.expression(3));
        return this.postfix(this.runtime.lookup(token.value, this.env, token.line));
      }
      if (token.value === '-' || token.value === '+') {
        const value = this.expression(6);
        if (typeof value !== 'number') throw new PythonError('TypeError', `bad operand type for unary ${token.value}`, token.line);
        return token.value === '-' ? -value : value;
      }
      if (token.value === '(') {
        const value = this.expression(0);
        this.require(')');
        return this.postfix(value);
      }
      if (token.value === '[') {
        const values = [];
        if (!this.take(']')) {
          do { values.push(this.expression(0)); } while (this.take(','));
          this.require(']');
        }
        return this.postfix(values);
      }
      if (token.value === '{') {
        const values = {};
        if (!this.take('}')) {
          do {
            const key = this.expression(0);
            this.require(':');
            values[String(key)] = this.expression(0);
          } while (this.take(','));
          this.require('}');
        }
        return this.postfix(values);
      }
      throw new PythonError('SyntaxError', `unexpected token '${token.value}'`, token.line);
    }
    postfix(value) {
      while (true) {
        if (this.take('(')) {
          const args = [];
          if (!this.take(')')) {
            do { args.push(this.expression(0)); } while (this.take(','));
            this.require(')');
          }
          value = this.runtime.call(value, args, this.env, this.peek().line);
        } else if (this.take('[')) {
          const index = this.expression(0);
          this.require(']');
          if (Array.isArray(value) || typeof value === 'string') {
            let n = Number(index);
            if (!Number.isInteger(n)) throw new PythonError('TypeError', 'sequence index must be an integer', this.peek().line);
            if (n < 0) n += value.length;
            if (n < 0 || n >= value.length) throw new PythonError('IndexError', 'index out of range', this.peek().line);
            value = value[n];
          } else if (value && typeof value === 'object') {
            if (!Object.prototype.hasOwnProperty.call(value, index)) throw new PythonError('KeyError', String(index), this.peek().line);
            value = value[index];
          } else throw new PythonError('TypeError', 'value is not subscriptable', this.peek().line);
        } else if (this.take('.')) {
          const property = this.take();
          if (property.type !== 'name') throw new PythonError('SyntaxError', 'expected an attribute name', property.line);
          value = { __method: property.value, __target: value };
        } else break;
      }
      return value;
    }
  }

  function removeComment(text) {
    let quote = '';
    let escaped = false;
    for (let i = 0; i < text.length; i++) {
      const char = text[i];
      if (escaped) { escaped = false; continue; }
      if (char === '\\' && quote) { escaped = true; continue; }
      if (quote) { if (char === quote) quote = ''; continue; }
      if (char === '"' || char === "'") { quote = char; continue; }
      if (char === '#') return text.slice(0, i);
    }
    return text;
  }

  function parseProgram(source) {
    const lines = source.replace(/\r/g, '').split('\n').map((raw, index) => {
      if (/\t/.test(raw.match(/^\s*/)?.[0] || '')) throw new PythonError('IndentationError', 'use spaces instead of tabs', index + 1);
      const cleaned = removeComment(raw);
      return { indent: (cleaned.match(/^ */) || [''])[0].length, text: cleaned.trim(), line: index + 1 };
    }).filter(item => item.text);
    let cursor = 0;

    function parseBlock(indent) {
      const body = [];
      while (cursor < lines.length) {
        const item = lines[cursor];
        if (item.indent < indent) break;
        if (item.indent > indent) throw new PythonError('IndentationError', 'unexpected indent', item.line);
        if (/^(elif|else)\b/.test(item.text)) break;
        if (/^if\b/.test(item.text)) {
          body.push(parseIf(indent));
        } else if (/^(for|while|def)\b/.test(item.text)) {
          body.push(parseSuite(indent));
        } else {
          body.push({ type: 'simple', text: item.text, line: item.line });
          cursor++;
        }
      }
      return body;
    }

    function suiteHeader(item, kind) {
      const patterns = {
        for: /^for\s+([A-Za-z_]\w*)\s+in\s+(.+):$/,
        while: /^while\s+(.+):$/,
        def: /^def\s+([A-Za-z_]\w*)\s*\(([^)]*)\)\s*:$ /
      };
      let pattern = patterns[kind];
      if (kind === 'def') pattern = /^def\s+([A-Za-z_]\w*)\s*\(([^)]*)\)\s*:\s*$/;
      const match = item.text.match(pattern);
      if (!match) throw new PythonError('SyntaxError', `invalid ${kind} statement`, item.line);
      return match;
    }

    function consumeChild(parentIndent, lineNumber) {
      if (cursor >= lines.length || lines[cursor].indent <= parentIndent) throw new PythonError('IndentationError', 'expected an indented block', lineNumber);
      return parseBlock(lines[cursor].indent);
    }

    function parseSuite(indent) {
      const item = lines[cursor++];
      const kind = item.text.startsWith('for ') ? 'for' : item.text.startsWith('while ') ? 'while' : 'def';
      const match = suiteHeader(item, kind);
      const body = consumeChild(indent, item.line);
      if (kind === 'for') return { type: 'for', name: match[1], iterable: match[2], body, line: item.line };
      if (kind === 'while') return { type: 'while', condition: match[1], body, line: item.line };
      const params = match[2].trim() ? match[2].split(',').map(part => part.trim()) : [];
      if (params.some(param => !/^[A-Za-z_]\w*$/.test(param))) throw new PythonError('SyntaxError', 'function parameters must be simple names', item.line);
      return { type: 'def', name: match[1], params, body, line: item.line };
    }

    function parseIf(indent) {
      const first = lines[cursor++];
      const test = first.text.match(/^if\s+(.+):$/);
      if (!test) throw new PythonError('SyntaxError', 'invalid if statement', first.line);
      const branches = [{ condition: test[1], body: consumeChild(indent, first.line) }];
      let otherwise = [];
      while (cursor < lines.length && lines[cursor].indent === indent && /^(elif|else)\b/.test(lines[cursor].text)) {
        const item = lines[cursor++];
        if (item.text.startsWith('else')) {
          if (!/^else\s*:$/.test(item.text)) throw new PythonError('SyntaxError', 'invalid else statement', item.line);
          otherwise = consumeChild(indent, item.line);
          break;
        }
        const match = item.text.match(/^elif\s+(.+):$/);
        if (!match) throw new PythonError('SyntaxError', 'invalid elif statement', item.line);
        branches.push({ condition: match[1], body: consumeChild(indent, item.line) });
      }
      return { type: 'if', branches, otherwise, line: first.line };
    }

    const ast = parseBlock(0);
    if (cursor < lines.length) throw new PythonError('IndentationError', 'unexpected block marker', lines[cursor].line);
    return ast;
  }

  class ReturnSignal {
    constructor(value) { this.value = value; }
  }

  function run(source) {
    const output = [];
    const runtime = {
      steps: 0,
      env: { values: Object.create(null), parent: null },
      write(text, line) {
        output.push(text);
        if (output.join('\n').length > MAX_OUTPUT) throw new PythonError('RuntimeError', 'output limit exceeded', line);
      },
      truth(value) {
        if (value === null || value === false || value === 0 || value === '') return false;
        if (Array.isArray(value)) return value.length > 0;
        return true;
      },
      stringify(value) {
        if (value === null) return 'None';
        if (value === true) return 'True';
        if (value === false) return 'False';
        if (Array.isArray(value)) return `[${value.map(item => typeof item === 'string' ? `'${item}'` : this.stringify(item)).join(', ')}]`;
        if (value && typeof value === 'object' && !value.__method) return `{${Object.entries(value).map(([key, item]) => `'${key}': ${typeof item === 'string' ? `'${item}'` : this.stringify(item)}`).join(', ')}}`;
        return String(value);
      },
      lookup(name, env, line) {
        for (let scope = env; scope; scope = scope.parent) {
          if (Object.prototype.hasOwnProperty.call(scope.values, name)) return scope.values[name];
        }
        if (Object.prototype.hasOwnProperty.call(builtins, name)) return builtins[name];
        throw new PythonError('NameError', `name '${name}' is not defined`, line);
      },
      binary(op, a, b, line) {
        if (op === 'and') return this.truth(a) ? b : a;
        if (op === 'or') return this.truth(a) ? a : b;
        if (op === '==') return a === b;
        if (op === '!=') return a !== b;
        if (op === 'in') return Array.isArray(b) || typeof b === 'string' ? b.includes(a) : !!b && typeof b === 'object' && Object.prototype.hasOwnProperty.call(b, a);
        if (['<', '<=', '>', '>='].includes(op)) {
          if ((typeof a !== 'number' && typeof a !== 'string') || typeof a !== typeof b) throw new PythonError('TypeError', 'values cannot be compared', line);
          return op === '<' ? a < b : op === '<=' ? a <= b : op === '>' ? a > b : a >= b;
        }
        if (op === '+' && typeof a === 'string' && typeof b === 'string') return a + b;
        if (op === '+' && Array.isArray(a) && Array.isArray(b)) return a.concat(b);
        if (typeof a !== 'number' || typeof b !== 'number') throw new PythonError('TypeError', `unsupported operand types for ${op}`, line);
        if ((op === '/' || op === '//' || op === '%') && b === 0) throw new PythonError('ZeroDivisionError', 'division by zero', line);
        switch (op) {
          case '+': return a + b;
          case '-': return a - b;
          case '*': return a * b;
          case '/': return a / b;
          case '//': return Math.floor(a / b);
          case '%': return a % b;
          case '**': return a ** b;
          default: throw new PythonError('SyntaxError', `unsupported operator ${op}`, line);
        }
      },
      evaluate(text, env, line) {
        const parser = new ExpressionParser(tokenize(text, line), env, this);
        return parser.parse();
      },
      formatString(text, env, line) {
        return text.replace(/\{([^{}]+)\}/g, (_match, field) => {
          const formatted = field.match(/^(.+):\.([0-9]+)f$/);
          const value = this.evaluate(formatted ? formatted[1] : field, env, line);
          return formatted ? Number(value).toFixed(Number(formatted[2])) : this.stringify(value);
        });
      },
      call(value, args, env, line) {
        if (value && value.__method) {
          if (value.__method === 'append' && Array.isArray(value.__target)) {
            if (args.length !== 1) throw new PythonError('TypeError', 'append() takes exactly one argument', line);
            value.__target.push(args[0]);
            return null;
          }
          if (value.__method === 'lower' && typeof value.__target === 'string') return value.__target.toLowerCase();
          if (value.__method === 'upper' && typeof value.__target === 'string') return value.__target.toUpperCase();
          throw new PythonError('AttributeError', `unsupported method '${value.__method}'`, line);
        }
        if (value && value.__function) {
          if (args.length !== value.params.length) throw new PythonError('TypeError', `${value.name}() expected ${value.params.length} arguments`, line);
          const local = { values: Object.create(null), parent: value.closure };
          value.params.forEach((name, index) => { local.values[name] = args[index]; });
          try { this.executeBlock(value.body, local); } catch (error) { if (error instanceof ReturnSignal) return error.value; throw error; }
          return null;
        }
        if (typeof value !== 'function') throw new PythonError('TypeError', 'object is not callable', line);
        try { return value(args, this, line); }
        catch (error) { if (error instanceof PythonError) throw error; throw new PythonError('TypeError', error.message, line); }
      },
      assign(name, value, env) { env.values[name] = value; },
      executeBlock(body, env) {
        for (const statement of body) {
          this.steps++;
          if (this.steps > MAX_STEPS) throw new PythonError('RuntimeError', 'execution limit reached; check for an infinite loop', statement.line);
          this.execute(statement, env);
        }
      },
      execute(statement, env) {
        const line = statement.line;
        if (statement.type === 'if') {
          for (const branch of statement.branches) {
            if (this.truth(this.evaluate(branch.condition, env, line))) { this.executeBlock(branch.body, env); return; }
          }
          this.executeBlock(statement.otherwise, env);
          return;
        }
        if (statement.type === 'for') {
          const iterable = this.evaluate(statement.iterable, env, line);
          if (typeof iterable === 'number') throw new PythonError('TypeError', 'value is not iterable', line);
          const values = Array.isArray(iterable) || typeof iterable === 'string' ? [...iterable] : null;
          if (!values) throw new PythonError('TypeError', 'value is not iterable', line);
          if (values.length > MAX_LOOP) throw new PythonError('RuntimeError', 'loop is too large', line);
          for (const value of values) { env.values[statement.name] = value; this.executeBlock(statement.body, env); }
          return;
        }
        if (statement.type === 'while') {
          let count = 0;
          while (this.truth(this.evaluate(statement.condition, env, line))) {
            if (++count > MAX_LOOP) throw new PythonError('RuntimeError', 'loop limit reached; check the loop condition', line);
            this.executeBlock(statement.body, env);
          }
          return;
        }
        if (statement.type === 'def') {
          env.values[statement.name] = { __function: true, name: statement.name, params: statement.params, body: statement.body, closure: env };
          return;
        }
        const text = statement.text;
        if (text === 'pass') return;
        if (text.startsWith('return')) {
          const expression = text.slice(6).trim();
          throw new ReturnSignal(expression ? this.evaluate(expression, env, line) : null);
        }
        const assignment = text.match(/^([A-Za-z_]\w*)\s*(=|\+=|-=|\*=|\/=)\s*(.+)$/);
        if (assignment) {
          const [, name, op, rhs] = assignment;
          const value = this.evaluate(rhs, env, line);
          this.assign(name, op === '=' ? value : this.binary(op[0], this.lookup(name, env, line), value, line), env);
          return;
        }
        const itemAssignment = text.match(/^([A-Za-z_]\w*)\[([^\]]+)\]\s*=\s*(.+)$/);
        if (itemAssignment) {
          const target = this.lookup(itemAssignment[1], env, line);
          const key = this.evaluate(itemAssignment[2], env, line);
          if (!target || typeof target !== 'object') throw new PythonError('TypeError', 'item assignment requires a list or dictionary', line);
          target[key] = this.evaluate(itemAssignment[3], env, line);
          return;
        }
        this.evaluate(text, env, line);
      }
    };

    const builtins = {
      print: (args, rt, line) => { rt.write(args.map(value => rt.stringify(value)).join(' '), line); return null; },
      range: (args, _rt, line) => {
        if (args.length < 1 || args.length > 3 || args.some(value => !Number.isInteger(value))) throw new PythonError('TypeError', 'range() expects one to three whole-number arguments', line);
        const start = args.length === 1 ? 0 : args[0];
        const stop = args.length === 1 ? args[0] : args[1];
        const step = args.length === 3 ? args[2] : 1;
        if (step === 0) throw new PythonError('ValueError', 'range() arg 3 must not be zero', line);
        const values = [];
        for (let value = start; step > 0 ? value < stop : value > stop; value += step) {
          if (values.length >= MAX_LOOP) throw new PythonError('RuntimeError', 'range is too large', line);
          values.push(value);
        }
        return values;
      },
      len: (args, _rt, line) => {
        if (args.length !== 1 || !(typeof args[0] === 'string' || Array.isArray(args[0]) || (args[0] && typeof args[0] === 'object'))) throw new PythonError('TypeError', 'len() expects a string, list, or dictionary', line);
        return args[0].length ?? Object.keys(args[0]).length;
      },
      int: (args, _rt, line) => {
        if (args.length !== 1) throw new PythonError('TypeError', 'int() expects one argument', line);
        const value = Number.parseInt(args[0], 10);
        if (Number.isNaN(value)) throw new PythonError('ValueError', 'invalid literal for int()', line);
        return value;
      },
      float: (args, _rt, line) => {
        if (args.length !== 1) throw new PythonError('TypeError', 'float() expects one argument', line);
        const value = Number(args[0]);
        if (Number.isNaN(value)) throw new PythonError('ValueError', 'could not convert value to float', line);
        return value;
      },
      str: (args, rt, line) => { if (args.length !== 1) throw new PythonError('TypeError', 'str() expects one argument', line); return rt.stringify(args[0]); },
      abs: (args, _rt, line) => { if (args.length !== 1 || typeof args[0] !== 'number') throw new PythonError('TypeError', 'abs() expects one number', line); return Math.abs(args[0]); }
    };

    try {
      if (typeof source !== 'string' || source.length > 20000) throw new PythonError('RuntimeError', 'code is too large (maximum 20,000 characters)');
      const program = parseProgram(source);
      runtime.executeBlock(program, runtime.env);
      return { output: output.join('\n'), error: '' };
    } catch (error) {
      return { output: output.join('\n'), error: error instanceof Error ? error.message : 'RuntimeError: execution failed' };
    }
  }

  window.LoopwisePythonRuntime = Object.freeze({ run });
})();
