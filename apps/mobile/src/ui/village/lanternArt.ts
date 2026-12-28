// Native 20 × 20 silhouettes. The resting anchor is (10,18). The shared brass
// lamp, bone trim and bright pupils stay visible when the body ramp changes.
const inks: Record<string, string> = {
  "#": "#171820", p: "#28212e", e: "#eedec1", x: "#fff5d8", l: "#ffea89",
  u: "#744434", v: "#c47b3f", w: "#edb95e",
};

function frame(ramp: [string, string, string, string], drawing: string) {
  const [a, b, c, d] = ramp;
  const palette: Record<string, string> = { ...inks, a, b, c, d };
  // Combine opaque horizontal runs by ink. No external sheet or canvas
  // texture is needed, and the same paths are reused at every scale.
  const paths = new Map<string, string>();
  const rows = drawing.trim().split("\n");
  rows.forEach((row, y) => {
    for (const match of row.matchAll(/([^.])\1*/g)) {
      const ink = match[1]!, width = match[0].length;
      const run = `M${match.index} ${y}h${width}v1h-${width}z`;
      paths.set(ink, (paths.get(ink) ?? "") + run);
    }
  });
  return [...paths].map(([ink, path]) => ({ ink, path, color: palette[ink]! }));
}

export const lanternSpirits = {
  familiar_0: {
    name: "Wick", animal: "Owl", motion: "soar",
    art: frame(["#543642", "#9e5842", "#db8652", "#f7b76b"], `
....................
....##........##
....#d##....##d#
....#cdd####dcc#
....#bcddwwdccb#
...#bccbeedebccb#
...#bdeeevveeedb#
...#ae#xpde#xpea#
..##ae###ww###ea##
.#db#abeevveeba#bd#
#dcb#abcbeebcba#bcd#
#cba#bueewweeuab#bc#
#ba#abuuwllwuuba#ab#
.#a#abcuvllvucba#a#
..#.#abcevvecba#.#
.....#aabccbba#
......#vv##vv#
.......##..##
    `),
  },
  familiar_1: {
    name: "Bracken", animal: "Fox", motion: "bound",
    art: frame(["#32453c", "#547655", "#8eac65", "#c5d98c"], `
....................
.......##.......##
.......#d#.....#c#
.......#dc#####cb#
.......#becdddcab#
......#bbcddedcca#
..##..#abcccdcccb#
.#dd#.#abcpxccpxb#
#dec#..#ab##de##a#
#eec##..#beee#ee#
#dbbd####eevdwee#
#ccbcddd#euwlwe#
#bbabcbbbcuvlvb#
.#aababbbbaavab#
..##abca#ba##ab#
....#cc#.#a#.#c#
....#de#.#e#.#e#
.....##...#...#
    `),
  },
  familiar_2: {
    name: "Ripple", animal: "Koi", motion: "swim",
    art: frame(["#273f62", "#38748a", "#6db1ba", "#afe1db"], `
....................
....................
..........###
.........#ddc###
..###...#cdccbaa#
..#dd####b######.#
..#ccdba#ddeeedd##
...#ccb#ddewvwedcc#
....#cbddwvvuee#xp#
...#abbdceeveec###d#
..#eeabccdewveeddbe#
.#edc#abbccdeeecba#
.#dc#..##bbbccbba#
.#cb#....#accauv#
..##......#dc#wl#
...........##.uv#
..............##
    `),
  },
  familiar_3: {
    name: "Thimble", animal: "Hare", motion: "bound",
    art: frame(["#374b43", "#698059", "#a0ae77", "#cdd2a2"], `
.....##....##
....#dc#..#dc#
....#dec#.#ec#
....#dec#.#eb#
.....#ceb#ceb#
.....#bebacb#
......#cddcc##
.....#cdddedcb#
.....#bdccdecc#
....#abcpxdepx#
....#abcd#ee#e#
..##.#beeeeue#
.#ed##bavwwwb#
.#dd#bbcuulwab#
..##abcduvlvac#
...#abbc#ba#ee#
...#ccde#ee###
....####.##
    `),
  },
  familiar_4: {
    name: "Cinder", animal: "Drake", motion: "soar",
    art: frame(["#533344", "#a84943", "#da6744", "#fc9e54"], `
....................
......##......##
......#d#....#w#
.#....#ec####dc#
.#d##..#bdddccb#
.#dcc##abccddccb#
.#cvub#abc#xdc#x##
..#buvbabcp#ccppdc#
..#abvu#bceeedeeeb#
..#.#ab#abcveeeaa#
.....#abccauwwa##
..##.#bbbcaulwb#
.#db##baabculvba#
.#cbbaabcbaeeea#b#
..#abcbbbcbaea#.#
...##ab##cb#a#
.....##.#ee#e#
.........##.#
    `),
  },
  familiar_5: {
    name: "Rush", animal: "Frog", motion: "bound",
    art: frame(["#27424b", "#386966", "#5a9e85", "#a2c790"], `
....................
...........##
.........##dd#
........#ddcc#
....###.#cb##.###
...#dcd###a###dcd#
..#dc#x#cdddc#x#cb#
..#cc##bccdccb##cb#
...#bbccdccdccbba#
...#cdebbccbcbedb#
....#beeeeeeeeab#
..###abdewwedba###
.#dcccaeuwlweacccd#
.#cbabaeuvlveababc#
..#abdcbaeeabcdba#
...#bcda#bb#adcb#
..#ecec#.##.#cece#
...####......####
    `),
  },
  familiar_6: {
    name: "Rivet", animal: "Moth", motion: "soar",
    art: frame(["#303046", "#535472", "#8583aa", "#c3b9da"], `
....................
......#......#
.....#d#....#d#
.....#c##..##c#
.....#bd#..#db#
......#b####b#
....##acdccbba##
...#dbaxpaapxabd#
..#cbaaabccbaaabc#
.#cba#bcwllwcb#abc#
#dca#dcwulluvcd#acd#
#ca#dcbauvvuabcd#ac#
#b#cdbba####abbdc#b#
.#cdbba#vwwv#abbcd#
.#bbba#.#ee#.#abbb#
..#ba#...##...#ab#
...##..........##
    `),
  },
};

export const tonicArt = frame(["#25354b", "#2a6972", "#51a99b", "#ace1cf"], `
....................
........####
.......#wwvv#
.......#vvuu#..l
......#edddcb#lll
.......#ecba#..l
......#wwwvvu#
.....#dbbuuuvv#
....#ddcbaaa#ww#
...#edcbbccc#vub#
...#ecbddddc##ba#
...#ecdcclccccba#
...#cdcclxlcccba#
...#bcbbclccbbba#
....#abbbbbbaba#
.....#aacccbaa#
......########
`);
