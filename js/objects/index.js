import { Nota, Esteira, Corda, Colisao } from './fontes.js';
import { Slider, Mola, Roleta, Termico, Gosma } from './moduladores.js';

export const TIPOS = { nota: Nota, esteira: Esteira, corda: Corda, colisao: Colisao, slider: Slider, mola: Mola, roleta: Roleta, termico: Termico, gosma: Gosma };

export const FAMILIAS = [
  { nome: 'soam', tipos: ['nota', 'esteira', 'corda', 'colisao'] },
  { nome: 'mexem', tipos: ['slider', 'mola', 'roleta', 'termico', 'gosma'] },
];

export function criar(dados) {
  const T = TIPOS[dados.tipo];
  return T ? new T(dados) : null;
}
