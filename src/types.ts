/* Puzzle shapes shared by the API server and the client. The server turns each NYT feed into one of these. */

/** The games this client plays, in menu order. */
export type GameId = "crossword" | "pips" | "spelling-bee" | "connections" | "letter-boxed"

/** A daily crossword. */
export type CrosswordPuzzle = {
  /** NYT puzzle ID. */
  id: number
  /** Print date as YYYY-MM-DD. */
  date: string
  /** Optional puzzle title, mostly on Sundays. */
  title?: string
  /** Constructor names. */
  constructors: string[]
  /** Editor name. */
  editor: string
  /** Grid width in cells. */
  width: number
  /** Grid height in cells. */
  height: number
  /** Cells in row-major order; `null` is a black square. */
  cells: (CrosswordCell | null)[]
  /** Clues, across first, then down, each in grid order. */
  clues: CrosswordClue[]
  /** Images laid over the whole grid, if the puzzle has any. */
  overlays?: {
    /** Shown from the start. */
    beforeStart?: string
    /** Shown once the puzzle is solved, in place of the start one. */
    afterSolve?: string
    /** How far the images reach past the grid on every side, in squares, since they cover NYT's frame too. */
    frame: number
  }
}

/** A playable crossword square. */
export type CrosswordCell = {
  /** The expected answer; more than one letter for a rebus. */
  answer: string
  /** Other answers that count as correct. */
  altAnswers: string[]
  /** The number printed in the corner, if any. */
  label?: string
  /** Whether the square has a circle. */
  circled: boolean
  /** Whether the square is shaded. */
  shaded: boolean
}

/** A crossword clue. */
export type CrosswordClue = {
  /** Index into the puzzle's clue list. */
  id: number
  /** Which way the answer runs. */
  direction: Direction
  /** The clue number. */
  label: string
  /** Plain clue text. */
  text: string
  /** Clue text with inline formatting such as italics, when present. */
  html?: string
  /** Cell indexes covered by the answer, in reading order. */
  cells: number[]
  /** IDs of clues this one refers to or is referred to by, such as the theme answers a revealer names. */
  related: number[]
}

/** A crossword direction. */
export type Direction = "across" | "down"

/** The daily Pips puzzle: NYT's hard board. */
export type PipsPuzzle = {
  /** Print date as YYYY-MM-DD. */
  date: string
  /** Editor name. */
  editor: string
  /** The hard board. */
  board: PipsBoard
}

/** One Pips board. */
export type PipsBoard = {
  /** NYT puzzle ID. */
  id: number
  /** Constructor name. */
  constructors: string
  /** The dominoes to place, as pip counts for each half. */
  dominoes: Domino[]
  /** Constraint regions; together they cover every board cell. */
  regions: PipsRegion[]
  /** The published placement, one cell pair per domino in domino order. */
  solution: [Cell, Cell][]
}

/** A domino's two pip counts. */
export type Domino = [number, number]

/** A grid position as [row, column]. */
export type Cell = [number, number]

/** A group of cells and the rule its pips must meet. */
export type PipsRegion = {
  /** Cells in the region. */
  cells: Cell[]
  /** The rule. */
  type: PipsRegionType
  /** The number the rule compares against, for sum, less and greater. */
  target?: number
}

/** A Pips region rule. */
export type PipsRegionType = "sum" | "equals" | "unequal" | "less" | "greater" | "empty"

/** A daily Spelling Bee. */
export type SpellingBeePuzzle = {
  /** NYT puzzle ID. */
  id: number
  /** Print date as YYYY-MM-DD. */
  date: string
  /** Editor name. */
  editor: string
  /** The required letter, lowercase. */
  center: string
  /** The six other letters, lowercase. */
  outer: string[]
  /** Every accepted word, lowercase. */
  answers: string[]
  /** Words that use all seven letters. */
  pangrams: string[]
}

/** AI-written clues for a Spelling Bee's answers. */
export type SpellingBeeHints = {
  /** Print date as YYYY-MM-DD. */
  date: string
  /** A clue for each answer, keyed by the lowercase word. */
  hints: Record<string, string>
}

/** How other players are doing on a Spelling Bee. */
export type SpellingBeeStats = {
  /** How many people have played it. */
  players: number
  /** The share of players, from 0 to 1, who found each answer, keyed by the lowercase word. */
  found: Record<string, number>
}

/** A daily Connections puzzle. */
export type ConnectionsPuzzle = {
  /** NYT puzzle ID. */
  id: number
  /** Print date as YYYY-MM-DD. */
  date: string
  /** Editor name. */
  editor: string
  /** The four groups, easiest first. */
  groups: ConnectionsGroup[]
  /** All sixteen words in their starting order. */
  layout: string[]
}

/** One Connections group. */
export type ConnectionsGroup = {
  /** What the words share. */
  title: string
  /** The four words. */
  words: string[]
  /** Difficulty from 0 (easiest) to 3. */
  level: number
}

/** A daily Letter Boxed puzzle. */
export type LetterBoxedPuzzle = {
  /** NYT puzzle ID. */
  id: number
  /** Print date as YYYY-MM-DD. */
  date: string
  /** Editor name. */
  editor: string
  /** Four sides of three uppercase letters, clockwise from the top. */
  sides: string[]
  /** The target number of words. */
  par: number
  /** The editor's own solution. */
  solution: string[]
  /** Every accepted word, uppercase. */
  dictionary: string[]
}

/** Maps each game to its puzzle shape. */
export type PuzzleFor = {
  crossword: CrosswordPuzzle
  pips: PipsPuzzle
  "spelling-bee": SpellingBeePuzzle
  connections: ConnectionsPuzzle
  "letter-boxed": LetterBoxedPuzzle
}

/** The games whose progress syncs with the NYT account; NYT keeps Pips and Letter Boxed only in the browser. */
export type SyncedGame = "crossword" | "spelling-bee" | "connections"

/** Progress as the API and the app exchange it, for each synced game. */
export type SyncedProgressFor = {
  crossword: CrosswordSync
  "spelling-bee": SpellingBeeSync
  connections: ConnectionsSync
}

/** Crossword progress shared with NYT. */
export type CrosswordSync = {
  /** What the solver typed in each square, uppercase; empty for none and for black squares. */
  entries: string[]
  /** Check and reveal marks for each square. */
  marks: (CrosswordMark | null)[]
  /** Seconds spent. */
  elapsed: number
  /** Whether new entries are checked immediately. */
  autocheck: boolean
  /** Whether the solver has had any help: autocheck, checking or revealing. */
  usedAid: boolean
  /** When the puzzle was first solved, if it has been. */
  firstSolve?: CrosswordSolve
  /** When the entries last changed, in Unix seconds. */
  updated: number
}

/** A crossword's first solve. */
export type CrosswordSolve = {
  /** Seconds on the clock at the solve. */
  seconds: number
  /** The moment of the solve, as ISO 8601 with the solver's UTC offset. */
  date: string
}

/** A mark left on a crossword square by checking or revealing. */
export type CrosswordMark = "wrong" | "correct" | "revealed"

/** Spelling Bee progress shared with NYT. */
export type SpellingBeeSync = {
  /** Words found, in the order found. */
  words: string[]
  /** The rank they reach, such as "Genius". */
  rank: string
}

/** Connections progress shared with NYT. */
export type ConnectionsSync = {
  /** Every guess, in order, as four words each. */
  guesses: string[][]
}
