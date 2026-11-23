// Defesa em profundidade contra injeção NoSQL: o MongoDB trata chaves que
// começam com "$" como operadores e chaves com "." como caminhos. Os schemas
// Zod já rejeitam tipos inesperados; aqui garantimos que nada disso chegue ao
// Mongoose, inclusive em rotas sem validação.
const CHAVES_BLOQUEADAS = new Set(['__proto__', 'constructor', 'prototype']);

function limpar(valor) {
  if (Array.isArray(valor)) return valor.map(limpar);
  if (!valor || typeof valor !== 'object') return valor;

  const limpo = {};
  for (const [chave, item] of Object.entries(valor)) {
    if (chave.startsWith('$') || chave.includes('.')) continue;
    if (CHAVES_BLOQUEADAS.has(chave)) continue;
    limpo[chave] = limpar(item);
  }
  return limpo;
}

function sanitizarEntradas(req, _res, next) {
  if (req.body && typeof req.body === 'object') {
    req.body = limpar(req.body);
  }
  // `req.query` é somente leitura no Express 5 e o parser "simple" (configurado
  // em server.js) só produz strings/arrays, sem objetos aninhados.
  next();
}

module.exports = sanitizarEntradas;
module.exports.limpar = limpar;
