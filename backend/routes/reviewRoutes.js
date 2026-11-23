const express = require('express');
const Livro = require('../models/Livro');
const Review = require('../models/Review');
const { validarCorpo, reviewSchema, atualizarReviewSchema } = require('../schemas');

const router = express.Router();

function tratarErro(res, erro) {
  if (erro.name === 'CastError') {
    return res.status(400).json({ erro: 'id inválido.' });
  }
  res.status(500).json({ erro: erro.message });
}

// POST /reviews -> cria uma avaliação (nota + texto) de um livro
router.post('/', validarCorpo(reviewSchema), async (req, res) => {
  try {
    const { usuarioId, livroId, nota, texto } = req.body;

    const review = await Review.create({ usuarioId, livroId, nota, texto });
    res.status(201).json(review);
  } catch (erro) {
    res.status(500).json({ erro: erro.message });
  }
});

// GET /reviews/usuario/:usuarioId -> avaliações escritas pelo usuário
router.get('/usuario/:usuarioId', async (req, res) => {
  try {
    const reviews = await Review.find({ usuarioId: req.params.usuarioId })
      .populate('livroId', 'titulo capaUrl idExterno autor')
      .populate('usuarioId', 'nome username avatarUrl')
      .sort({ createdAt: -1 });
    res.json(reviews);
  } catch (erro) {
    res.status(500).json({ erro: erro.message });
  }
});

// GET /reviews/livro/externo/:idExterno -> reviews de um livro pelo id da fonte
// externa (devolve [] quando o livro ainda não foi cadastrado no banco).
router.get('/livro/externo/:idExterno', async (req, res) => {
  try {
    const livro = await Livro.findOne({ idExterno: req.params.idExterno });
    if (!livro) return res.json([]);

    const reviews = await Review.find({ livroId: livro._id })
      .populate('usuarioId', 'nome username avatarUrl')
      .sort({ createdAt: -1 });
    res.json(reviews);
  } catch (erro) {
    res.status(500).json({ erro: erro.message });
  }
});

// GET /reviews/livro/:livroId -> lista as reviews de um livro específico,
// já trazendo os dados do usuário que escreveu (via populate).
router.get('/livro/:livroId', async (req, res) => {
  try {
    const reviews = await Review.find({ livroId: req.params.livroId })
      .populate('usuarioId', 'nome username avatarUrl')
      .sort({ createdAt: -1 });
    res.json(reviews);
  } catch (erro) {
    res.status(500).json({ erro: erro.message });
  }
});

// PATCH /reviews/:id -> edita nota/texto da própria avaliação
router.patch('/:id', validarCorpo(atualizarReviewSchema), async (req, res) => {
  try {
    const { usuarioId, nota, texto } = req.body;

    const review = await Review.findById(req.params.id);
    if (!review) {
      return res.status(404).json({ erro: 'Avaliação não encontrada.' });
    }
    if (String(review.usuarioId) !== String(usuarioId)) {
      return res.status(403).json({ erro: 'Esta avaliação não pertence ao usuário.' });
    }

    if (nota !== undefined) review.nota = nota;
    if (texto !== undefined) review.texto = texto;
    await review.save();

    res.json(review);
  } catch (erro) {
    tratarErro(res, erro);
  }
});

// DELETE /reviews/:id?usuarioId=... -> remove a própria avaliação
router.delete('/:id', async (req, res) => {
  try {
    const review = await Review.findById(req.params.id);
    if (!review) {
      return res.status(404).json({ erro: 'Avaliação não encontrada.' });
    }
    if (String(review.usuarioId) !== String(req.query.usuarioId)) {
      return res.status(403).json({ erro: 'Esta avaliação não pertence ao usuário.' });
    }

    await review.deleteOne();
    res.status(204).end();
  } catch (erro) {
    tratarErro(res, erro);
  }
});

module.exports = router;
