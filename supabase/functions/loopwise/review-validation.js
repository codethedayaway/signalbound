const REQUIRED_TEXT_FIELDS = [
  'title', 'summary', 'body', 'code', 'explain', 'task', 'starter',
  'expected', 'hint', 'question', 'reflection'
];
const SUPPORTED_LANGUAGES = ['Python', 'JavaScript', 'GDScript'];
const SUPPORTED_DIFFICULTIES = ['Beginner', 'Intermediate', 'Advanced'];

function unbalancedDelimiters(source, language) {
  const stack = [];
  const pairs = { ')': '(', ']': '[', '}': '{' };
  let quote = '', escaped = false, lineComment = false, blockComment = false;
  for (let i = 0; i < source.length; i++) {
    const char = source[i], next = source[i + 1];
    if (lineComment) {
      if (char === '\n') lineComment = false;
      continue;
    }
    if (blockComment) {
      if (char === '*' && next === '/') { blockComment = false; i++; }
      continue;
    }
    if (quote) {
      if (escaped) { escaped = false; continue; }
      if (char === '\\') { escaped = true; continue; }
      if (char === quote) {
        if (quote.length === 3 && source.slice(i, i + 3) === quote) i += 2;
        quote = '';
      }
      continue;
    }
    if (language === 'Python' && char === '#') { lineComment = true; continue; }
    if (language !== 'Python' && char === '/' && next === '/') { lineComment = true; i++; continue; }
    if (language !== 'Python' && char === '/' && next === '*') { blockComment = true; i++; continue; }
    if (char === '"' || char === "'" || (language !== 'Python' && char === '`')) {
      quote = language === 'Python' && source.slice(i, i + 3) === char.repeat(3) ? char.repeat(3) : char;
      if (quote.length === 3) i += 2;
      continue;
    }
    if ('([{'.includes(char)) stack.push(char);
    else if (pairs[char] && stack.pop() !== pairs[char]) return true;
  }
  return !!quote || !!blockComment || stack.length > 0;
}

export function validateLessonStructure(content) {
  const issues = [];
  if (!content || typeof content !== 'object' || Array.isArray(content)) {
    return { issues: ['Lesson must be a JSON object.'], staticChecks: [] };
  }
  for (const field of REQUIRED_TEXT_FIELDS) {
    if (typeof content[field] !== 'string' || !content[field].trim()) issues.push(`${field} is required and must be text.`);
  }
  if (typeof content.lesson_id !== 'string' || !/^[a-zA-Z0-9._-]{1,100}$/.test(content.lesson_id)) issues.push('lesson_id must use only letters, numbers, dots, underscores, and hyphens (up to 100 characters).');
  if (!SUPPORTED_LANGUAGES.includes(content.language)) issues.push('language must be Python, JavaScript, or GDScript.');
  if (!SUPPORTED_DIFFICULTIES.includes(content.difficulty)) issues.push('difficulty must be Beginner, Intermediate, or Advanced.');
  if (!Number.isInteger(content.minutes) || content.minutes < 1 || content.minutes > 60) issues.push('minutes must be an integer from 1 to 60.');
  for (const field of ['topics', 'objectives']) {
    if (!Array.isArray(content[field]) || !content[field].length || content[field].some(item => typeof item !== 'string' || !item.trim())) {
      issues.push(`${field} must be a non-empty array of strings.`);
    }
  }
  if (!Array.isArray(content.options) || content.options.length !== 3 || content.options.some(item => typeof item !== 'string' || !item.trim())) {
    issues.push('options must contain exactly three non-empty strings.');
  } else if (new Set(content.options.map(item => item.trim().toLocaleLowerCase())).size !== 3) {
    issues.push('options must be distinct.');
  }
  if (!Number.isInteger(content.answer) || content.answer < 0 || content.answer > 2) issues.push('answer must be a zero-based integer index from 0 to 2.');
  let serialized = '';
  try { serialized = JSON.stringify(content); } catch { issues.push('Lesson content must be serializable JSON.'); }
  if (serialized.length > 16000) issues.push('Lesson content exceeds the 16,000-character review limit.');

  const staticChecks = [];
  for (const field of ['code', 'expected']) {
    const source = content[field];
    if (typeof source === 'string' && source.trim()) {
      const passed = !unbalancedDelimiters(source, content.language);
      staticChecks.push({ check: `${field}_delimiter_balance`, passed, note: passed ? 'Basic delimiter scan passed; this is not a syntax or runtime test.' : 'Unbalanced delimiters or an unfinished string/comment detected; this scan does not replace a language parser.' });
      if (!passed) issues.push(`${field} has unbalanced delimiters or an unfinished string/comment.`);
    }
  }
  return { issues, staticChecks };
}
