const mongoose = require('mongoose');

// Livro salvo (bookmark) do usuário. Independente das coleções (`listas`).
const salvoSchema = new mongoose.Schema({
  usuarioId: { type: mongoose.Schema.Types.ObjectId, ref: 'Usuario', required: true },
  livroId: { type: mongoose.Schema.Types.ObjectId, ref: 'Livro', required: true },
}, {
  timestamps: true,
});

// Impede salvar o mesmo livro duas vezes para o mesmo usuário.
salvoSchema.index({ usuarioId: 1, livroId: 1 }, { unique: true });

module.exports = mongoose.model('Salvo', salvoSchema);
