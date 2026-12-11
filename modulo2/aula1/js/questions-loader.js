// Carregamento e validação do banco de perguntas.
import { LEVELS } from './quiz.js';

const ID_PREFIX = { iniciante: 'ini-', intermediario: 'int-', avancado: 'ava-' };

/** Retorna a lista de erros de uma pergunta (vazia se válida). */
export function validateQuestion(q) {
  const errors = [];
  if (!q || typeof q !== 'object') return ['pergunta não é um objeto'];

  const label = typeof q.id === 'string' ? q.id : '(sem id)';
  const isText = (v) => typeof v === 'string' && v.trim().length > 0;

  if (!LEVELS.includes(q.level)) {
    errors.push(`${label}: level inválido (${q.level})`);
  }
  if (!isText(q.id) || !/^(ini|int|ava)-\d{3}$/.test(q.id)) {
    errors.push(`${label}: id deve seguir o formato ini-/int-/ava- + 3 dígitos`);
  } else if (LEVELS.includes(q.level) && !q.id.startsWith(ID_PREFIX[q.level])) {
    errors.push(`${label}: prefixo do id não corresponde ao nível ${q.level}`);
  }
  if (!isText(q.statement)) {
    errors.push(`${label}: statement ausente`);
  } else if (q.statement.length < 20 || q.statement.length > 220) {
    errors.push(`${label}: statement deve ter entre 20 e 220 caracteres (tem ${q.statement.length})`);
  }
  if (typeof q.answer !== 'boolean') {
    errors.push(`${label}: answer deve ser booleano`);
  }
  if (!isText(q.explanation)) {
    errors.push(`${label}: explanation ausente`);
  }
  if (!isText(q.reference) || !q.reference.startsWith('https://')) {
    errors.push(`${label}: reference deve ser uma URL https://`);
  }
  if (!isText(q.topic)) {
    errors.push(`${label}: topic ausente`);
  }
  return errors;
}

/** Busca e valida o JSON; lança erro com mensagem amigável em PT-BR. */
export async function loadQuestions(url = 'data/questions.json') {
  let data;
  try {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    data = await response.json();
  } catch (cause) {
    const error = new Error(
      'Não foi possível carregar as perguntas. Se você abriu o arquivo direto do disco (file://), ' +
        'rode um servidor local na pasta do projeto com "python -m http.server 8000" e acesse http://localhost:8000.',
    );
    error.cause = cause;
    throw error;
  }

  const questions = Array.isArray(data?.questions) ? data.questions : [];
  const valid = [];
  for (const q of questions) {
    const errors = validateQuestion(q);
    if (errors.length > 0) console.warn('Pergunta ignorada:', errors.join('; '));
    else valid.push(q);
  }
  if (valid.length === 0) {
    throw new Error('O banco de perguntas está vazio ou inválido. Verifique o arquivo data/questions.json.');
  }
  return valid;
}
