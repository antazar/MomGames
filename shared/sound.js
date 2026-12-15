// Музыка и звуки для всех игр. Всё звучит прямо в телефоне (Web Audio), без звуковых файлов:
// поэтому работает без интернета и ничего не скачивает.
//
// Подключение в игре:  Sound.init("bolts");   Sound.play("nutLand", { slot: 2 });   Sound.win();

const Sound = (() => {

  // ---------- Ноты ----------

  const STEP = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  function midi(name) {
    const [, l, acc, oct] = /^([A-G])([#b]?)(\d)$/.exec(name);
    return STEP[l] + (acc === "#" ? 1 : acc === "b" ? -1 : 0) + 12 * (+oct + 1);
  }
  const hz = (m) => 440 * 2 ** ((m - 69) / 12);

  // ---------- Мелодии (сочинены для этих игр) ----------
  //
  // Раздел: chords — аккорд на каждый такт (или два аккорда через «/»), снизу вверх;
  // melody — такты через «|», нота:длительность в долях, «-» — пауза.
  // form — порядок разделов; после последнего всё начинается сначала.

  const TUNES = {
    // «Найди слова»: вальс музыкальной шкатулки, соль мажор.
    wordsearch: {
      bpm: 92, beats: 3, lead: "musicBox", leadVol: 0.5, comp: "musicBox", compVol: 0.17, pad: 0.035,
      // номер звука аккорда на каждую восьмую; null — пауза
      pattern: [[0, null, 1, null, 2, null], [0, null, 2, 3, 2, null]],
      form: "i A A2 B A2 j B2 A2",
      sections: {
        i: { chords: ["G3 D4 G4 B4", "E3 B3 G4 B4", "C4 E4 G4 C5", "D4 F#4 A4 D5"], melody: "" },
        A: {
          chords: ["G3 D4 G4 B4", "E3 B3 G4 B4", "C4 E4 G4 C5", "D4 F#4 A4 D5", "G3 D4 G4 B4", "E3 B3 G4 B4", "D4 F#4 A4 C5", "G3 D4 G4 B4"],
          melody: "B4:2 D5:1 | G5:2 F#5:1 | E5:1 G5:1 E5:1 | D5:3 | B4:1 D5:1 G5:1 | B5:2 G5:1 | A5:1.5 G5:.5 F#5:1 | G5:3",
        },
        A2: {
          chords: ["G3 D4 G4 B4", "E3 B3 G4 B4", "C4 E4 G4 C5", "D4 F#4 A4 D5", "G3 D4 G4 B4", "C4 E4 G4 C5", "D4 F#4 A4 C5", "G3 D4 G4 B4"],
          melody: "B5:2 G5:1 | E5:1 F#5:1 G5:1 | E5:2 C5:1 | D5:2 -:1 | D5:1 G5:1 B5:1 | C6:1.5 B5:.5 G5:1 | F#5:1 A5:1 F#5:1 | G5:3",
        },
        B: {
          chords: ["C4 E4 G4 C5", "G3 D4 G4 B4", "A3 E4 A4 C5", "E3 B3 G4 B4", "C4 E4 G4 C5", "G3 D4 G4 B4", "A3 E4 A4 C5", "D4 F#4 A4 D5"],
          melody: "E5:1 C5:1 E5:1 | D5:2 B4:1 | C5:1 A4:1 C5:1 | B4:3 | E5:1 G5:1 C6:1 | B5:2 D5:1 | C6:1 B5:1 A5:1 | A5:2 F#5:1",
        },
        B2: {
          chords: ["C4 E4 G4 C5", "G3 D4 G4 B4", "A3 E4 A4 C5", "E3 B3 G4 B4", "C4 E4 G4 C5", "G3 D4 G4 B4", "A3 E4 A4 C5", "D4 F#4 A4 D5"],
          melody: "G5:2 E5:1 | D5:1 G5:2 | E5:1 C5:1 A4:1 | B4:2 -:1 | C5:1 E5:1 G5:1 | B5:3 | A5:1 C6:1 A5:1 | F#5:2 D5:1",
        },
        j: { chords: ["E3 B3 G4 B4", "C4 E4 G4 C5", "A3 E4 A4 C5", "D4 F#4 A4 D5"], melody: "-:3 | G5:1 E5:2 | -:3 | F#5:1 D5:2" },
      },
    },

    // «Слова из слова»: спокойное мягкое пианино, фа мажор.
    slova: {
      bpm: 70, beats: 4, lead: "piano", leadVol: 0.42, comp: "piano", compVol: 0.15, pad: 0.03,
      pattern: [[0, 1, 2, 3, 2, 1, 2, 1], [0, 1, 2, 3, null, 2, 1, null]],
      form: "i A B A2 j B2 A2",
      sections: {
        i: { chords: ["F3 C4 F4 A4", "Bb3 D4 F4 A4", "F3 C4 F4 A4", "Bb3 D4 F4 A4"], melody: "-:4 | -:4 | -:4 | -:2 F5:1 G5:1" },
        A: {
          chords: ["F3 C4 F4 A4", "E3 C4 G4 C5", "D3 A3 F4 C5", "Bb3 D4 F4 A4", "A3 C4 F4 A4", "Bb3 D4 F4 Bb4", "G3 D4 F4 Bb4/C4 E4 G4 Bb4", "F3 C4 F4 A4"],
          melody: "A4:1.5 C5:.5 F5:2 | E5:1.5 D5:.5 C5:2 | D5:1 F5:1 A5:1.5 G5:.5 | F5:3 D5:1 | C5:1.5 D5:.5 F5:1 A5:1 | G5:1.5 F5:.5 D5:2 | D5:1 F5:1 E5:1 G5:1 | F5:4",
        },
        A2: {
          chords: ["F3 C4 F4 A4", "E3 C4 G4 C5", "D3 A3 F4 C5", "Bb3 D4 F4 A4", "A3 C4 F4 A4", "Bb3 D4 F4 Bb4", "G3 D4 F4 Bb4/C4 E4 G4 Bb4", "F3 C4 F4 A4"],
          melody: "C5:1 F5:1 A5:2 | G5:1.5 E5:.5 C5:2 | F5:1.5 E5:.5 D5:2 | D5:1 F5:1 A5:2 | C6:1.5 A5:.5 F5:2 | D5:1 F5:1 G5:2 | Bb5:1 G5:1 E5:1 G5:1 | F5:3 -:1",
        },
        B: {
          chords: ["D3 A3 F4 A4", "A3 C4 E4 A4", "Bb3 D4 F4 Bb4", "F3 C4 F4 A4", "G3 D4 G4 Bb4", "A3 C4 E4 A4", "Bb3 D4 F4 Bb4", "C4 E4 G4 C5"],
          melody: "F5:2 E5:1 D5:1 | E5:1.5 C5:.5 A4:2 | D5:1 F5:1 Bb5:2 | A5:3 G5:1 | Bb5:1.5 A5:.5 G5:1 D5:1 | C5:1 E5:1 A5:2 | G5:1 F5:1 D5:1 F5:1 | E5:3 -:1",
        },
        B2: {
          chords: ["D3 A3 F4 A4", "A3 C4 E4 A4", "Bb3 D4 F4 Bb4", "F3 C4 F4 A4", "G3 D4 G4 Bb4", "A3 C4 E4 A4", "Bb3 D4 F4 Bb4", "C4 E4 G4 C5"],
          melody: "A5:2 F5:2 | E5:1 A5:1 C5:2 | F5:1.5 D5:.5 Bb4:2 | C5:2 F5:2 | D5:1 G5:1 Bb5:2 | A5:2 E5:2 | F5:1 D5:1 F5:1 G5:1 | G5:2 E5:1 -:1",
        },
        j: { chords: ["Bb3 D4 F4 A4", "F3 C4 F4 A4", "Bb3 D4 F4 A4", "C4 E4 G4 C5"], melody: "-:2 F5:1 A5:1 | C6:3 -:1 | -:2 D5:1 F5:1 | E5:2 G5:2" },
      },
    },

    // «Гайки и болты»: лёгкая маримба, ре мажор. Звуки гаек настроены в той же тональности.
    bolts: {
      bpm: 94, beats: 4, lead: "marimba", leadVol: 0.5, comp: "marimba", compVol: 0.22, pad: 0.04,
      pattern: [[0, null, null, 1, 2, null, 3, null], [0, null, 2, null, 1, null, 3, 2]],
      form: "i A A2 B A2 j B2 A2",
      sections: {
        i: { chords: ["D3 A3 D4 F#4", "G3 B3 D4 G4", "D3 A3 D4 F#4", "G3 B3 D4 G4/A3 C#4 E4 A4"], melody: "" },
        A: {
          chords: ["D3 A3 D4 F#4", "B3 D4 F#4 B4", "G3 B3 D4 G4", "A3 C#4 E4 A4", "D3 A3 D4 F#4", "B3 D4 F#4 B4", "G3 B3 D4 G4/A3 C#4 E4 A4", "D3 A3 D4 F#4"],
          melody: "F#5:.5 A5:.5 -:.5 F#5:.5 D5:1 E5:1 | F#5:1.5 D5:.5 B4:2 | B4:.5 D5:.5 -:.5 G5:.5 F#5:1 D5:1 | E5:3 -:1 | F#5:.5 A5:.5 -:.5 F#5:.5 A5:1 B5:1 | A5:1.5 F#5:.5 D5:2 | G5:.5 F#5:.5 D5:1 E5:.5 F#5:.5 E5:1 | D5:3 -:1",
        },
        A2: {
          chords: ["D3 A3 D4 F#4", "B3 D4 F#4 B4", "G3 B3 D4 G4", "A3 C#4 E4 A4", "D3 A3 D4 F#4", "B3 D4 F#4 B4", "G3 B3 D4 G4/A3 C#4 E4 A4", "D3 A3 D4 F#4"],
          melody: "A5:1 F#5:.5 A5:.5 -:1 D5:1 | F#5:.5 E5:.5 D5:1 B4:2 | D5:.5 G5:.5 -:.5 B5:.5 A5:1 G5:1 | A5:2 E5:1 -:1 | F#5:1 A5:.5 F#5:.5 -:1 D5:1 | B4:.5 D5:.5 F#5:1 D5:2 | B5:.5 A5:.5 G5:1 E5:.5 F#5:.5 C#5:1 | D5:3 -:1",
        },
        B: {
          chords: ["G3 B3 D4 G4", "D3 A3 D4 F#4", "E3 B3 E4 G4", "B3 D4 F#4 B4", "G3 B3 D4 G4", "D3 A3 D4 F#4", "E3 B3 E4 G4", "A3 C#4 E4 A4"],
          melody: "B5:1 A5:.5 G5:.5 D5:2 | A5:1 F#5:.5 E5:.5 D5:2 | G5:.5 F#5:.5 E5:1 B4:1 E5:1 | F#5:3 -:1 | B5:.5 B5:.5 A5:.5 G5:.5 B5:2 | A5:1 F#5:1 A5:2 | G5:1 E5:.5 F#5:.5 G5:1 B5:1 | A5:2 E5:1 -:1",
        },
        B2: {
          chords: ["G3 B3 D4 G4", "D3 A3 D4 F#4", "E3 B3 E4 G4", "B3 D4 F#4 B4", "G3 B3 D4 G4", "D3 A3 D4 F#4", "E3 B3 E4 G4", "A3 C#4 E4 A4"],
          melody: "D5:.5 G5:.5 B5:1 -:1 G5:1 | F#5:.5 A5:.5 F#5:1 D5:2 | E5:.5 G5:.5 -:.5 E5:.5 B4:2 | D5:2 F#5:1 -:1 | G5:1 B5:1 D5:1 G5:1 | F#5:1.5 E5:.5 D5:2 | B4:.5 E5:.5 G5:1 E5:2 | E5:1 C#5:1 E5:1 -:1",
        },
        j: { chords: ["B3 D4 F#4 B4", "G3 B3 D4 G4", "E3 B3 E4 G4", "A3 C#4 E4 A4"], melody: "-:4 | -:2 D5:.5 G5:.5 F#5:1 | -:4 | -:2 E5:.5 A5:.5 E5:1" },
      },
    },

    // «Самоцветы»: арфа и колокольчики, ля мажор.
    gems: {
      bpm: 66, beats: 4, lead: "bell", leadVol: 0.3, comp: "harp", compVol: 0.22, pad: 0.04,
      pattern: [[0, 1, 2, 3, 4, 3, 2, 1], [0, 1, 2, 4, 3, 2, null, 1]],
      form: "i A B A2 j B2 A2",
      sections: {
        i: { chords: ["A3 E4 A4 C#5 E5", "D4 F#4 A4 C#5 E5", "A3 E4 A4 C#5 E5", "D4 F#4 A4 C#5 E5"], melody: "" },
        A: {
          chords: ["A3 E4 G#4 C#5 E5", "F#3 C#4 A4 C#5 E5", "D4 F#4 A4 C#5 F#5", "E3 B3 G#4 B4 E5", "A3 E4 G#4 C#5 E5", "F#3 C#4 A4 C#5 E5", "D4 F#4 A4 D5 F#5", "E3 B3 A4 B4 E5/E3 B3 G#4 B4 E5"],
          melody: "E5:2 C#5:1 B4:1 | C#5:3 E5:1 | F#5:2 E5:1 C#5:1 | B4:4 | E5:2 A5:1 G#5:1 | E5:3 C#5:1 | D5:1 E5:1 F#5:2 | E5:4",
        },
        A2: {
          chords: ["A3 E4 G#4 C#5 E5", "F#3 C#4 A4 C#5 E5", "D4 F#4 A4 C#5 F#5", "E3 B3 G#4 B4 E5", "A3 E4 G#4 C#5 E5", "D4 F#4 A4 D5 F#5", "E3 B3 G#4 D5 E5", "A3 E4 A4 C#5 E5"],
          melody: "C#6:2 B5:1 G#5:1 | A5:3 E5:1 | F#5:1 A5:1 C#6:2 | B5:3 -:1 | E5:1 G#5:1 C#6:2 | A5:2 F#5:2 | G#5:1 B5:1 E5:2 | A5:4",
        },
        B: {
          chords: ["D4 F#4 A4 D5 F#5", "C#4 E4 A4 C#5 E5", "B3 F#4 A4 D5 F#5", "F#3 C#4 A4 C#5 F#5", "D4 F#4 A4 D5 F#5", "C#4 E4 A4 C#5 E5", "B3 F#4 A4 D5 F#5", "E3 B3 G#4 B4 E5"],
          melody: "F#5:2 A5:2 | E5:3 C#5:1 | D5:1 F#5:1 B5:2 | A5:3 F#5:1 | F#5:2 A5:1 B5:1 | C#6:2 A5:2 | B5:1 A5:1 F#5:2 | G#5:2 B5:2",
        },
        B2: {
          chords: ["D4 F#4 A4 D5 F#5", "C#4 E4 A4 C#5 E5", "B3 F#4 A4 D5 F#5", "F#3 C#4 A4 C#5 F#5", "D4 F#4 A4 D5 F#5", "C#4 E4 A4 C#5 E5", "B3 F#4 A4 D5 F#5", "E3 B3 G#4 B4 E5"],
          melody: "A5:3 F#5:1 | E5:2 A5:2 | B5:2 F#5:2 | C#5:3 -:1 | D5:1 F#5:1 A5:2 | C#6:3 A5:1 | F#5:2 D5:2 | E5:2 G#5:2",
        },
        j: { chords: ["F#3 C#4 A4 C#5 E5", "D4 F#4 A4 C#5 E5", "F#3 C#4 A4 C#5 E5", "E3 B3 G#4 B4 E5"], melody: "-:4 | -:2 C#6:2 | -:4 | -:2 B5:2" },
      },
    },

    // «Словокруг»: калимба, до мажор.
    krug: {
      bpm: 78, beats: 4, lead: "kalimba", leadVol: 0.46, comp: "kalimba", compVol: 0.19, pad: 0.04,
      pattern: [[0, null, 1, 2, null, 3, 2, null], [0, 2, null, 1, 3, null, 2, 1]],
      form: "i A B A2 j B2 A2",
      sections: {
        i: { chords: ["C4 E4 G4 C5", "F3 C4 F4 A4", "C4 E4 G4 C5", "G3 B3 D4 G4"], melody: "" },
        A: {
          chords: ["C4 E4 G4 C5", "A3 C4 E4 A4", "F3 C4 F4 A4", "G3 B3 D4 G4", "C4 E4 G4 C5", "E3 B3 E4 G4", "F3 C4 F4 A4/G3 B3 D4 G4", "C4 E4 G4 C5"],
          melody: "E5:1 G5:1 C6:2 | B5:1 A5:1 E5:2 | F5:1 A5:1 G5:1 F5:1 | D5:3 -:1 | E5:1 G5:1 C6:1 D6:1 | B5:2 G5:2 | A5:1 F5:1 D5:1 G5:1 | C5:3 -:1",
        },
        A2: {
          chords: ["C4 E4 G4 C5", "A3 C4 E4 A4", "F3 C4 F4 A4", "G3 B3 D4 G4", "C4 E4 G4 C5", "E3 B3 E4 G4", "F3 C4 F4 A4/G3 B3 D4 G4", "C4 E4 G4 C5"],
          melody: "G5:1.5 E5:.5 C5:2 | E5:1.5 A5:.5 C6:2 | A5:1 G5:1 F5:1 A5:1 | G5:2 D5:1 -:1 | C6:1.5 G5:.5 E5:2 | G5:1 E5:1 B4:2 | A4:1 C5:1 F5:1 D5:1 | E5:1 C5:2 -:1",
        },
        B: {
          chords: ["A3 C4 E4 A4", "F3 C4 F4 A4", "C4 E4 G4 C5", "G3 B3 D4 G4", "A3 C4 E4 A4", "F3 C4 F4 A4", "D4 F4 A4 D5", "G3 B3 D4 G4"],
          melody: "A5:1.5 B5:.5 C6:2 | A5:2 F5:2 | G5:1 E5:1 C5:1 E5:1 | D5:3 -:1 | C6:1 B5:1 A5:2 | F5:1 A5:1 C6:2 | D6:1 C6:1 A5:1 F5:1 | G5:3 -:1",
        },
        B2: {
          chords: ["A3 C4 E4 A4", "F3 C4 F4 A4", "C4 E4 G4 C5", "G3 B3 D4 G4", "A3 C4 E4 A4", "F3 C4 F4 A4", "D4 F4 A4 D5", "G3 B3 D4 G4"],
          melody: "E5:1 A5:1 C6:2 | C6:1 A5:1 F5:2 | E5:1.5 G5:.5 C6:2 | B5:2 G5:2 | A5:1 E5:1 C5:2 | A4:1 C5:1 F5:2 | F5:1 E5:1 D5:1 A5:1 | G5:2 D5:1 -:1",
        },
        j: { chords: ["F3 C4 F4 A4", "G3 B3 D4 G4", "F3 C4 F4 A4", "G3 B3 D4 G4"], melody: "-:4 | -:2 G5:1 B5:1 | -:4 | -:2 B5:1 D6:1" },
      },
    },
  };

  // Короткие мелодии победы: [нота, начало в секундах, длительность].
  const WINS = {
    wordsearch: { voice: "musicBox", vol: 0.38, notes: "G4 0, D5 .16, G5 .32, B5 .48, A5 .72, B5 .88, D6 1.12", chord: "G4 B4 D5 G5", at: 1.5 },
    slova: { voice: "piano", vol: 0.38, notes: "F4 0, A4 .17, C5 .34, F5 .51, G5 .8, A5 .97, C6 1.2", chord: "F4 A4 C5 F5", at: 1.6 },
    bolts: { voice: "marimba", vol: 0.52, notes: "D5 0, F#5 .13, A5 .26, D6 .39, B5 .65, A5 .78, D6 1.04", chord: "D4 A4 D5 F#5", at: 1.04 },
    krug: { voice: "kalimba", vol: 0.42, notes: "C5 0, E5 .14, G5 .28, C6 .42, A5 .7, B5 .84, C6 1.1", chord: "C4 G4 C5 E5", at: 1.1 },
    gems: { voice: "bell", vol: 0.28, notes: "A4 0, C#5 .18, E5 .36, A5 .54, B5 .84, C#6 1.02, E6 1.3", chord: "A4 C#5 E5 A5", at: 1.7 },
  };

  // Разбираем запись мелодии в список событий { t, kind, midi, dur, vel } (время в долях).
  function compile(tune) {
    const events = [];
    let beat = 0, bar = 0;
    const perBar = tune.beats * 2;
    for (const name of tune.form.split(" ")) {
      const s = tune.sections[name];
      const bars = s.melody ? s.melody.split("|") : [];
      s.chords.forEach((sym, b) => {
        const halves = sym.split("/").map((c) => c.trim().split(" ").map(midi));
        const pat = tune.pattern[bar % tune.pattern.length];
        for (let k = 0; k < perBar; k++) {
          const chord = halves[Math.floor((k / perBar) * halves.length)];
          // У второго аккорда такта рисунок начинается заново — с баса.
          const start = halves.length > 1 && k >= perBar / 2 ? k - perBar / 2 : k;
          const idx = pat[start];
          if (idx === null || chord[idx] === undefined) continue;
          events.push({ t: beat + k / 2, kind: "comp", midi: chord[idx], dur: 1.5, vel: start === 0 ? 1 : 0.78 });
        }
        halves.forEach((chord, h) => events.push({
          t: beat + (h * tune.beats) / halves.length, kind: "pad", chord, dur: tune.beats / halves.length,
        }));
        if (bars[b]) {
          let at = 0;
          for (const tok of bars[b].trim().split(/\s+/)) {
            const [note, len] = tok.split(":");
            if (note !== "-") events.push({ t: beat + at, kind: "lead", midi: midi(note), dur: +len, vel: at === 0 ? 1 : 0.86 });
            at += +len;
          }
          if (Math.abs(at - tune.beats) > 1e-6) throw new Error(`Такт ${name}/${b + 1}: ${at} долей вместо ${tune.beats}`);
        }
        beat += tune.beats;
        bar++;
      });
    }
    events.sort((x, y) => x.t - y.t);
    return { events, beats: beat, spb: 60 / tune.bpm };
  }

  // ---------- Инструменты и звуки ----------
  // rig — всё, что подключено к одному AudioContext. Отдельная функция, чтобы тем же кодом
  // можно было записать звук в файл для проверки.

  function makeRig(ctx) {
    const master = ctx.createGain();
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -8; limiter.ratio.value = 12; limiter.knee.value = 6;
    limiter.attack.value = 0.003; limiter.release.value = 0.2;
    master.gain.value = 0.8;
    master.connect(limiter).connect(ctx.destination);

    // Лёгкое эхо зала — от него звук «воздушный».
    const len = Math.floor(ctx.sampleRate * 1.8);
    const ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = ir.getChannelData(c);
      let lp = 0;
      for (let i = 0; i < len; i++) {
        lp += ((Math.random() * 2 - 1) - lp) * 0.35;
        d[i] = lp * (1 - i / len) ** 3.2 * Math.min(1, i / (ctx.sampleRate * 0.012));
      }
    }
    const hall = ctx.createConvolver();
    hall.buffer = ir;
    const hallOut = ctx.createGain();
    hallOut.gain.value = 0.5;
    hall.connect(hallOut).connect(master);

    const bus = (send) => {
      const g = ctx.createGain(), s = ctx.createGain();
      s.gain.value = send;
      g.connect(master); g.connect(s); s.connect(hall);
      return g;
    };
    const music = bus(0.55), sfx = bus(0.3);

    const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    { const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }

    // Огибающая: быстрое начало и плавное затухание.
    function env(t, peak, attack, decay) {
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(peak, t + attack);
      g.gain.exponentialRampToValueAtTime(peak * 0.001, t + attack + decay);
      g.gain.linearRampToValueAtTime(0, t + attack + decay + 0.01);
      return g;
    }
    function tone(out, t, f, peak, attack, decay, type = "sine") {
      if (f > 14000 || peak <= 0) return;
      const o = ctx.createOscillator();
      if (type instanceof PeriodicWave) o.setPeriodicWave(type); else o.type = type;
      o.frequency.value = f;
      const g = env(t, peak, attack, decay);
      o.connect(g).connect(out);
      o.start(t); o.stop(t + attack + decay + 0.03);
    }
    // Звук из нескольких призвуков: [во сколько раз выше, громкость, затухание в секундах].
    const strike = (out, t, f, vel, parts, attack = 0.003) =>
      parts.forEach(([r, a, d]) => tone(out, t, f * r, a * vel, attack, d));

    function puff(out, t, dur, peak, f0, f1, q = 1) {
      const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain();
      s.buffer = noise;
      b.type = "bandpass"; b.Q.value = q;
      b.frequency.setValueAtTime(f0, t);
      b.frequency.exponentialRampToValueAtTime(f1, t + dur);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(peak, t + dur * 0.35);
      g.gain.linearRampToValueAtTime(0, t + dur);
      s.connect(b).connect(g).connect(out);
      s.start(t, Math.random() * 0.4, dur + 0.02);
    }

    const wave = (amps) => ctx.createPeriodicWave(new Float32Array(amps.length + 1), new Float32Array([0, ...amps]));
    const pianoWave = wave([1, 0.42, 0.22, 0.12, 0.07, 0.035, 0.02]);
    const harpWave = wave([1, 0.55, 0.3, 0.2, 0.1, 0.07, 0.04, 0.02]);

    // Струна: яркое начало, потом звук становится мягче.
    function string(out, t, f, vel, w, decay, bright, attack) {
      const o = ctx.createOscillator(), lp = ctx.createBiquadFilter();
      o.setPeriodicWave(w);
      o.frequency.value = f;
      lp.type = "lowpass";
      lp.frequency.setValueAtTime(Math.min(9000, f * bright + 500), t);
      lp.frequency.exponentialRampToValueAtTime(f * 1.4 + 200, t + decay * 0.5);
      const g = env(t, vel, attack, decay);
      o.connect(lp).connect(g).connect(out);
      o.start(t); o.stop(t + attack + decay + 0.03);
    }

    const voices = {
      musicBox: (out, t, f, vel) => strike(out, t, f, vel, [[1, 0.8, 1.9], [2, 0.12, 1.1], [4.02, 0.09, 0.45], [6.27, 0.05, 0.14]], 0.002),
      piano: (out, t, f, vel, dur) => {
        const d = Math.max(1.2, Math.min(3.2, dur * 1.5 + 0.8));
        string(out, t, f, vel * 0.62, pianoWave, d, 5, 0.008);
        string(out, t, f * 1.0012, vel * 0.3, pianoWave, d * 0.8, 3.5, 0.01);
      },
      marimba: (out, t, f, vel) => {
        const d = Math.max(0.35, Math.min(1.1, 340 / f));
        strike(out, t, f, vel, [[1, 0.95, d], [3.98, 0.2, d * 0.3], [9.6, 0.04, 0.05]], 0.003);
      },
      kalimba: (out, t, f, vel) => strike(out, t, f, vel, [[1, 0.9, Math.max(0.7, Math.min(1.6, 700 / f))], [2, 0.1, 0.5], [5.4, 0.07, 0.09]], 0.003),
      harp: (out, t, f, vel) => string(out, t, f, vel * 0.85, harpWave, Math.max(1, Math.min(2.4, 600 / f)), 6, 0.004),
      bell: (out, t, f, vel) => strike(out, t, f, vel, [[1, 0.75, 2.6], [2, 0.25, 1.7], [3.01, 0.1, 0.9], [4.2, 0.05, 0.4]], 0.004),
    };

    // Тихая подложка из тех же аккордов.
    function pad(out, t, chord, dur, vol) {
      chord.slice(0, 4).forEach((m) => {
        const o = ctx.createOscillator(), lp = ctx.createBiquadFilter(), g = ctx.createGain();
        o.type = "triangle"; o.frequency.value = hz(m); o.detune.value = Math.random() * 6 - 3;
        lp.type = "lowpass"; lp.frequency.value = 900;
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(vol, t + Math.min(0.9, dur * 0.5));
        g.gain.setValueAtTime(vol, t + dur * 0.85);
        g.gain.linearRampToValueAtTime(0, t + dur + 0.7);
        o.connect(lp).connect(g).connect(out);
        o.start(t); o.stop(t + dur + 0.75);
      });
    }

    function musicEvent(tune, ev, t, spb) {
      if (ev.kind === "pad") return pad(music, t, ev.chord, ev.dur * spb, tune.pad);
      // Чуть-чуть живой неровности, чтобы не звучало механически.
      const at = t + Math.random() * 0.012, v = ev.vel * (0.9 + Math.random() * 0.2);
      const lead = ev.kind === "lead";
      voices[lead ? tune.lead : tune.comp](music, at, hz(ev.midi), v * (lead ? tune.leadVol : tune.compVol), ev.dur * spb);
    }

    // ---------- Звуки игр ----------

    const D_PENTA = ["D5", "E5", "F#5", "A5", "B5", "D6", "E6", "F#6", "A6"].map((n) => hz(midi(n)));
    const A_PENTA = ["A5", "B5", "C#6", "E6", "F#6", "A6"].map((n) => hz(midi(n)));
    const STEEL = [[1, 0.5, 0.3], [2.76, 0.2, 0.14], [5.4, 0.08, 0.06]]; // призвуки стального бруска
    let gemStep = 0;

    const effects = {
      // Гайки приподнялись или опустились обратно.
      nutLift: (t) => { strike(sfx, t, hz(midi("A5")), 0.34, STEEL); puff(sfx, t, 0.12, 0.1, 900, 2200); },
      nutLower: (t) => { strike(sfx, t, hz(midi("D5")), 0.32, STEEL); },
      // Гайка взлетела: лёгкий «вжух».
      nutFly: (t) => { puff(sfx, t, 0.34, 0.38, 500, 1700, 0.9); tone(sfx, t, 1700, 0.05, 0.002, 0.04); },
      // Гайка села: звон металла. Чем выше место на болту, тем выше нота.
      nutLand: (t, { slot = 0 } = {}) => {
        const f = D_PENTA[Math.min(slot, D_PENTA.length - 1)];
        strike(sfx, t, f, 0.55, STEEL, 0.002);
        strike(sfx, t, 190, 0.3, [[1, 1, 0.07]], 0.002);
        puff(sfx, t, 0.025, 0.12, 3500, 2500);
      },
      // Болт собран: гайки «закрутились», перелив колокольчиков и тёплый аккорд.
      boltDone: (t) => {
        for (let k = 0; k < 4; k++) { puff(sfx, t + k * 0.045, 0.022, 0.16, 2600 + k * 500, 3200 + k * 500, 2); }
        const t1 = t + 0.17;
        ["D5", "F#5", "A5", "D6", "F#6"].forEach((n, k) => voices.bell(sfx, t1 + k * 0.075, hz(midi(n)), 0.24 - k * 0.015));
        ["D4", "A4", "D5", "F#5"].forEach((n) => voices.harp(sfx, t1 + 0.38, hz(midi(n)), 0.16));
        ["A6", "D7", "B6", "D7"].forEach((n, k) => tone(sfx, t1 + 0.46 + k * 0.1, hz(midi(n)), 0.05 - k * 0.008, 0.003, 0.5));
      },
      // Слово найдено: три ноты вверх; с каждым словом начинаем с другой ступени.
      wordFound: (t, { n = 0 } = {}) => {
        const sets = [["G5", "B5", "D6"], ["A5", "B5", "D6"], ["B5", "D6", "G6"], ["D5", "G5", "B5"]];
        sets[n % sets.length].forEach((x, k) => voices.musicBox(sfx, t + k * 0.1, hz(midi(x)), 0.27));
      },
      slovoFound: (t) => ["C5", "F5", "A5"].forEach((x, k) => voices.piano(sfx, t + k * 0.1, hz(midi(x)), 0.31, 0.6)),
      slovoBonus: (t) => {
        ["F5", "A5", "C6"].forEach((x, k) => voices.piano(sfx, t + k * 0.09, hz(midi(x)), 0.28, 0.5));
        ["F6", "A6"].forEach((x, k) => voices.bell(sfx, t + 0.28 + k * 0.1, hz(midi(x)), 0.12));
      },
      // «Словокруг»: каждая следующая буква — нота повыше; слово, бонус, открытая буква.
      krugPick: (t, { n = 0 } = {}) =>
        voices.kalimba(sfx, t, hz(midi(["C5", "D5", "E5", "G5", "A5", "C6", "D6", "E6"][Math.min(n, 7)])), 0.17),
      krugWord: (t) => ["E5", "G5", "C6"].forEach((x, k) => voices.kalimba(sfx, t + k * 0.1, hz(midi(x)), 0.36)),
      krugBonus: (t) => {
        ["G5", "C6"].forEach((x, k) => voices.kalimba(sfx, t + k * 0.1, hz(midi(x)), 0.32));
        ["E6", "G6"].forEach((x, k) => voices.bell(sfx, t + 0.24 + k * 0.1, hz(midi(x)), 0.12));
      },
      krugOpen: (t) => ["A5", "G5"].forEach((x, k) => voices.bell(sfx, t + k * 0.11, hz(midi(x)), 0.13)),
      // Камешек встал на место: крошечный стеклянный «тик».
      gem: (t) => {
        gemStep = Math.max(0, Math.min(A_PENTA.length - 1, gemStep + (Math.random() < 0.5 ? -1 : 1)));
        strike(sfx, t, A_PENTA[gemStep], 0.17, [[1, 0.8, 0.12], [2.9, 0.25, 0.05]], 0.002);
      },
      colorDone: (t) => ["E5", "A5", "C#6", "E6"].forEach((x, k) => voices.bell(sfx, t + k * 0.09, hz(midi(x)), 0.19)),
    };

    function win(game, t) {
      const w = WINS[game];
      for (const s of w.notes.split(",")) {
        const [n, at] = s.trim().split(" ");
        voices[w.voice](sfx, t + +at, hz(midi(n)), w.vol, 0.8);
      }
      w.chord.split(" ").forEach((n, k) => voices[w.voice](sfx, t + w.at + k * 0.03, hz(midi(n)), w.vol * 0.55, 2));
    }

    return { ctx, music, sfx, musicEvent, effects, win };
  }

  // ---------- Живое воспроизведение ----------

  const MUSIC_VOL = 0.5, SFX_VOL = 0.9;
  let game = null, key = null;
  let prefs = { music: true, sfx: true };
  let rig = null, song = null, timer = null;
  let pos = 0, loopStart = 0; // номер следующей ноты и время начала круга

  function savePrefs() {
    try { localStorage.setItem(key, JSON.stringify(prefs)); } catch { /* нет места — не страшно */ }
  }

  // Браузер разрешает звук только после нажатия, поэтому включаем его при первом касании
  // (и снова — если телефон остановил звук, например из-за звонка).
  function wake() {
    if (document.hidden || (!prefs.music && !prefs.sfx)) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    if (!rig) {
      try { rig = makeRig(new AC()); } catch { return; }
      rig.music.gain.value = 0;
      rig.sfx.gain.value = SFX_VOL;
    }
    if (rig.ctx.state !== "running") rig.ctx.resume().catch(() => {});
    if (prefs.music && !timer) startMusic();
  }

  function fadeMusic(to, seconds) {
    const g = rig.music.gain, t = rig.ctx.currentTime;
    g.cancelScheduledValues(t);
    g.setTargetAtTime(to, t, seconds / 3);
  }

  function startMusic() {
    pos = 0;
    loopStart = rig.ctx.currentTime + 0.25;
    fadeMusic(MUSIC_VOL, 1.5);
    timer = setInterval(pump, 200);
    pump();
  }
  function stopMusic() {
    clearInterval(timer);
    timer = null;
    if (rig) fadeMusic(0, 0.3);
  }

  // Каждые 0,2 с ставим в очередь ноты на секунду вперёд.
  function pump() {
    const { ctx } = rig;
    if (ctx.state !== "running") return;
    const tune = TUNES[game];
    for (;;) {
      if (pos >= song.events.length) { pos = 0; loopStart += song.beats * song.spb; }
      const ev = song.events[pos], t = loopStart + ev.t * song.spb;
      if (t > ctx.currentTime + 1) return;
      if (t >= ctx.currentTime - 0.05) rig.musicEvent(tune, ev, Math.max(t, ctx.currentTime), song.spb);
      pos++;
    }
  }

  let lastGem = -1;
  function play(name, opts) {
    if (!prefs.sfx || !rig || rig.ctx.state !== "running") return;
    const t = rig.ctx.currentTime;
    // Камешки: не больше 22 «тиков» в секунду, когда по ним быстро ведут пальцем.
    if (name === "gem") {
      if (t - lastGem < 0.045) return;
      lastGem = t;
    }
    rig.effects[name](t + 0.003, opts);
  }

  function win() {
    if (!prefs.sfx || !rig || rig.ctx.state !== "running") return;
    const t = rig.ctx.currentTime;
    rig.win(game, t + 0.15);
    if (timer) { // музыка на время отходит в сторону
      const g = rig.music.gain;
      g.cancelScheduledValues(t);
      g.setTargetAtTime(MUSIC_VOL * 0.15, t, 0.12);
      g.setTargetAtTime(MUSIC_VOL, t + 3.4, 0.8);
    }
  }

  function setPref(name, on) {
    prefs[name] = on;
    savePrefs();
    if (name === "music" && !on) stopMusic();
    if (on) wake();
    else if (!prefs.music && !prefs.sfx && rig) setTimeout(() => {
      if (!prefs.music && !prefs.sfx) rig.ctx.suspend().catch(() => {});
    }, 500);
    renderButtons();
  }

  // ---------- Кнопки ----------
  // В меню — два переключателя под заголовком. В игре — кнопка 🔊 вверху, по нажатию те же два.

  const CSS = `
    .snd-row { display: flex; gap: 10px; margin: 0 0 12px; }
    .snd-toggle {
      flex: 1; min-height: 52px; padding: 8px 10px; border-radius: 14px; cursor: pointer;
      background: var(--card); border: 2px solid var(--accent); color: var(--accent);
      font: inherit; font-size: 18px; font-weight: 600; white-space: nowrap;
    }
    .snd-toggle[aria-pressed="false"] { border-color: var(--line); color: var(--muted); }
    .snd-back { position: fixed; inset: 0; z-index: 200; background: rgba(30, 30, 30, 0.25); }
    .snd-pop {
      position: absolute; top: calc(max(10px, env(safe-area-inset-top)) + 62px); right: 12px;
      width: min(290px, calc(100vw - 24px)); padding: 14px; border-radius: 18px;
      background: var(--card); box-shadow: 0 8px 30px rgba(0, 0, 0, 0.3);
      display: flex; flex-direction: column; gap: 10px;
    }
    .snd-pop .snd-toggle { flex: none; text-align: left; padding: 8px 16px; }
    .game-head { gap: 6px; }
    .game-head .icon-btn { width: 48px; padding: 0; }
    .game-head .title { min-width: 0; padding: 4px 4px; }
  `;
  const LABELS = { music: ["🎵", "Музыка"], sfx: ["🔔", "Звуки"] };
  let headBtn = null;

  function toggle(name, full) {
    const b = document.createElement("button");
    b.className = "snd-toggle";
    b.dataset.snd = name;
    if (full) b.dataset.full = "1";
    b.onclick = () => setPref(name, !prefs[name]);
    return b;
  }

  function renderButtons() {
    document.querySelectorAll(".snd-toggle").forEach((b) => {
      const name = b.dataset.snd, on = prefs[name], [icon, text] = LABELS[name];
      b.setAttribute("aria-pressed", on);
      b.textContent = `${icon} ${text}: ${on ? "вкл" : "выкл"}`;
    });
    if (headBtn) headBtn.textContent = prefs.music || prefs.sfx ? "🔊" : "🔇";
  }

  function addButtons() {
    const style = document.createElement("style");
    style.textContent = CSS;
    document.head.append(style);

    const row = document.createElement("div");
    row.className = "snd-row";
    row.append(toggle("music"), toggle("sfx"));
    document.querySelector(".menu-head").after(row);

    const back = document.createElement("div");
    back.className = "snd-back";
    back.hidden = true;
    const pop = document.createElement("div");
    pop.className = "snd-pop";
    pop.append(toggle("music", true), toggle("sfx", true));
    back.append(pop);
    back.onclick = (e) => { if (e.target === back) back.hidden = true; };
    document.body.append(back);
    window.addEventListener("popstate", () => { back.hidden = true; });

    headBtn = document.createElement("button");
    headBtn.className = "icon-btn";
    headBtn.id = "sound-btn";
    headBtn.setAttribute("aria-label", "Музыка и звуки");
    headBtn.onclick = () => { back.hidden = false; };
    document.querySelector(".game-head .title").after(headBtn);
    renderButtons();
  }

  function init(name) {
    game = name;
    key = `sound-${name}`;
    try { prefs = { ...prefs, ...JSON.parse(localStorage.getItem(key)) }; } catch { /* берём обычные */ }
    song = compile(TUNES[name]);
    addButtons();
    for (const ev of ["pointerup", "click", "keydown"]) document.addEventListener(ev, wake, { capture: true, passive: true });
    // Свернули игру или погас экран — тишина; вернулись — музыка продолжается.
    document.addEventListener("visibilitychange", () => {
      if (!rig) return;
      if (document.hidden) rig.ctx.suspend().catch(() => {});
      else wake();
    });
  }

  return { init, play, win, setPref, _lab: { TUNES, compile, makeRig, MUSIC_VOL, SFX_VOL, state: () => ({ prefs, rig, timer, pos }) } };
})();
