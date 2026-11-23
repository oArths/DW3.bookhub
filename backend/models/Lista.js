const mongoose = require('mongoose');

const listaSchema = new mongoose.Schema({
  usuarioId: { type: mongoose.Schema.Types.ObjectId, ref: 'Usuario', required: true },
  nome: { type: String, required: true },
  descricao: { type: String, default: '' },
  // Os livros da lista ficam em `listalivros`, não em um array aqui.
}, {
  timestamps: true,
});

module.exports = mongoose.model('Lista', listaSchema);
