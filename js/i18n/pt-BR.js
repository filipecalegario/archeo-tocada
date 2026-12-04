// Português (Brasil). Missing keys fall back to English.

export default {
  // barra superior
  'bar.key': 'tom',
  'bar.tonic': 'Tônica',
  'bar.scale': 'Escala',
  'bar.tempo': 'andamento',
  'bar.tempoLabel': 'Andamento em batidas por minuto',
  'bar.language': 'Idioma',
  'bar.loop': 'laço',
  'bar.loop.title': 'Grava seus gestos na bancada e repete em laço',
  'bar.loop.titlePlaying': 'Clique para apagar o laço',
  'bar.loop.armed': 'toque algo',
  'bar.loop.recording': 'fechar laço',
  'bar.loop.playing': (n) => (n === 1 ? 'laço de 1 compasso' : `laço de ${n} compassos`),
  'bar.record': 'gravar',
  'bar.record.title': 'Grava o som da bancada e baixa o arquivo',
  'bar.record.stop': (s) => `parar ${s}s`,
  'bar.link': 'copiar link',
  'bar.link.title': 'Copia um link com esta bancada',
  'bar.help.title': 'Mostra anotações sobre cada objeto',
  'bar.scenes': 'Cenas: clique para guardar ou recuperar, segure para regravar',

  // cenas
  'scene.filled': (n) => `Cena ${n}: clique para voltar, segure para regravar`,
  'scene.empty': (n) => `Cena ${n} vazia: clique para guardar`,
  'scene.stored': (n) => `cena ${n} guardada`,
  'scene.recalled': (n) => `cena ${n}`,

  // regiões da página
  'workbench.label': 'Bancada de objetos sonoros',
  'drawer.label': 'Gaveta de objetos: arraste para a bancada',
  'drawer.drop': 'solte para guardar na gaveta',

  // avisos
  'message.woke': 'a bancada acordou',
  'message.returned': (name) => `${name} voltou para a gaveta`,
  'message.added': (name) => `${name} na bancada`,
  'message.noSpace': 'não há espaço na bancada',
  'message.noRecording': 'este navegador não grava áudio',
  'message.recordingSaved': 'gravação baixada',
  'message.linkCopied': 'link copiado: quem abrir recebe esta bancada',
  'message.linkInAddressBar': 'link pronto na barra de endereço',

  // texto desenhado na bancada
  'canvas.empty': 'a bancada está vazia: arraste objetos da gaveta',
  'canvas.wake': 'toque em qualquer lugar para acordar a bancada',
  'canvas.wakeNote': 'use fones ou caixas de som; o volume começa moderado',
  'help.source': 'fonte',
  'help.side': 'o lado onde o modulador encosta',
  'help.grip': 'cubo no canto: arraste para mover',

  // soldas entre modulador e fonte
  'link.volume': 'volume',
  'link.pitch': 'altura',
  'link.space': 'espaço',
  'link.brightness': 'brilho',

  // escalas
  'scale.major': 'maior',
  'scale.minor': 'menor',
  'scale.dorian': 'dórica',
  'scale.mixolydian': 'mixolídia',
  'scale.major pentatonic': 'pentatônica',
  'scale.minor pentatonic': 'menor pentatônica',
  'scale.whole tone': 'tons inteiros',

  // famílias da gaveta
  'family.sources': 'soam',
  'family.modulators': 'mexem',

  // objetos
  'object.note.name': 'nota',
  'object.note.hint': 'segure para soar, deslize para as vizinhas',
  'object.sequencer.name': 'esteira',
  'object.sequencer.hint': 'o botão liga no próximo tempo; toque na fita para pôr ou tirar peças, arraste para arranhar',
  'object.string.name': 'corda',
  'object.string.hint': 'puxe a corda e solte; deslize a ponte para dobrar a nota',
  'object.collision.name': 'colisão',
  'object.collision.hint': 'toque o vazio para criar triângulos, esfregue para agitar',
  'object.slider.name': 'slider',
  'object.slider.hint': 'arraste; o meio tem um ímã',
  'object.spring.name': 'mola',
  'object.spring.hint': 'puxe e solte: ela vibra sozinha',
  'object.wheel.name': 'roleta',
  'object.wheel.hint': 'gire e solte; o centro liga e desliga o atrito',
  'object.thermal.name': 'térmico',
  'object.thermal.hint': 'encoste e esquente; mexer o dedo esquenta mais',
  'object.goo.name': 'gosma',
  'object.goo.hint': 'estique em qualquer direção e solte',

  // popover
  'popover.sourceHelp': 'Encoste moduladores: em cima mudam o volume, embaixo a altura, à esquerda o espaço, à direita o brilho.',
  'popover.modulatorHelp': 'Encoste numa fonte: o lado onde ela encosta decide o efeito.',
  'popover.putAway': 'guardar na gaveta',

  // opções
  'option.timbre': 'timbre',
  'option.degree': 'grau da escala',
  'option.octave': 'oitava',
  'option.motion': 'movimento',
  'option.pieces': 'peças',
  'option.material': 'material',
  'option.medium': 'meio',
  'option.triangles': 'triângulos',
  'option.range': 'alcance na altura',
  'option.stiffness': 'rigidez',
  'option.damping': 'amortecimento',

  'octave.low': 'grave',
  'octave.middle': 'média',
  'octave.high': 'aguda',

  'timbre.tocada': 'tocada',
  'timbre.tocada.description': 'o sample original de 2014',
  'timbre.bell': 'sino',
  'timbre.bell.description': 'FM metálico',
  'timbre.pluck': 'corda',
  'timbre.pluck.description': 'corda dedilhada',
  'timbre.wind': 'sopro',
  'timbre.wind.description': 'sustenta enquanto segura',
  'timbre.drum': 'pele',
  'timbre.drum.description': 'percussão afinada',

  'action.play': 'tocar',
  'action.stop': 'parar',
  'action.reverse': 'inverter',
  'action.randomize': 'sortear',
  'action.clear': 'limpar',
  'action.shake': 'sacudir',
  'action.addOne': 'mais um',
  'action.removeOne': 'menos um',

  'material.nylon': 'nylon',
  'material.steel': 'aço',

  'medium.vacuum': 'vácuo',
  'medium.water': 'água',
  'medium.honey': 'mel',

  'range.vibrato': 'vibrato',
  'range.tone': 'um tom',
  'range.fifth': 'quinta',
  'range.octave': 'oitava',

  'stiffness.loose': 'frouxa',
  'stiffness.medium': 'média',
  'stiffness.stiff': 'dura',

  'damping.almostNone': 'quase nenhum',
  'damping.little': 'pouco',
  'damping.lot': 'muito',
};
