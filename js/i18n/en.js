// English. This is also the fallback for any key another language lacks.

export default {
  // top bar
  'bar.key': 'key',
  'bar.tonic': 'Tonic',
  'bar.scale': 'Scale',
  'bar.tempo': 'tempo',
  'bar.tempoLabel': 'Tempo in beats per minute',
  'bar.language': 'Language',
  'bar.loop': 'loop',
  'bar.loop.title': 'Records your gestures on the workbench and repeats them in a loop',
  'bar.loop.titlePlaying': 'Click to erase the loop',
  'bar.loop.armed': 'touch something',
  'bar.loop.recording': 'close loop',
  'bar.loop.playing': (n) => (n === 1 ? '1 bar loop' : `${n} bar loop`),
  'bar.record': 'record',
  'bar.record.title': 'Records the sound of the workbench and downloads the file',
  'bar.record.stop': (s) => `stop ${s}s`,
  'bar.link': 'copy link',
  'bar.link.title': 'Copies a link to this workbench',
  'bar.help.title': 'Shows notes about each object',
  'bar.scenes': 'Scenes: click to store or recall, hold to overwrite',

  // scenes
  'scene.filled': (n) => `Scene ${n}: click to go back, hold to overwrite`,
  'scene.empty': (n) => `Scene ${n} is empty: click to store`,
  'scene.stored': (n) => `scene ${n} stored`,
  'scene.recalled': (n) => `scene ${n}`,

  // page regions
  'workbench.label': 'Workbench of sound objects',
  'drawer.label': 'Object drawer: drag onto the workbench',
  'drawer.drop': 'drop to put it back in the drawer',

  // messages
  'message.woke': 'the workbench woke up',
  'message.returned': (name) => `${name} went back to the drawer`,
  'message.added': (name) => `${name} on the workbench`,
  'message.noSpace': 'there is no room on the workbench',
  'message.noRecording': 'this browser cannot record audio',
  'message.recordingSaved': 'recording downloaded',
  'message.linkCopied': 'link copied: whoever opens it gets this workbench',
  'message.linkInAddressBar': 'link ready in the address bar',

  // text drawn on the workbench
  'canvas.empty': 'the workbench is empty: drag objects from the drawer',
  'canvas.wake': 'touch anywhere to wake the workbench',
  'canvas.wakeNote': 'use headphones or speakers; the volume starts moderate',
  'help.source': 'source',
  'help.side': 'where the modulator touches',
  'help.grip': 'corner cube: drag to move',

  // links between a modulator and a source
  'link.volume': 'volume',
  'link.pitch': 'pitch',
  'link.space': 'space',
  'link.brightness': 'brightness',

  // scales
  'scale.major': 'major',
  'scale.minor': 'minor',
  'scale.dorian': 'dorian',
  'scale.mixolydian': 'mixolydian',
  'scale.major pentatonic': 'major pentatonic',
  'scale.minor pentatonic': 'minor pentatonic',
  'scale.whole tone': 'whole tone',

  // drawer families
  'family.sources': 'sound',
  'family.modulators': 'move',

  // objects
  'object.note.name': 'note',
  'object.note.hint': 'hold to sound, slide to the neighbors',
  'object.sequencer.name': 'sequencer',
  'object.sequencer.hint': 'the button starts it on the next beat; tap the belt to add or remove pieces, drag to scratch',
  'object.string.name': 'string',
  'object.string.hint': 'pull the string and let go; slide the bridge to bend the note',
  'object.collision.name': 'collision',
  'object.collision.hint': 'tap the empty space to make triangles, rub to stir them',
  'object.slider.name': 'slider',
  'object.slider.hint': 'drag it; the middle is magnetic',
  'object.spring.name': 'spring',
  'object.spring.hint': 'pull and let go: it keeps vibrating',
  'object.wheel.name': 'wheel',
  'object.wheel.hint': 'spin and let go; the center turns friction on and off',
  'object.thermal.name': 'thermal',
  'object.thermal.hint': 'touch to heat it; moving the finger heats it faster',
  'object.goo.name': 'goo',
  'object.goo.hint': 'stretch it in any direction and let go',

  // popover
  'popover.sourceHelp': 'Put modulators against it: on top they change volume, below the pitch, on the left the space, on the right the brightness.',
  'popover.modulatorHelp': 'Put it against a source: the side where it touches decides the effect.',
  'popover.putAway': 'put back in the drawer',

  // options
  'option.timbre': 'timbre',
  'option.degree': 'scale degree',
  'option.octave': 'octave',
  'option.motion': 'motion',
  'option.pieces': 'pieces',
  'option.material': 'material',
  'option.medium': 'medium',
  'option.triangles': 'triangles',
  'option.range': 'pitch range',
  'option.stiffness': 'stiffness',
  'option.damping': 'damping',

  'octave.low': 'low',
  'octave.middle': 'middle',
  'octave.high': 'high',

  'timbre.tocada': 'tocada',
  'timbre.tocada.description': 'the original 2014 sample',
  'timbre.bell': 'bell',
  'timbre.bell.description': 'metallic FM',
  'timbre.pluck': 'pluck',
  'timbre.pluck.description': 'plucked string',
  'timbre.wind': 'wind',
  'timbre.wind.description': 'sustains while held',
  'timbre.drum': 'drum',
  'timbre.drum.description': 'pitched percussion',

  'action.play': 'play',
  'action.stop': 'stop',
  'action.reverse': 'reverse',
  'action.randomize': 'randomize',
  'action.clear': 'clear',
  'action.shake': 'shake',
  'action.addOne': 'one more',
  'action.removeOne': 'one less',

  'material.nylon': 'nylon',
  'material.steel': 'steel',

  'medium.vacuum': 'vacuum',
  'medium.water': 'water',
  'medium.honey': 'honey',

  'range.vibrato': 'vibrato',
  'range.tone': 'whole tone',
  'range.fifth': 'fifth',
  'range.octave': 'octave',

  'stiffness.loose': 'loose',
  'stiffness.medium': 'medium',
  'stiffness.stiff': 'stiff',

  'damping.almostNone': 'almost none',
  'damping.little': 'a little',
  'damping.lot': 'a lot',
};
