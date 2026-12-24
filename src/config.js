// ============================================================================
//  PERSONALIZED CHRISTMAS GIFT FOR BELA (Isabela La Sangre)
//  Edit names, message, photos, and audio right here anytime.
// ============================================================================

export const CONFIG = {
  // Names shown in the prelude, tree dedication, envelope, and letter
  recipientName: "Bela",
  fullName: "Isabela La Sangre",
  senderName: "Your Baby",

  // Shimmering ASCII message typed beneath the tree on the beat drop
  bannerMessage: "M E R R Y   C H R I S T M A S   B E L A",
  dateLabel: "December 25, 2026",

  // Toggle the scrolling Python code panel beneath the tree (matches the video)
  showCodePanel: true,

  // Audio settings: synced to "All I Want for Christmas Is You"
  // Starts at 39.4s ("All I want for Christmas... is... YOU!") and loops chorus at 56.8s
  audio: {
    mp3Path: "./assets/audio/song.mp3",
    startOffset: 39.4,
    loopStart: 56.8,
    volume: 0.78,
    enableMusicBoxFallback: true,
    enableSfx: true,
  },

  // Our 6 Polaroid memories shown in Act II
  photos: [
    {
      src: "./assets/photos/memory-1.jpg",
      focalPoint: "25% 26%",
    },
    {
      src: "./assets/photos/memory-2.jpg",
      focalPoint: "50% 42%",
    },
    {
      src: "./assets/photos/memory-3.jpg",
      focalPoint: "48% 38%",
    },
    {
      src: "./assets/photos/memory-4.jpg",
      focalPoint: "50% 35%",
    },
    {
      src: "./assets/photos/memory-5.jpg",
      focalPoint: "50% 45%",
    },
    {
      src: "./assets/photos/memory-6.jpg",
      focalPoint: "50% 42%",
    },
  ],

  // Wax-sealed crimson envelope styling (Act III)
  envelope: {
    stampText: "DEC 25 · 2026",
    sealMonogram: "♥",
    toLabel: "For Bela",
    fromLabel: "Isabela La Sangre",
  },

  // Heartfelt letter inside the envelope (Act IV) - simple words, zero em-dashes
  letter: {
    heading: "Christmas 2026",
    salutation: "Merry Christmas, Bela!",
    paragraphs: [
      "Merry Christmas, babyyy!! This is already our second Christmas together, and our very first one as boyfriend and girlfriend. It still makes me so happy every time I think about it.",
      "I am really thankful that you came into my life. Because of you, nagkaron ako ng lakas ng loob na mag try ng bagong things and step out of my comfort zone. I always choose to be better every day, for myself and of course for you, Bela.",
      "Sorry kung minsan parang lagi akong busy at kulang yung time ko. I promise you, lahat ng ginagawa ko ngayon ay para sa future natin, baby. Gusto ko lang maging ready at mabigay sayo lahat ng deserve mo.",
      "Thank you for staying patient, for always supporting me, and for loving me the way you do. Sana marami pa tayong Christmas na magkasama. I love you so much, Bela, always and forever.",
    ],
    closing: "Always yours,",
    signature: "Your Baby",
    postscript: "P.S. Tap the little heart below whenever you miss me. ♥",
  },
};
