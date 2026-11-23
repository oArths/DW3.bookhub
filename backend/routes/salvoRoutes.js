const express = require('express');
const Livro = require('../models/Livro');
const Salvo = require('../models/Salvo');
const { validarCorpo, salvoSchema } = require('../schemas');

const router = express.Router();

function tratarErro(res, erro) {
  if (erro.name === 'CastError') {
    return res.status(400).json({ erro: 'id inválido.' });
  }
  res.status(500).json({ erro: erro.message });
}

const CAMPOS_LIVRO = 'titulo capaUrl idExterno autor';

// GET /salvos/usuario/:usuarioId -> livros salvos do usuário
router.get('/usuario/:usuarioId', async (req, res) => {
  try {
    const salvos = await Salvo.find({ usuarioId: req.params.usuarioId })
      .populate('livroId', CAMPOS_LIVRO)
      .sort({ createdAt: -1 });
    res.json(salvos);
  } catch (erro) {
    tratarErro(res, erro);
  }
});

// POST /salvos -> salva um livro (idempotente)
router.post('/', validarCorpo(salvoSchema), async (req, res) => {
  try {
    const { usuarioId, livroId } = req.body;

    const livro = await Livro.findById(livroId);
    if (!livro) {
      return res.status(404).json({ erro: 'Livro não encontrado.' });
    }

    const salvo = await Salvo.findOneAndUpdate(
      { usuarioId, livroId },
      { $setOnInsert: { usuarioId, livroId } },
      { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true }
    ).populate('livroId', CAMPOS_LIVRO);

    res.status(201).json(salvo);
  } catch (erro) {
    // Duas requisições simultâneas podem esbarrar no índice único.
    if (erro.code === 11000) {
      return res.status(409).json({ erro: 'Livro já está salvo.' });
    }
    tratarErro(res, erro);
  }
});

// DELETE /salvos/:usuarioId/:livroId -> remove o livro dos salvos
router.delete('/:usuarioId/:livroId', async (req, res) => {
  try {
    const salvo = await Salvo.findOneAndDelete({
      usuarioId: req.params.usuarioId,
      livroId: req.params.livroId,
    });
    if (!salvo) {
      return res.status(404).json({ erro: 'Livro não está salvo.' });
    }
    res.status(204).end();
  } catch (erro) {
    tratarErro(res, erro);
  }
});

module.exports = router;
