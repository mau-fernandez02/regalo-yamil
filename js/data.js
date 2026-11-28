window.YamiGame = window.YamiGame || {};

window.YamiGame.MAIN_CARD = {
  photo: "assets/photos/todos.jpeg",
  title: "¡Feliz Cumpleaños, Campeón!",
  from: "Un regalo especial de parte de Esther y Mauri",
  verseText:
    "«Te dé conforme al deseo de tu corazón, y cumpla todo tu consejo.»",
  verseRef: "Salmos 20:4",
  intro:
    "Explora el castillo, supera las 5 pruebas mágicas y desbloquea los 11 recuerdos."
};

window.YamiGame.FINAL_BLESSING = {
  title: "¡Misión Cumplida, Mago del Rock!",
  subtitle: "Has desbloqueado todos los recuerdos del Gran Salón",
  message: [
    "¡Esperamos que lo pases súper bonito en tu cumpleaños, rodeado de buena música, risas y momentos inolvidables!",
    "Gracias por tu amistad tan genuina, por tu buena vibra y por cada momento compartido. ¡Que nunca falte la magia ni el buen rock en tu vida!",
    "Te mandamos un fuerte abrazo y pedimos que la bendición de Dios ilumine y guarde siempre cada uno de tus pasos, sueños y proyectos."
  ],
  from: "Con mucho cariño, Esther y Mauri",
  verseText:
    "«Jehová te bendiga, y te guarde; Jehová haga resplandecer su rostro sobre ti, y tenga de ti misericordia.»",
  verseRef: "Números 6:24-25"
};

window.YamiGame.ROOMS = [
  {
    id: "quidditch",
    name: "Torre de Quidditch",
    shortName: "Quidditch",
    icon: "🧹",
    accent: "#fbbf24",
    color: "#b91c1c",
    x: 170,
    y: 120,
    description: "Vuela en escoba, esquiva Bludgers y atrapa Snitches y guitarras.",
    rewardIds: [1, 2, 3]
  },
  {
    id: "duels",
    name: "Sala de Duelos Rock",
    shortName: "Duelo Rock",
    icon: "🎸",
    accent: "#38bdf8",
    color: "#6d28d9",
    x: 610,
    y: 120,
    description: "Toca las runas al ritmo exacto para lanzar acordes de poder.",
    rewardIds: [4, 5]
  },
  {
    id: "library",
    name: "Biblioteca del Pensadero",
    shortName: "Biblioteca",
    icon: "📖",
    accent: "#c084fc",
    color: "#0f766e",
    x: 170,
    y: 335,
    description: "Encuentra los 8 pares ocultos entre reliquias mágicas y rock.",
    rewardIds: [6, 7]
  },
  {
    id: "stage",
    name: "Patio de Pociones & Amplis",
    shortName: "Escenario",
    icon: "⚡",
    accent: "#4ade80",
    color: "#be123c",
    x: 610,
    y: 335,
    description: "Atrapa estrellas, guitarras y tortas; esquiva las calaveras.",
    rewardIds: [8, 9]
  },
  {
    id: "express",
    name: "Expreso Hogwarts Rock",
    shortName: "Expreso",
    icon: "🚂",
    accent: "#fb923c",
    color: "#1d4ed8",
    x: 390,
    y: 382,
    description: "Cambia de riel a toda velocidad, recoge rayos y esquiva barreras.",
    rewardIds: [10, 11]
  }
];

window.YamiGame.PHOTOS = [
  {
    id: 1,
    src: "assets/photos/foto-01.jpeg",
    title: "Escena Épica de Teatro & Sonido",
    tag: "Torre de Quidditch",
    caption: "Siempre listo en cabina y en escena con la mejor actitud."
  },
  {
    id: 2,
    src: "assets/photos/foto-02.jpeg",
    title: "Detrás de Escena",
    tag: "Torre de Quidditch",
    caption: "Momentos espontáneos y risas antes de que comience el show."
  },
  {
    id: 3,
    src: "assets/photos/foto-03.jpeg",
    title: "Elegancia en el Gran Salón",
    tag: "Torre de Quidditch",
    caption: "De gala y con toda la facha digna de una noche inolvidable."
  },
  {
    id: 4,
    src: "assets/photos/foto-04.jpeg",
    title: "Luz de Tarde & Buena Vibra",
    tag: "Sala de Duelos Rock",
    caption: "Un retrato bajo el sol con esa sonrisa tranquila de siempre."
  },
  {
    id: 5,
    src: "assets/photos/foto-05.jpeg",
    title: "¡Hora de la Torta!",
    tag: "Sala de Duelos Rock",
    caption: "Que nunca falte un buen pastel y motivos para celebrar la vida."
  },
  {
    id: 6,
    src: "assets/photos/foto-06.jpeg",
    title: "Descanso del Guerrero Rockero",
    tag: "Biblioteca del Pensadero",
    caption: "Hasta durmiendo en el piso después de la jornada hay estilo."
  },
  {
    id: 7,
    src: "assets/photos/foto-07.jpeg",
    title: "Caminata Nocturna por Hogsmeade",
    tag: "Biblioteca del Pensadero",
    caption: "Bufanda al cuello, noche fresca y mil historias por delante."
  },
  {
    id: 8,
    src: "assets/photos/foto-08.jpeg",
    title: "Cosplay Legendario",
    tag: "Patio de Pociones & Amplis",
    caption: "De estreno en el cine con toda la energía de un verdadero crack."
  },
  {
    id: 9,
    src: "assets/photos/foto-09.jpeg",
    title: "Bajo el Túnel de Luces",
    tag: "Patio de Pociones & Amplis",
    caption: "Luces brillantes en la noche, como los mejores recuerdos."
  },
  {
    id: 10,
    src: "assets/photos/foto-10.jpeg",
    title: "Fe, Amistad y Alegría",
    tag: "Expreso Hogwarts Rock",
    caption: "Un recuerdo precioso rodeado de fe, cariño y buenos amigos."
  },
  {
    id: 11,
    src: "assets/photos/foto-11.jpeg",
    title: "¡Puro Rock & Rhapsody!",
    tag: "Expreso Hogwarts Rock",
    caption: "Melena al viento, polera de Rhapsody y el alma 100% rockera."
  }
];
